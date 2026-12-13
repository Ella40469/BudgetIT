import type { deriveBudget } from "../budget/budget-calculations.ts"
import { addDays } from "../format.ts"
import type { AffordResult, AffordStatus, Expense } from "../types.ts"

type Context = Pick<ReturnType<typeof deriveBudget>, "today" | "balance" | "daysLeft" | "calendarDays" | "dailySafe">

export function assessAffordability(
  price: number,
  context: Context,
  expenses: Expense[],
): AffordResult {
  const { today, balance, daysLeft, calendarDays, dailySafe } = context
  const baselineStart = addDays(today, -7)
  const baselineEnd = addDays(today, -1)
  const spending = expenses.filter((e) => !e.goalId && e.date <= baselineEnd)
  const needs = spending.filter((e) => e.isNeeds && e.date >= baselineStart)
  const totalCents = needs.reduce(
    (total, e) => total + Math.round(e.amount * 100),
    0,
  )
  const loggedDays = new Set(needs.map((e) => e.date)).size
  const eligible =
    totalCents > 0 &&
    loggedDays >= 3 &&
    spending.some((e) => e.date <= baselineStart)
  const afterCents = Math.round(balance * 100) - Math.round(price * 100)
  let status: AffordStatus = "insufficient"
  if (afterCents < 0) status = "over"
  else if (eligible) {
    // Compare unrounded amounts in the same calendar-day units.
    status =
      afterCents * 7 < totalCents * calendarDays
        ? "risky"
        : afterCents * 7 * 5 < totalCents * calendarDays * 6
          ? "tight"
          : "safe"
  }
  return {
    price,
    newBalance: afterCents / 100,
    days: daysLeft,
    currentRate: dailySafe,
    newRate: afterCents / 100 / daysLeft,
    status,
    calendarDays,
    calendarRateAfter: afterCents / 100 / calendarDays,
    needsHistory: {
      baselineStart,
      baselineEnd,
      total: totalCents / 100,
      loggedDays,
      dailyAverage: eligible ? totalCents / 100 / 7 : null,
    },
  }
}
