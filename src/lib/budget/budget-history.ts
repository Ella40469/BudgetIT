import type { BudgetData } from "./budget-calculations.ts"
import type { Allowance, Expense, Goal, HabitPlan, Profile } from "../types.ts"

export interface BudgetSnapshot {
  expenses: Expense[]
  allowances: Allowance[]
  goals: Goal[]
  profile?: Profile
  habitPlans?: HabitPlan[]
}

export function clearBudgetHistory(data: BudgetData) {
  return {
    next: { ...data, expenses: [], allowances: [], habitPlans: [] },
    snapshot: {
      expenses: data.expenses,
      allowances: data.allowances,
      goals: data.goals,
      habitPlans: data.habitPlans ?? [],
    } satisfies BudgetSnapshot,
  }
}

export function restoreBudgetSnapshot(
  data: BudgetData,
  snapshot: BudgetSnapshot,
): BudgetData {
  return { ...data, ...snapshot, profile: snapshot.profile ?? data.profile }
}
