import assert from "node:assert/strict"
import test from "node:test"
import {
  createHabitPlan,
  habitLimitError,
  habitProgress,
  habitStatus,
  liveHabitPlan,
  recommendSpending,
  reviewHabitPlan,
  stopHabitPlan,
} from "../../src/lib/analytics/spending-coach.ts"
import {
  assertBudget,
  emptyBudget,
  mergeBudgets,
  parseBudget,
  recordCounts,
} from "../../src/lib/budget/budget-data.ts"
import {
  clearBudgetHistory,
  restoreBudgetSnapshot,
} from "../../src/lib/budget/budget-history.ts"
import {
  BudgetSession,
  type BudgetCloud,
  type CloudSnapshot,
} from "../../src/lib/budget/budget-session.ts"
import { budgetKey, readCache, writeCache } from "../../src/lib/services/device-storage.ts"
import { addDays, todayStr, validateAmount } from "../../src/lib/format.ts"
import {
  CATEGORY_ORDER,
  type Category,
  type Expense,
  type HabitPlan,
} from "../../src/lib/types.ts"
import { MemoryStorage } from "../helpers.ts"

const today = "2026-11-20"
const timestamp = `${today}T09:00:00.000Z`
function expense(
  id: string,
  date: string,
  amount = 100,
  category: Category = "Food",
  isNeeds = false,
): Expense {
  return {
    id,
    date,
    amount,
    category,
    isNeeds,
    description: id,
    createdAt: timestamp,
  }
}
function history(date = today) {
  return [
    expense("first", addDays(date, -7), 100),
    expense("second", addDays(date, -4), 250),
    expense("need", addDays(date, -1), 80, "Transport", true),
  ]
}
function plan(date = today, id = "habit-1") {
  return createHabitPlan(history(date), [], date, 280, true, id, timestamp)
}

test("recommendation uses seven completed days, excludes needs from the target, and snapshots overall spending", () => {
  const entries = [
    ...history(),
    expense("old", "2026-11-12", 800),
    expense("today", today, 900),
    expense("future", "2026-11-21", 900),
    { ...expense("deposit", "2026-11-17", 500), goalId: "goal" },
  ]
  const before = structuredClone(entries)
  const result = recommendSpending(entries, today)
  assert.equal(result.kind, "ready")
  if (result.kind !== "ready") return
  assert.deepEqual(result, {
    kind: "ready",
    category: "Food",
    baselineCount: 2,
    baselineAmount: 350,
    baselineTotal: 430,
    baselineStart: "2026-11-13",
    baselineEnd: "2026-11-19",
    limit: 280,
    startDate: "2026-11-21",
    endDate: "2026-11-27",
    suggestedReductionPercent: 20,
    reason: 'default',
    basedOnPlanId: undefined,
    patterns: [],
  })
  assert.deepEqual(entries, before)
})

test("eligibility requires old enough spending and three distinct completed dates; deposits do not qualify", () => {
  assert.equal(recommendSpending([], today).kind, "history")
  assert.equal(recommendSpending(history().slice(0, 2), today).kind, "history")
  const recent = history().map((e) => ({
    ...e,
    date: e.id === "first" ? "2026-11-14" : e.date,
  }))
  assert.equal(recommendSpending(recent, today).kind, "history")
  const depositOnly = history().map((e) => ({ ...e, goalId: "goal" }))
  assert.equal(recommendSpending(depositOnly, today).kind, "history")
  assert.equal(
    recommendSpending(
      history().map((e) => ({ ...e, isNeeds: true })),
      today,
    ).kind,
    "no-wants",
  )
})

test("a candidate needs two wants purchases; highest total wins and ties follow metadata category order", () => {
  const entries = [
    ...history(),
    expense("load-single", "2026-11-17", 999, "Load"),
    expense("leisure1", "2026-11-16", 200, "Leisure"),
    expense("leisure2", "2026-11-15", 150, "Leisure"),
  ]
  assert.equal(recommendSpending(entries, today).kind, "ready")
  const tie = recommendSpending(entries, today)
  if (tie.kind === "ready") assert.equal(tie.category, CATEGORY_ORDER[0])
  entries.at(-1)!.amount = 151
  const winner = recommendSpending(entries, today)
  if (winner.kind === "ready") assert.equal(winner.category, "Leisure")
})

test("money arithmetic rounds to cents; tiny baselines still produce a lower limit", () => {
  const entries = history()
  entries[0].amount = 0.1
  entries[1].amount = 0.2
  const result = recommendSpending(entries, today)
  assert.equal(result.kind, "ready")
  if (result.kind === "ready") {
    assert.equal(result.baselineAmount, 0.3)
    assert.equal(result.limit, 0.24)
  }
  entries[0].amount = 0.01
  entries[1].amount = 0.01
  const tiny = recommendSpending(entries, today)
  if (tiny.kind === "ready") assert.equal(tiny.limit, 0.01)
})

