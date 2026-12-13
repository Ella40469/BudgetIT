import assert from "node:assert/strict"
import test from "node:test"
import { assessAffordability } from "../../src/lib/analytics/affordability.ts"
import {
  assertBudget,
  emptyBudget,
  mergeBudgets,
  parseBudget,
} from "../../src/lib/budget/budget-data.ts"
import { deriveBudget } from "../../src/lib/budget/budget-calculations.ts"
import {
  clearBudgetHistory,
  restoreBudgetSnapshot,
} from "../../src/lib/budget/budget-history.ts"
import {
  createHabitPlan,
  habitProgress,
  normalizePurchaseDescription,
  practicalHabitAction,
  recommendSpending,
  reviewHabitPlan,
} from "../../src/lib/analytics/spending-coach.ts"
import { addDays } from "../../src/lib/format.ts"
import { readCache, writeCache } from "../../src/lib/services/device-storage.ts"
import type { Expense, HabitDifficulty, HabitPlan } from "../../src/lib/types.ts"
import { MemoryStorage } from "../helpers.ts"

const today = "2026-11-20"
const timestamp = `${today}T10:00:00.000Z`
function entry(
  id: string,
  offset: number,
  amount = 80,
  description = "Milk tea",
  rest: Partial<Expense> = {},
): Expense {
  return {
    id,
    date: addDays(today, offset),
    amount,
    description,
    category: "Food",
    isNeeds: false,
    createdAt: timestamp,
    ...rest,
  }
}
function drinks() {
  return [
    entry("a", -7),
    entry("b", -5, 80, " milk   TEA! "),
    entry("c", -3, 80, "Milk-tea"),
    entry("d", -1),
  ]
}
function previous(rest: Partial<HabitPlan> = {}): HabitPlan {
  return {
    id: "previous",
    category: "Food",
    baselineStart: "2026-11-05",
    baselineEnd: "2026-11-11",
    baselineAmount: 1000,
    baselineTotal: 1100,
    baselineCount: 4,
    limit: 800,
    startDate: "2026-11-13",
    endDate: "2026-11-19",
    createdAt: "2026-11-12T10:00:00.000Z",
    completeness: "complete",
    difficulty: "manageable",
    ...rest,
  }
}
function ready(entries = drinks(), plans: HabitPlan[] = []) {
  const recommendation = recommendSpending(entries, today, plans)
  assert.equal(recommendation.kind, "ready")
  if (recommendation.kind !== "ready")
    throw new Error("Expected a recommendation")
  return recommendation
}

test("matching ignores only case, whitespace, and punctuation; original descriptions remain visible", () => {
  assert.equal(normalizePurchaseDescription("  MILK---tea!  "), "milk tea")
  assert.notEqual(
    normalizePurchaseDescription("Iced coffee"),
    normalizePurchaseDescription("Coffee"),
  )
  const r = ready()
  assert.deepEqual(r.patterns, [
    { description: "Milk tea", baselineCount: 4, baselineAmount: 320 },
  ])
  assert.deepEqual(
    practicalHabitAction(r.patterns, r.baselineAmount, r.limit),
    {
      description: "Milk tea",
      baselineCount: 4,
      baselineAmount: 320,
      skipCount: 1,
      estimatedReduction: 80,
    },
  )
})

test("patterns stay within category and wants; deposits, future entries, and one-date repeats do not become habits", () => {
  const entries = [
    entry("a", -7),
    entry("b", -7),
    entry("c", -4, 80, "Other item"),
    entry("d", -1, 80, "Third item"),
    entry("need", -5, 80, "Milk tea", { isNeeds: true }),
    entry("deposit", -5, 80, "Milk tea", { goalId: "goal" }),
    entry("future", 1),
    entry("other-category", -5, 80, "Milk tea", { category: "Leisure" }),
  ]
  assert.deepEqual(ready(entries).patterns, [])
})

test("practical steps recompute for adjusted limits, including zero, without claiming an unsupported action", () => {
  const r = ready()
  assert.equal(practicalHabitAction(r.patterns, 320, 160)?.skipCount, 2)
  assert.equal(practicalHabitAction(r.patterns, 320, 0)?.skipCount, 4)
  assert.equal(practicalHabitAction(r.patterns, 320, 320), undefined)
  assert.equal(practicalHabitAction([], 320, 256), undefined)
  const smallGroup = [
    { description: "Drink", baselineCount: 2, baselineAmount: 100 },
  ]
  assert.equal(practicalHabitAction(smallGroup, 600, 400), undefined)
  const uneven = practicalHabitAction(
    [{ description: "Drink", baselineCount: 3, baselineAmount: 100 }],
    100,
    66.66,
  )!
  assert.equal(uneven.skipCount, 2)
  assert.equal(uneven.estimatedReduction, 66.67)
})

