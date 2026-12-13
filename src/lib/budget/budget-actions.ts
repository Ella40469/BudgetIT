import { todayStr, uid } from "../format.ts"
import type { BudgetData } from "./budget-calculations.ts"
import type { BudgetSession } from "./budget-session.ts"
import type {
  Allowance,
  Expense,
  Goal,
  HabitReview,
  LoggingCompleteness,
  Profile,
} from "../types.ts"
import {
  clearBudgetHistory,
  restoreBudgetSnapshot,
  type BudgetSnapshot,
} from "./budget-history.ts"
import {
  createHabitPlan,
  reviewHabitPlan,
  stopHabitPlan,
} from "../analytics/spending-coach.ts"

const byNewest = <T extends { date: string; createdAt: string }>(items: T[]) =>
  [...items].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )

/** All action results require an accepted edit in the originating budget session. */
export function createBudgetActions(
  session: Pick<BudgetSession, "getSnapshot" | "commit">,
) {
  const commit = (next: BudgetData) => {
    if (!session.commit({ ...next, demo: false })) {
      throw new Error(
        "Your budget cannot be edited right now. Wait for loading or importing to finish, then try again.",
      )
    }
  }
  const cur = () => session.getSnapshot().data
  const adjustGoal = (
    goals: Goal[],
    goalId: string | undefined,
    delta: number,
  ) =>
    goalId
      ? goals.map((g) =>
          g.id === goalId ? { ...g, saved: Math.max(0, g.saved + delta) } : g,
        )
      : goals

  return {
    acceptHabitPlan(limit: number, confirmed: boolean) {
      const d = cur()
      const plan = createHabitPlan(
        d.expenses,
        d.habitPlans ?? [],
        todayStr(),
        limit,
        confirmed,
        uid("habit"),
        new Date().toISOString(),
      )
      commit({ ...d, habitPlans: [plan, ...(d.habitPlans ?? [])] })
      return plan
    },
    stopHabitPlan(id: string) {
      const d = cur()
      const plan = d.habitPlans?.find((p) => p.id === id)
      if (!plan) throw new Error("This spending target is no longer available.")
      const stopped = stopHabitPlan(plan, todayStr())
      commit({
        ...d,
        habitPlans: d.habitPlans!.map((p) => (p.id === id ? stopped : p)),
      })
    },
    reviewHabitPlan(id: string, review: LoggingCompleteness | HabitReview) {
      const d = cur()
      const plan = d.habitPlans?.find((p) => p.id === id)
      if (!plan) throw new Error("This spending target is no longer available.")
      const reviewed = reviewHabitPlan(plan, todayStr(), review)
      commit({
        ...d,
        habitPlans: d.habitPlans!.map((p) => (p.id === id ? reviewed : p)),
      })
    },
    addExpense(input: Omit<Expense, "id" | "createdAt">) {
      const e: Expense = {
        ...input,
        id: uid("ex"),
        createdAt: new Date().toISOString(),
      }
      commit({ ...cur(), expenses: byNewest([e, ...cur().expenses]) })
      return e
    },
    removeExpense(id: string) {
      const d = cur()
      const e = d.expenses.find((x) => x.id === id)
      if (!e) return undefined
      commit({
        ...d,
        expenses: d.expenses.filter((x) => x.id !== id),
        goals: adjustGoal(d.goals, e.goalId, -e.amount),
      })
      return e
    },
    restoreExpense(e: Expense) {
      const d = cur()
      if (d.expenses.some((x) => x.id === e.id)) return
      commit({
        ...d,
        expenses: byNewest([e, ...d.expenses]),
        goals: adjustGoal(d.goals, e.goalId, e.amount),
      })
    },
    addAllowance(input: Omit<Allowance, "id" | "createdAt">) {
      const a: Allowance = {
        ...input,
        id: uid("al"),
        createdAt: new Date().toISOString(),
      }
      commit({ ...cur(), allowances: byNewest([a, ...cur().allowances]) })
      return a
    },
    removeAllowance(id: string) {
      const d = cur()
      const a = d.allowances.find((x) => x.id === id)
      if (!a) return undefined
      commit({ ...d, allowances: d.allowances.filter((x) => x.id !== id) })
      return a
    },
    restoreAllowance(a: Allowance) {
      const d = cur()
      if (d.allowances.some((x) => x.id === a.id)) return
      commit({ ...d, allowances: byNewest([a, ...d.allowances]) })
    },
    addGoal(input: Omit<Goal, "id" | "createdAt" | "saved">) {
      const g: Goal = {
        ...input,
        saved: 0,
        id: uid("gl"),
        createdAt: new Date().toISOString(),
      }
      commit({ ...cur(), goals: [...cur().goals, g] })
      return g
    },
    /** Removes a goal and its deposits (the deposited money returns to the balance) */
    removeGoal(id: string) {
      const d = cur()
      const goal = d.goals.find((g) => g.id === id)
      if (!goal) return undefined
      const deposits = d.expenses.filter((e) => e.goalId === id)
      const index = d.goals.indexOf(goal)
      commit({
        ...d,
        goals: d.goals.filter((g) => g.id !== id),
        expenses: d.expenses.filter((e) => e.goalId !== id),
      })
      return { goal, deposits, index }
    },
    restoreGoal(r: { goal: Goal; deposits: Expense[]; index: number }) {
      const d = cur()
      if (d.goals.some((g) => g.id === r.goal.id)) return
      const goals = [...d.goals]
      goals.splice(r.index, 0, r.goal)
      commit({
        ...d,
        goals,
        expenses: byNewest([...r.deposits, ...d.expenses]),
      })
    },
    deposit(goalId: string, amount: number, stash = false) {
      const d = cur()
      const goal = d.goals.find((g) => g.id === goalId)
      if (!goal) return undefined
      const value = Math.min(amount, Math.max(0, goal.target - goal.saved))
      if (value <= 0) return undefined
      const e: Expense = {
        id: uid("ex"),
        amount: value,
        category: "Others",
        description: `Saved to ${goal.name}`,
        date: todayStr(),
        isNeeds: true,
        goalId,
        stash: stash || undefined,
        createdAt: new Date().toISOString(),
      }
      commit({
        ...d,
        expenses: byNewest([e, ...d.expenses]),
        goals: adjustGoal(d.goals, goalId, value),
      })
      return e
    },
    updateProfile(patch: Partial<Profile>) {
      const prev = cur().profile
      commit({ ...cur(), profile: { ...prev, ...patch } })
      return prev
    },
    clearHistory(): BudgetSnapshot {
      const d = cur()
      const cleared = clearBudgetHistory(d)
      commit(cleared.next)
      return cleared.snapshot
    },
    restoreSnapshot(s: BudgetSnapshot) {
      const d = cur()
      commit(restoreBudgetSnapshot(d, s))
    },
  }
}
