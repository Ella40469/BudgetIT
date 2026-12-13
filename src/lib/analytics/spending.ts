import { addDays } from "../format.ts"
import type { Category, Expense } from "../types.ts"

/** One pass over the entries; deposits are excluded from spending reports. */
export function summarizeSpending(
  expenses: Expense[],
  today: string,
  range: number,
  categories: readonly Category[],
) {
  const from = addDays(today, -(range - 1))
  const byDate = new Map<string, number>()
  const byCategory = new Map<Category, number>()
  let total = 0
  let needs = 0
  for (const expense of expenses) {
    if (expense.goalId || expense.date < from || expense.date > today) continue
    total += expense.amount
    if (expense.isNeeds) needs += expense.amount
    byDate.set(expense.date, (byDate.get(expense.date) ?? 0) + expense.amount)
    byCategory.set(
      expense.category,
      (byCategory.get(expense.category) ?? 0) + expense.amount,
    )
  }
  // Preserve metadata order for equal category totals.
  const byCat = categories
    .map((c) => ({ c, v: byCategory.get(c) ?? 0 }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
  const days = Array.from({ length: range }, (_, i) => {
    const d = addDays(from, i)
    return { d, v: byDate.get(d) ?? 0 }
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