test("repeated groups use greatest total first, with a stable description tie-break", () => {
  const entries = [
    entry("b1", -7, 100, "B"),
    entry("b2", -5, 100, "B"),
    entry("a1", -4, 100, "A"),
    entry("a2", -1, 100, "A"),
  ]
  const r = ready(entries)
  assert.equal(
    practicalHabitAction(r.patterns, r.baselineAmount, r.limit)?.description,
    "A",
  )
  entries[0].amount = 101
  const bigger = ready(entries)
  assert.equal(
    practicalHabitAction(bigger.patterns, bigger.baselineAmount, bigger.limit)
      ?.description,
    "B",
  )
})

for (const difficulty of ["easy", "manageable", "difficult"] as const) {
  for (const met of [true, false]) {
    test(`next target combines ${difficulty} feedback with ${
      met ? "met" : "exceeded"
    } recorded spending`, () => {
      const entries = met
        ? drinks()
        : [...drinks(), entry("extra", -2, 600, "Other food")]
      const before = structuredClone(entries)
      const p = previous({ difficulty })
      const r = ready(entries, [p])
      const expected =
        !met || difficulty === "difficult"
          ? 15
          : difficulty === "easy"
            ? 25
            : 20
      assert.equal(r.suggestedReductionPercent, expected)
      assert.equal(r.basedOnPlanId, p.id)
      assert.equal(
        r.limit,
        Math.round(r.baselineAmount * 100 * (1 - expected / 100)) / 100,
      )
      assert.deepEqual(entries, before)
      assert.equal(p.limit, 800)
    })
  }
}

test("default, stale, other-category, incomplete, unanswered, stopped, and live reviews never personalize a suggestion", () => {
  const cases = [
    previous({ difficulty: undefined }),
    previous({ completeness: "incomplete", difficulty: "easy" }),
    previous({ completeness: "unsure" }),
    previous({ category: "Leisure", difficulty: "easy" }),
    previous({ endDate: addDays(today, -31), difficulty: "easy" }),
    previous({
      stoppedOn: "2026-11-15",
      difficulty: undefined,
      completeness: undefined,
    }),
    previous({ endDate: today, difficulty: "easy" }),
  ]
  for (const p of cases)
    assert.equal(ready(drinks(), [p]).suggestedReductionPercent, 20)
  const older = previous({
    id: "older",
    endDate: "2026-11-18",
    difficulty: "easy",
  })
  const latestIncomplete = previous({ completeness: "incomplete" })
  assert.equal(ready(drinks(), [older, latestIncomplete]).reason, "default")
  assert.equal(
    ready(drinks(), [
      previous({ endDate: addDays(today, -30), difficulty: "easy" }),
    ]).suggestedReductionPercent,
    25,
  )
})

test("personalization stays inside the 5–30% trial range even after extreme custom targets", () => {
  assert.equal(
    ready(drinks(), [previous({ limit: 950, difficulty: "difficult" })])
      .suggestedReductionPercent,
    5,
  )
  assert.equal(
    ready(drinks(), [previous({ limit: 700, difficulty: "easy" })])
      .suggestedReductionPercent,
    30,
  )
  assert.equal(
    ready(drinks(), [previous({ limit: 0, difficulty: "difficult" })])
      .suggestedReductionPercent,
    30,
  )
  assert.equal(
    ready(drinks(), [previous({ limit: 999, difficulty: "difficult" })]).reason,
    "bounded",
  )
})

test("review fields update independently, accept legacy completeness calls, and reject pending or empty reviews", () => {
  const p = previous({ difficulty: undefined, completeness: undefined })
  const rated = reviewHabitPlan(p, today, { difficulty: "difficult" })
  assert.equal(rated.completeness, undefined)
  const reviewed = reviewHabitPlan(rated, today, { completeness: "complete" })
  assert.equal(reviewed.difficulty, "difficult")
  assert.equal(
    reviewHabitPlan(reviewed, today, "incomplete").difficulty,
    "difficult",
  )
  assert.throws(() => reviewHabitPlan(p, today, {}), /valid review/)
  assert.throws(
    () =>
      reviewHabitPlan(p, today, { difficulty: "unknown" as HabitDifficulty }),
    /valid review/,
  )
  const live = createHabitPlan(
    drinks(),
    [],
    today,
    256,
    true,
    "live",
    timestamp,
  )
  assert.throws(
    () => reviewHabitPlan(live, today, { difficulty: "easy" }),
    /after/,
  )
})

test("accepted actions and baselines survive expense changes while review totals recalculate", () => {
  const entries = drinks()
  const p = createHabitPlan(
    entries,
    [previous({ difficulty: "easy" })],
    today,
    160,
    true,
    "new",
    timestamp,
  )
  assert.equal(p.suggestedReductionPercent, 25)
  assert.equal(p.basedOnPlanId, "previous")
  assert.equal(p.action?.skipCount, 2)
  const snapshot = structuredClone(p)
  entries[0].description = "Changed description"
  entries[0].amount = 500
  const later = [...entries, entry("target", 1, 100)]
  assert.equal(habitProgress(p, later, p.endDate).spent, 100)
  assert.equal(habitProgress(p, [], p.endDate).spent, 0)
  assert.deepEqual(p, snapshot)
})

