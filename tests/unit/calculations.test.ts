import assert from "node:assert/strict"
import test from "node:test"
import {
  deriveBudget,
  type BudgetData,
} from "../../src/lib/budget/budget-calculations.ts"
import { addDays } from "../../src/lib/format.ts"
import { summarizeSpending } from "../../src/lib/analytics/spending.ts"
import type { Category, Cycle, DaysMode, Expense } from "../../src/lib/types.ts"
import {
  originalAnalytics,
  originalBudget,
} from "../fixtures/original-calculations.ts"

const categories: Category[] = [
  "Food",
  "Transport",
  "Load",
  "Supplies",
  "Ambag",
  "Leisure",
  "Others",
]
const today = "2026-11-18"

function fixture(count: number): BudgetData {
  const expenses: Expense[] = Array.from({ length: count }, (_, i) => ({
    id: `expense-${i}`,
    amount: (((i * 17) % 30000) + 1) / 100,
    category: categories[i % categories.length],
    description: `Entry ${i}`,
    date: addDays(today, 2 - (i % 65)),
    isNeeds: i % 3 !== 0,
    createdAt: new Date(Date.UTC(2026, 10, 18, 0, 0, i)).toISOString(),
    goalId: i % 9 === 0 ? "goal-1" : undefined,
    stash: i % 18 === 0 ? true : undefined,
  }))
  return {
    profile: {
      name: "Test",
      weeklyBudget: 1500,
      nextRefillDate: "2026-11-23",
      cycle: "weekly",
      daysMode: "schoolDays",
    },
    expenses,
    allowances: count
      ? [
          {
            id: "allowance-1",
            amount: 10000,
            source: "Parents",
            date: "2026-11-02",
            createdAt: "2026-11-02T00:00:00.000Z",
          },
        ]
      : [],
    goals: count
      ? [
          {
            id: "goal-1",
            name: "Books",
            target: 6000,
            saved: 100,
            tint: "lilac",
            createdAt: "2026-11-01T00:00:00.000Z",
          },
        ]
      : [],
  }
}

for (const count of [0, 25, 10000]) {
  for (const mode of ["schoolDays", "allDays"] as DaysMode[]) {
    for (const date of [today, "2026-11-21", "2026-11-22", "2026-11-23"]) {
      test(`budget matches original: ${count} entries, ${mode}, ${date}`, () => {
        const data = fixture(count)
        data.profile.daysMode = mode
        const before = structuredClone(data)
        assert.deepStrictEqual(
          deriveBudget(data, date),
          originalBudget(data, date),
        )
        assert.deepStrictEqual(data, before)
      })
    }
  }
  for (const range of [7, 30]) {
    test(`analytics matches original: ${count} entries, ${range} days`, () => {
      const data = fixture(count)
      const before = structuredClone(data.expenses)
      assert.deepStrictEqual(
        summarizeSpending(data.expenses, today, range, categories),
        originalAnalytics(data.expenses, today, range, categories),
      )
      assert.deepStrictEqual(data.expenses, before)
    })
  }
}

for (const cycle of ["weekly", "biweekly", "monthly"] as Cycle[]) {
  test(`past refill dates retain ${cycle} rollover behavior`, () => {
    const data = fixture(25)
    data.profile.cycle = cycle
    data.profile.nextRefillDate = "2026-01-31"
    assert.deepStrictEqual(
      deriveBudget(data, today),
      originalBudget(data, today),
    )
  })
}

test("deposits reduce balance but do not count as daily or category spending", () => {
  const data = fixture(0)
  data.expenses = [
    {
      id: "deposit",
      amount: 75,
      category: "Others",
      description: "Saved",
      date: today,
      isNeeds: true,
      goalId: "goal",
      stash: true,
      createdAt: `${today}T00:00:00.000Z`,
    },
  ]
  const derived = deriveBudget(data, today)
  assert.equal(derived.balance, -75)
  assert.equal(derived.todaySpent, 0)
  assert.equal(derived.week.spent, 0)
  assert.equal(derived.week.stashed, 75)
  assert.equal(derived.week.stashable, 0)
  assert.equal(summarizeSpending(data.expenses, today, 7, categories).total, 0)
})

test("analytics includes both date boundaries and preserves category order on ties", () => {
  const expenses = fixture(5).expenses.map((expense, i) => ({
    ...expense,
    amount: 10,
    goalId: undefined,
    category: categories[i],
    date: addDays(today, [0, -6, -7, 1, -1][i]),
  }))
  const result = summarizeSpending(expenses, today, 7, categories)
  assert.deepStrictEqual(
    result.byCat.map(({ c }) => c),
    ["Food", "Transport", "Ambag"],
  )
  assert.equal(result.total, 30)
  assert.equal(result.days[0].v, 10)
  assert.equal(result.days[6].v, 10)
})

test("saved amounts only include tracked past days and subtract stashed deposits", () => {
  const data = fixture(0)
  data.profile.daysMode = "allDays"
  data.profile.weeklyBudget = 700
  data.allowances = [
    {
      id: "a",
      amount: 1000,
      source: "Parents",
      date: "2026-11-17",
      createdAt: "2026-11-17T00:00:00.000Z",
    },
  ]
  data.expenses = [
    {
      id: "s",
      amount: 30,
      category: "Others",
      description: "Saved",
      date: today,
      isNeeds: true,
      goalId: "goal",
      stash: true,
      createdAt: `${today}T00:00:00.000Z`,
    },
  ]
  const result = deriveBudget(data, today)
  assert.equal(result.week.savedSoFar, 100)
  assert.equal(result.week.stashable, 70)
})
