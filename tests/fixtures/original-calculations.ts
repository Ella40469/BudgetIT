import {
  addDays,
  diffDays,
  fromStr,
  mondayOf,
  toStr,
} from "../../src/lib/format.ts"
import type { BudgetData } from "../../src/lib/budget/budget-calculations.ts"
import type { Category, Expense } from "../../src/lib/types.ts"

// Frozen pre-optimization implementations used as regression oracles.
export function originalBudget(data: BudgetData, today: string) {
  const { profile, expenses, allowances, goals } = data
  const totalIn = allowances.reduce((s, a) => s + a.amount, 0)
  const totalOut = expenses.reduce((s, e) => s + e.amount, 0)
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

  const spending = expenses.filter((e) => !e.goalId)
  const todaySpent = spending
    .filter((e) => e.date === today)
    .reduce((s, e) => s + e.amount, 0)

  // Savings for the week: each finished day under its target adds the difference to the pig
  const start = mondayOf(today)
  const activeDays = profile.daysMode === "schoolDays" ? 5 : 7
  const dailyTarget = profile.weeklyBudget / activeDays
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    const target = profile.daysMode === "schoolDays" && i >= 5 ? 0 : dailyTarget
    const spent = spending
      .filter((e) => e.date === date)
      .reduce((s, e) => s + e.amount, 0)
    const state: "past" | "today" | "future" =
      date < today ? "past" : date === today ? "today" : "future"
    return { date, target, spent, state, under: spent <= target }
  })
  const weekSpent = days.reduce((s, d) => s + d.spent, 0)
  // Only days since the first logged entry count, so untracked days aren't "saved"
  const firstEntry = [...expenses, ...allowances].reduce(
    (m, x) => (x.date < m ? x.date : m),
    today,
  )
  const pastDays = days.filter(
    (d) => d.state === "past" && d.date >= firstEntry,
  )
  const savedSoFar = pastDays.reduce(
    (s, d) => s + Math.max(0, d.target - d.spent),
    0,
  )
  const underDays = pastDays.filter((d) => d.target > 0 && d.under).length
  // Savings already moved into goals this week, so they can't be stashed twice
  const stashed = expenses
    .filter((e) => e.stash && e.date >= start)
    .reduce((s, e) => s + e.amount, 0)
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

export function originalAnalytics(
  expenses: Expense[],
  today: string,
  range: number,
  categories: Category[],
) {
  const from = addDays(today, -(range - 1))
  const items = expenses.filter(
    (e) => !e.goalId && e.date >= from && e.date <= today,
  )
  const total = items.reduce((t, e) => t + e.amount, 0)
  const byCat = categories
    .map((c) => ({
      c,
      v: items
        .filter((e) => e.category === c)
        .reduce((t, e) => t + e.amount, 0),
    }))
    .filter((x) => x.v > 0)
    .sort((a, z) => z.v - a.v)
  const needs = items.filter((e) => e.isNeeds).reduce((t, e) => t + e.amount, 0)
  const days = Array.from({ length: range }, (_, i) => {
    const d = addDays(from, i)
    return {
      d,
      v: items.filter((e) => e.date === d).reduce((t, e) => t + e.amount, 0),
    }
  })
  return {
    total,
    byCat,
    needs,
    wants: total - needs,
    days,
    avg: total / range,
    peak: Math.max(1, ...days.map((x) => x.v)),
  }
}