function needs() {
  return [
    entry("old", -7, 100, "Meal", { isNeeds: true }),
    entry("fare", -4, 250, "Fare", { isNeeds: true }),
    entry("books", -1, 350, "Books", { isNeeds: true }),
  ]
}
const context = {
  today,
  balance: 1000,
  daysLeft: 5,
  calendarDays: 7,
  dailySafe: 200,
}

for (const [price, status] of [
  [301, "risky"],
  [300, "tight"],
  [161, "tight"],
  [160, "safe"],
  [1000, "risky"],
  [1001, "over"],
] as const) {
  test(`affordability uses recorded needs and correct comparison boundaries: ${price} → ${status}`, () => {
    const result = assessAffordability(price, context, needs())
    assert.equal(result.status, status)
    assert.equal(result.needsHistory.dailyAverage, 100)
    assert.equal(result.calendarRateAfter, result.newBalance / 7)
    assert.equal(result.newRate, result.newBalance / 5)
  })
}

test("needs history excludes deposits, wants, today, future, and out-of-range spending; no history remains neutral", () => {
  const entries = [
    ...needs(),
    entry("want", -3, 1000),
    entry("deposit", -3, 1000, "Deposit", { isNeeds: true, goalId: "goal" }),
    entry("today", 0, 1000, "Today", { isNeeds: true }),
    entry("future", 1, 1000, "Future", { isNeeds: true }),
    entry("past", -8, 1000, "Past", { isNeeds: true }),
  ]
  const before = structuredClone(entries)
  const result = assessAffordability(300, context, entries)
  assert.equal(result.needsHistory.total, 700)
  assert.equal(result.needsHistory.loggedDays, 3)
  assert.deepEqual(entries, before)
  for (const history of [
    [],
    drinks(),
    needs().slice(0, 2),
    needs().map((e) => ({ ...e, amount: 0 })),
  ]) {
    assert.equal(
      assessAffordability(100, context, history).status,
      "insufficient",
    )
    assert.equal(
      assessAffordability(100, context, history).needsHistory.dailyAverage,
      null,
    )
  }
  assert.equal(assessAffordability(1001, context, []).status, "over")
  const recent = needs().map((e) => ({
    ...e,
    date: e.id === "old" ? addDays(today, -6) : e.date,
  }))
  assert.equal(assessAffordability(100, context, recent).status, "insufficient")
})

test("school-day settings change the displayed allowance rate without changing calendar-day needs advice", () => {
  const data = {
    ...emptyBudget(),
    expenses: needs(),
    allowances: [
      {
        id: "income",
        source: "Parents" as const,
        amount: 2000,
        date: today,
        createdAt: timestamp,
      },
    ],
  }
  data.profile.nextRefillDate = "2026-11-27"
  data.profile.daysMode = "allDays"
  const all = assessAffordability(600, deriveBudget(data, today), data.expenses)
  data.profile.daysMode = "schoolDays"
  const school = assessAffordability(
    600,
    deriveBudget(data, today),
    data.expenses,
  )
  assert.equal(all.status, school.status)
  assert.equal(all.calendarRateAfter, school.calendarRateAfter)
  assert.notEqual(all.newRate, school.newRate)
})

test("new coaching fields round-trip through imports, account caches, recovery, and clear/Undo; old plans remain valid", () => {
  const p = createHabitPlan(drinks(), [], today, 256, true, "new", timestamp)
  const reviewed = reviewHabitPlan(p, addDays(p.endDate, 1), {
    difficulty: "manageable",
    completeness: "complete",
  })
  const data = { ...emptyBudget(), expenses: drinks(), habitPlans: [reviewed] }
  const parsed = parseBudget(JSON.stringify(data))
  assert.deepEqual(parsed.habitPlans, data.habitPlans)
  const imported = mergeBudgets(emptyBudget("Account"), data)
  const storage = new MemoryStorage()
  writeCache(storage, {
    version: 3,
    ownerUid: "alice",
    data: imported,
    pending: false,
    baseJson: null,
  })
  assert.deepEqual(
    readCache(storage, "alice")!.data.habitPlans,
    data.habitPlans,
  )
  assert.equal(readCache(storage, "bob"), null)
  const cleared = clearBudgetHistory(parsed)
  assert.deepEqual(
    restoreBudgetSnapshot(cleared.next, cleared.snapshot).habitPlans,
    data.habitPlans,
  )
  const old = previous({ difficulty: undefined })
  assert.doesNotThrow(() =>
    assertBudget({ ...emptyBudget(), habitPlans: [old] }),
  )
  for (const patch of [
    { difficulty: "bad" },
    { suggestedReductionPercent: 31 },
    { suggestedReductionPercent: 0 },
    { basedOnPlanId: p.id },
    { action: { ...p.action, skipCount: 0 } },
    { action: { ...p.action, estimatedReduction: 79.99 } },
    { action: { ...p.action, description: "!!!" } },
    { action: { ...p.action, baselineCount: 999 } },
    { stoppedOn: p.startDate, difficulty: "easy" },
  ]) {
    assert.throws(() =>
      assertBudget({ ...emptyBudget(), habitPlans: [{ ...p, ...patch }] }),
    )
  }
})
