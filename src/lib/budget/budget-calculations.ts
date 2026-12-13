import {
  addDays,
  diffDays,
  fromStr,
  mondayOf,
  todayStr,
  toStr,
} from "../format.ts"
import type { Allowance, Expense, Goal, HabitPlan, Profile } from "../types.ts"

export interface BudgetData {
  profile: Profile
  expenses: Expense[]
  allowances: Allowance[]
  goals: Goal[]
  habitPlans?: HabitPlan[]
  demo?: boolean
}

export function deriveBudget(data: BudgetData, today = todayStr()) {
  const { profile, expenses, allowances, goals } = data
  const totalIn = allowances.reduce((s, a) => s + a.amount, 0)
  const spendingByDate = new Map<string, number>()
  const start = mondayOf(today)
  let totalOut = 0
  let stashed = 0
  let firstEntry = today
  for (const expense of expenses) {
    totalOut += expense.amount
    if (!expense.goalId)
      spendingByDate.set(
        expense.date,
        (spendingByDate.get(expense.date) ?? 0) + expense.amount,
      )
    if (expense.stash && expense.date >= start) stashed += expense.amount
    if (expense.date < firstEntry) firstEntry = expense.date
  }
  for (const allowance of allowances) {
    if (allowance.date < firstEntry) firstEntry = allowance.date
  }
  const balance = totalIn - totalOut

  // Roll the refill date forward by the cycle if it already passed
  let refill = profile.nextRefillDate || addDays(mondayOf(today), 7)
  let guard = 0
  while (refill <= today && guard++ < 400) {
    if (profile.cycle === "monthly") {
      const r = fromStr(refill)
      r.setMonth(r.getMonth() + 1)
      refill = toStr(r)
    } else refill = addDays(refill, profile.cycle === "biweekly" ? 14 : 7)
  }
  const calendarDays = Math.max(1, diffDays(today, refill))
  let schoolDays = 0
  for (let i = 0; i < calendarDays; i++) {
    const wd = fromStr(addDays(today, i)).getDay()
    if (wd !== 0 && wd !== 6) schoolDays++
  }
  schoolDays = Math.max(1, schoolDays)
  const daysLeft = profile.daysMode === "schoolDays" ? schoolDays : calendarDays
  const dailySafe = Math.max(0, balance / daysLeft)

  const todaySpent = spendingByDate.get(today) ?? 0

  // Savings for the week: each finished day under its target adds the difference to the pig
  const activeDays = profile.daysMode === "schoolDays" ? 5 : 7
  const dailyTarget = profile.weeklyBudget / activeDays
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    const target = profile.daysMode === "schoolDays" && i >= 5 ? 0 : dailyTarget
    const spent = spendingByDate.get(date) ?? 0
    const state: "past" | "today" | "future" =
      date < today ? "past" : date === today ? "today" : "future"
    return { date, target, spent, state, under: spent <= target }
  })
  const weekSpent = days.reduce((s, d) => s + d.spent, 0)
  // Only days since the first logged entry count, so untracked days aren't "saved"
  const pastDays = days.filter(
    (d) => d.state === "past" && d.date >= firstEntry,
  )
  const savedSoFar = pastDays.reduce(
    (s, d) => s + Math.max(0, d.target - d.spent),
    0,
  )
  const underDays = pastDays.filter((d) => d.target > 0 && d.under).length
  // Savings already moved into goals this week, so they can't be stashed twice
  const stashable = Math.max(0, savedSoFar - stashed)
  const todayTarget = days.find((d) => d.state === "today")?.target ?? 0

  const goalsSaved = goals.reduce((s, g) => s + g.saved, 0)
  const goalsTarget = goals.reduce((s, g) => s + g.target, 0)

  return {
    today,
    balance,
    refill,
    daysLeft,
    calendarDays,
    schoolDays,
    dailySafe,
    todaySpent,
    week: {
      days,
      spent: weekSpent,
      budget: profile.weeklyBudget,
      left: profile.weeklyBudget - weekSpent,
      dailyTarget,
      todayTarget,
      savedSoFar,
      underDays,
      stashed,
      stashable,
    },
    goalsSaved,
    goalsTarget,
  }
}