test("acceptance requires usual-week confirmation, supports zero and custom amounts, and rejects invalid limits", () => {
  assert.throws(
    () => createHabitPlan(history(), [], today, 280, false, "id", timestamp),
    /Confirm/,
  )
  assert.throws(
    () => createHabitPlan([], [], today, 280, true, "id", timestamp),
    /not enough/,
  )
  assert.equal(
    createHabitPlan(history(), [], today, 0, true, "id", timestamp).limit,
    0,
  )
  assert.equal(
    createHabitPlan(history(), [], today, 250.25, true, "id", timestamp).limit,
    250.25,
  )
  for (const value of [-1, 350, 351, NaN, Infinity, 1.111])
    assert.ok(habitLimitError(value, 350))
  assert.equal(
    validateAmount("0", { allowZero: true, max: Infinity }),
    undefined,
  )
  assert.equal(
    validateAmount("₱0.00", { allowZero: true, max: Infinity }),
    undefined,
  )
  assert.ok(validateAmount("0"))
  assert.ok(validateAmount("0.000", { allowZero: true, max: Infinity }))
})

test("one target at a time, inclusive seven-day dates, and stopped plans have no success state", () => {
  const p = plan()
  assert.equal(habitStatus(p, today), "pending")
  assert.equal(habitStatus(p, p.startDate), "active")
  assert.equal(habitStatus(p, p.endDate), "active")
  assert.equal(habitStatus(p, addDays(p.endDate, 1)), "completed")
  assert.equal(liveHabitPlan([p], today)?.id, p.id)
  assert.throws(
    () => createHabitPlan(history(), [p], today, 200, true, "other", timestamp),
    /current spending target/,
  )
  const stopped = stopHabitPlan(p, today)
  assert.equal(habitStatus(stopped, p.endDate), "stopped")
  assert.throws(
    () => reviewHabitPlan(stopped, addDays(p.endDate, 1), "complete"),
    /after/,
  )
  assert.doesNotThrow(() =>
    createHabitPlan(history(), [stopped], today, 200, true, "other", timestamp),
  )
  assert.throws(() => stopHabitPlan(p, addDays(p.endDate, 1)), /Only/)
})

test("progress excludes essentials and deposits, honors boundaries and today, and compares overall spending", () => {
  const p = plan()
  const entries = [
    expense("before", today, 999),
    expense("start", p.startDate, 100),
    expense("end", p.endDate, 170),
    expense("need", p.startDate, 50, "Food", true),
    expense("other", p.startDate, 100, "Leisure"),
    { ...expense("deposit", p.startDate, 1000), goalId: "goal" },
    expense("after", addDays(p.endDate, 1), 999),
  ]
  const before = structuredClone({ p, entries })
  assert.deepEqual(habitProgress(p, entries, addDays(p.endDate, 1)), {
    status: "completed",
    spent: 270,
    total: 420,
    remaining: 10,
    change: 80,
  })
  assert.equal(habitProgress(p, entries, p.startDate).spent, 100)
  assert.equal(habitProgress(p, entries, today).spent, 0)
  assert.deepEqual({ p, entries }, before)
})

test("review supports all completeness responses; deleting/backdating target entries recalculates while baseline remains fixed", () => {
  const p = plan()
  assert.throws(() => reviewHabitPlan(p, p.endDate, "complete"), /after/)
  const entries = [expense("purchase", p.startDate, 300)]
  assert.equal(habitProgress(p, entries, addDays(p.endDate, 1)).remaining, -20)
  for (const value of ["complete", "incomplete", "unsure"] as const) {
    const reviewed = reviewHabitPlan(p, addDays(p.endDate, 1), value)
    assert.equal(reviewed.completeness, value)
    assert.equal(reviewed.baselineAmount, 350)
  }
  assert.equal(habitProgress(p, [], addDays(p.endDate, 1)).spent, 0)
  entries[0].date = addDays(p.startDate, -1)
  assert.equal(habitProgress(p, entries, addDays(p.endDate, 1)).spent, 0)
  assert.equal(p.baselineAmount, 350)
})

test("date arithmetic crosses month and year boundaries with seven full calendar days", () => {
  const p = plan("2026-12-30")
  assert.equal(p.startDate, "2026-12-31")
  assert.equal(p.endDate, "2027-01-06")
})

test("legacy budgets and accepted plans round-trip; malformed plans cannot reach calculations", () => {
  const data = emptyBudget()
  assert.equal(parseBudget(JSON.stringify(data)).habitPlans, undefined)
  data.habitPlans = [plan()]
  assert.deepEqual(parseBudget(JSON.stringify(data)), data)
  const corruptions: Array<Partial<HabitPlan>> = [
    { category: "Invalid" as Category },
    { limit: -1 },
    { limit: 350 },
    { limit: 0.001 },
    { baselineTotal: 349 },
    { baselineAmount: Infinity },
    { baselineCount: 1 },
    { startDate: "2026-02-30" },
    { endDate: "2026-11-26" },
    { baselineStart: "2026-11-12" },
    { stoppedOn: "2026-11-28" },
    { completeness: "invalid" as "complete" },
    { stoppedOn: today, completeness: "complete" },
    { createdAt: "bad" },
  ]
  for (const patch of corruptions)
    assert.throws(() =>
      assertBudget({ ...data, habitPlans: [{ ...plan(), ...patch }] }),
    )
  assert.throws(() => assertBudget({ ...data, habitPlans: [plan(), plan()] }))
  assert.throws(
    () =>
      assertBudget({
        ...data,
        habitPlans: [plan(todayStr()), plan(todayStr(), "another")],
      }),
    /Only one target/,
  )
})

