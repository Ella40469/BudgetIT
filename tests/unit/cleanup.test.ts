import assert from "node:assert/strict"
import test from "node:test"
import { createBudgetActions } from "../../src/lib/budget/budget-actions.ts"
import { BudgetSession } from "../../src/lib/budget/budget-session.ts"
import { validateAmount } from "../../src/lib/format.ts"
import { ToastStore } from "../../src/lib/toast-store.ts"
import { exampleBudget, MemoryStorage } from "../helpers.ts"

function budgetActions() {
  const session = new BudgetSession({
    uid: null,
    name: "Student",
    cloud: {
      subscribe: () => { throw new Error("Guest test attempted cloud access") },
      write: async () => { throw new Error("Guest test attempted cloud access") },
      import: async () => { throw new Error("Guest test attempted cloud access") },
    },
    currentUid: () => null,
    storage: new MemoryStorage(),
  })
  session.start()
  session.commit(exampleBudget())
  return { session, actions: createBudgetActions(session) }
}

test("rejected budget actions cannot return success results or change the originating session", () => {
  const { session, actions } = budgetActions()
  const before = session.getSnapshot().data
  session.stop()
  const edits = [
    () =>
      actions.addExpense({ ...before.expenses[0], description: "New expense" }),
    () => actions.removeExpense("food"),
    () => actions.addAllowance({ ...before.allowances[0], amount: 20 }),
    () => actions.removeAllowance("income"),
    () => actions.addGoal({ ...before.goals[0], name: "New goal" }),
    () => actions.removeGoal("books"),
    () => actions.deposit("books", 10),
    () => actions.updateProfile({ name: "Changed" }),
    () => actions.clearHistory(),
    () => actions.restoreSnapshot(before),
    () =>
      actions.restoreExpense({ ...before.expenses[0], id: "restored-expense" }),
    () =>
      actions.restoreAllowance({
        ...before.allowances[0],
        id: "restored-income",
      }),
    () =>
      actions.restoreGoal({
        goal: { ...before.goals[0], id: "restored-goal" },
        deposits: [],
        index: 0,
      }),
  ]
  for (const edit of edits) {
    assert.throws(edit, /cannot be edited right now/)
    assert.strictEqual(session.getSnapshot().data, before)
  }
})

test("accepted actions and legitimate missing or already restored record no-ops retain their behavior", () => {
  const { session, actions } = budgetActions()
  const before = session.getSnapshot().data
  assert.equal(actions.removeExpense("missing"), undefined)
  assert.equal(actions.removeAllowance("missing"), undefined)
  assert.equal(actions.removeGoal("missing"), undefined)
  assert.equal(actions.deposit("missing", 10), undefined)
  assert.equal(actions.deposit("books", 0), undefined)
  actions.restoreExpense(before.expenses[0])
  actions.restoreAllowance(before.allowances[0])
  actions.restoreGoal({ goal: before.goals[0], deposits: [], index: 0 })
  assert.strictEqual(session.getSnapshot().data, before)
  const deposit = actions.deposit("books", 25)!
  assert.equal(session.getSnapshot().data.goals[0].saved, 25)
  actions.removeExpense(deposit.id)
  assert.equal(session.getSnapshot().data.goals[0].saved, 0)
  actions.restoreExpense(deposit)
  assert.equal(session.getSnapshot().data.goals[0].saved, 25)
  session.stop()
})

test("zero weekly budgets are editable while transaction amounts and goal targets remain positive", () => {
  assert.equal(validateAmount("0", { allowZero: true }), undefined)
  assert.equal(validateAmount("0.00", { allowZero: true }), undefined)
  assert.match(validateAmount("0")!, /more than/)
  assert.ok(validateAmount("-1", { allowZero: true }))
  assert.ok(validateAmount("", { allowZero: true }))
  const { session, actions } = budgetActions()
  actions.updateProfile({ weeklyBudget: 0 })
  assert.equal(session.getSnapshot().data.profile.weeklyBudget, 0)
  assert.throws(
    () => actions.addExpense({ ...exampleBudget().expenses[0], amount: 0 }),
    /invalid/,
  )
  assert.throws(
    () => actions.addAllowance({ ...exampleBudget().allowances[0], amount: 0 }),
    /invalid/,
  )
  assert.throws(
    () => actions.addGoal({ ...exampleBudget().goals[0], target: 0 }),
    /invalid/,
  )
  session.stop()
})

function notificationClock() {
  let now = 0
  const tasks = new Set<{ due: number; callback: () => void }>()
  const store = new ToastStore({
    now: () => now,
    schedule(callback, delay) {
      const task = { due: now + delay, callback }
      tasks.add(task)
      return () => {
        tasks.delete(task)
      }
    },
  })
  return {
    store,
    tasks,
    advance(ms: number) {
      now += ms
      for (const task of [...tasks]) {
        if (task.due <= now) {
          tasks.delete(task)
          task.callback()
        }
      }
    },
  }
}

test("hover and focus independently pause the toast, without subtracting paused time twice", () => {
  const { store, advance } = notificationClock()
  store.show({ message: "Saved" })
  advance(1000)
  store.setPaused("hover", true)
  advance(2000)
  store.setPaused("hover", true)
  store.setPaused("focus", true)
  store.setPaused("hover", false)
  advance(10000)
  assert.equal(store.getSnapshot().paused, true)
  assert.equal(store.getSnapshot().toast?.message, "Saved")
  store.setPaused("focus", false)
  advance(4999)
  assert.ok(store.getSnapshot().toast)
  advance(1)
  assert.equal(store.getSnapshot().toast, null)
})

test("focus leaving cannot resume a hovered toast, and replacements keep the remaining pause reason", () => {
  const { store, advance } = notificationClock()
  store.show({ message: "First" })
  store.setPaused("focus", true)
  store.setPaused("hover", true)
  store.setPaused("focus", false)
  store.show({ message: "Replacement" })
  advance(20000)
  assert.equal(store.getSnapshot().toast?.message, "Replacement")
  store.setPaused("hover", false)
  advance(5999)
  assert.ok(store.getSnapshot().toast)
  advance(1)
  assert.equal(store.getSnapshot().toast, null)
})

test("rejected submissions and Undo display failure feedback instead of success", () => {
  const { store } = notificationClock()
  const { session, actions } = budgetActions()
  session.stop()
  let closed = false
  const accepted = store.attempt(() => {
    actions.updateProfile({ name: "Changed" })
    closed = true
    store.show({ message: "Settings saved" })
  })
  assert.equal(accepted, false)
  assert.equal(closed, false)
  assert.equal(store.getSnapshot().toast?.tone, "error")
  store.show({
    message: "Deleted",
    onUndo: () => actions.restoreSnapshot(exampleBudget()),
  })
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().toast?.message, "Could not undo change")
  assert.equal(store.getSnapshot().toast?.tone, "error")
  assert.equal(store.undo(), false)
})

test("successful Undo runs once, and dismissal and disposal cancel pending expiration", () => {
  const { store, tasks, advance } = notificationClock()
  let undos = 0
  store.show({
    message: "Deleted",
    onUndo: () => {
      undos++
    },
  })
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().toast?.message, "Undone")
  assert.equal(store.undo(), false)
  assert.equal(undos, 1)
  store.dismiss()
  assert.equal(tasks.size, 0)
  store.show({ message: "New" })
  store.stop()
  assert.equal(tasks.size, 0)
  advance(10000)
  assert.equal(store.getSnapshot().toast?.message, "New")
})