test("imports merge plan history, skip identical IDs, reject conflicts and concurrent targets atomically", () => {
  const date = todayStr()
  const account = { ...emptyBudget("Account"), habitPlans: [plan(date)] }
  const source = { ...emptyBudget("Guest"), habitPlans: [plan(date)] }
  assert.deepEqual(mergeBudgets(account, source), account)
  source.habitPlans[0].limit = 200
  assert.throws(() => mergeBudgets(account, source), /different contents/)
  source.habitPlans = [plan(date, "other")]
  const before = structuredClone({ account, source })
  assert.throws(() => mergeBudgets(account, source), /overlapping/)
  assert.deepEqual({ account, source }, before)
  source.habitPlans = [stopHabitPlan(source.habitPlans[0], date)]
  assert.equal(mergeBudgets(account, source).habitPlans?.length, 2)
  assert.match(recordCounts(account), /1 spending targets/)
})

test("clear history and Undo restore plans and records while retaining current profile changes", () => {
  const data = { ...emptyBudget(), expenses: history(), habitPlans: [plan()] }
  const before = structuredClone(data)
  const { next, snapshot } = clearBudgetHistory(data)
  assert.deepEqual(next.habitPlans, [])
  assert.deepEqual(next.expenses, [])
  const restored = restoreBudgetSnapshot(
    { ...next, profile: { ...next.profile, name: "Updated" } },
    snapshot,
  )
  assert.deepEqual(restored.habitPlans, data.habitPlans)
  assert.deepEqual(restored.expenses, data.expenses)
  assert.equal(restored.profile.name, "Updated")
  assert.deepEqual(data, before)
})

test("plan persistence survives guest reload and recovery copies without leaking across accounts", () => {
  const storage = new MemoryStorage()
  const data = { ...emptyBudget(), habitPlans: [plan()] }
  for (const uid of [null, "alice"])
    writeCache(storage, {
      version: 3,
      ownerUid: uid,
      data,
      pending: false,
      baseJson: null,
    })
  writeCache(storage, {
    version: 3,
    ownerUid: "bob",
    data: emptyBudget("Bob"),
    pending: false,
    baseJson: null,
  })
  assert.deepEqual(readCache(storage, null)?.data.habitPlans, data.habitPlans)
  assert.deepEqual(
    readCache(storage, "alice")?.data.habitPlans,
    data.habitPlans,
  )
  assert.equal(readCache(storage, "bob")?.data.habitPlans, undefined)
  const recovery = JSON.stringify(readCache(storage, null)!.data)
  assert.deepEqual(parseBudget(recovery).habitPlans, data.habitPlans)
  assert.notEqual(
    storage.getItem(budgetKey("bob")),
    storage.getItem(budgetKey("alice")),
  )
})

test("account saves include plans; account switches reject stale plan writes and restore each owner independently", async () => {
  const storage = new MemoryStorage()
  const writes: Array<{ uid: string; json: string }> = []
  const listeners = new Map<string, (s: CloudSnapshot) => void>()
  let identity: string | null = "alice"
  const cloud: BudgetCloud = {
    subscribe(uid, next) {
      listeners.set(uid, next)
      return () => {
        listeners.delete(uid)
      }
    },
    async write(uid, json) {
      writes.push({ uid, json })
    },
    async import(_uid, source, _active, current) {
      return mergeBudgets(current, source)
    },
  }
  const session = (uid: string) =>
    new BudgetSession({
      uid,
      name: uid,
      currentUid: () => identity,
      storage,
      cloud,
      delay: 10000,
    })
  const alice = session("alice")
  alice.start()
  listeners.get("alice")!({ json: null, pending: false, fromCache: false })
  const data = { ...emptyBudget("Alice"), habitPlans: [plan()] }
  assert.equal(alice.commit(data), true)
  await alice.flush()
  assert.deepEqual(parseBudget(writes[0].json).habitPlans, data.habitPlans)
  alice.stop()
  identity = "bob"
  const bob = session("bob")
  bob.start()
  listeners.get("bob")!({ json: null, pending: false, fromCache: false })
  assert.equal(alice.commit({ ...data, habitPlans: [] }), false)
  assert.equal(bob.getSnapshot().data.habitPlans, undefined)
  assert.deepEqual(
    readCache(storage, "alice")?.data.habitPlans,
    data.habitPlans,
  )
  bob.stop()
  assert.equal(writes.length, 1)
})
