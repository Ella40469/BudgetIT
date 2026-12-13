import { addDays } from "../format.ts"
import {
  CATEGORY_ORDER,
  type Expense,
  type HabitPlan,
  type LoggingCompleteness,
  type HabitAction,
  type HabitReview,
  type PurchasePattern,
} from "../types.ts"

const cents = (amount: number) => Math.round(amount * 100)
const sum = (expenses: Expense[]) =>
  expenses.reduce((total, e) => total + cents(e.amount), 0) / 100

export function habitStatus(plan: HabitPlan, today: string) {
  if (plan.stoppedOn) return "stopped"
  if (today < plan.startDate) return "pending"
  return today > plan.endDate ? "completed" : "active"
}

export function liveHabitPlan(plans: HabitPlan[], today: string) {
  return plans.find((plan) =>
    ["pending", "active"].includes(habitStatus(plan, today)),
  )
}

export const normalizePurchaseDescription = (description: string) =>
  description
    .toLowerCase()
    .replace(/[\p{P}\s]+/gu, " ")
    .trim()

export function purchasePatterns(expenses: Expense[]): PurchasePattern[] {
  const groups = new Map<string, {
    description: string
    entries: Expense[]
  }>()
  // Choose a consistent display description even if imports reorder the records.
  for (const entry of [...expenses].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  )) {
    const key = normalizePurchaseDescription(entry.description)
    if (!key) continue
    const group = groups.get(key) ?? {
      description: entry.description.trim(),
      entries: [],
    }
    group.entries.push(entry)
    groups.set(key, group)
  }
  return [...groups.values()]
    .filter(
      (g) =>
        g.entries.length >= 2 &&
        new Set(g.entries.map((e) => e.date)).size >= 2,
    )
    .map((g) => ({
      description: g.description,
      baselineCount: g.entries.length,
      baselineAmount: sum(g.entries),
    }))
    .sort(
      (a, b) =>
        b.baselineAmount - a.baselineAmount ||
        normalizePurchaseDescription(a.description).localeCompare(
          normalizePurchaseDescription(b.description),
        ),
    )
}

export function practicalHabitAction(
  patterns: PurchasePattern[],
  baselineAmount: number,
  limit: number,
): HabitAction | undefined {
  if (habitLimitError(limit, baselineAmount)) return undefined
  const reduction = cents(baselineAmount) - cents(limit)
  const group = patterns.find((p) => cents(p.baselineAmount) >= reduction)
  if (!group) return undefined
  const skipCount = Math.min(
    group.baselineCount,
    Math.ceil((reduction * group.baselineCount) / cents(group.baselineAmount)),
  )
  return {
    ...group,
    skipCount,
    estimatedReduction:
      Math.round(
        (cents(group.baselineAmount) * skipCount) / group.baselineCount,
      ) / 100,
  }
}

function nextReduction(
  expenses: Expense[],
  plans: HabitPlan[],
  category: HabitPlan["category"],
  today: string,
) {
  const previous = plans
    .filter(
      (p) =>
        p.category === category &&
        habitStatus(p, today) === "completed" &&
        p.endDate >= addDays(today, -30),
    )
    .sort(
      (a, b) =>
        b.endDate.localeCompare(a.endDate) ||
        b.createdAt.localeCompare(a.createdAt) ||
        a.id.localeCompare(b.id),
    )[0]
  if (
    !previous ||
    previous.completeness !== "complete" ||
    !previous.difficulty
  ) {
    return {
      suggestedReductionPercent: 20,
      reason: "default" as const,
      basedOnPlanId: undefined,
    }
  }
  const oldPercent =
    (100 * (cents(previous.baselineAmount) - cents(previous.limit))) /
    cents(previous.baselineAmount)
  const met = habitProgress(previous, expenses, today).remaining >= 0
  const change =
    !met || previous.difficulty === "difficult"
      ? -5
      : previous.difficulty === "easy"
        ? 5
        : 0
  const adjusted = oldPercent + change
  const suggestedReductionPercent =
    Math.round(Math.max(5, Math.min(30, adjusted)) * 100) / 100
  const reason =
    adjusted < 5 || adjusted > 30
      ? "bounded" as const
      : change < 0
        ? "gentler" as const
        : change > 0
          ? "harder" as const
          : "same" as const
  return { suggestedReductionPercent, reason, basedOnPlanId: previous.id }
}

export function recommendSpending(
  expenses: Expense[],
  today: string,
  plans: HabitPlan[] = [],
) {
  const baselineStart = addDays(today, -7)
  const baselineEnd = addDays(today, -1)
  const spending = expenses.filter((e) => !e.goalId && e.date <= baselineEnd)
  const baseline = spending.filter((e) => e.date >= baselineStart)
  const hasHistory = spending.some((e) => e.date <= baselineStart)
  if (!hasHistory || new Set(baseline.map((e) => e.date)).size < 3) {
    return { kind: "history" as const, baselineStart, baselineEnd }
  }
  const candidates = CATEGORY_ORDER.map((category) => {
    const wants = baseline.filter((e) => e.category === category && !e.isNeeds)
    return { category, baselineCount: wants.length, baselineAmount: sum(wants) }
  })
    .filter((c) => c.baselineCount >= 2 && cents(c.baselineAmount) > 0)
    .sort((a, b) => b.baselineAmount - a.baselineAmount)
  const top = candidates[0]
  if (!top) return { kind: "no-wants" as const, baselineStart, baselineEnd }
  // At least one cent less, including very small positive baselines.
  const adaptation = nextReduction(expenses, plans, top.category, today)
  const limit =
    Math.min(
      cents(top.baselineAmount) - 1,
      Math.round(
        cents(top.baselineAmount) *
          (1 - adaptation.suggestedReductionPercent / 100),
      ),
    ) / 100
  return {
    kind: "ready" as const,
    ...top,
    baselineStart,
    baselineEnd,
    baselineTotal: sum(baseline),
    limit,
    startDate: addDays(today, 1),
    endDate: addDays(today, 7),
    ...adaptation,
    patterns: purchasePatterns(
      baseline.filter((e) => e.category === top.category && !e.isNeeds),
    ),
  }
}

export function habitLimitError(value: number, baselineAmount: number) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    Math.abs(value * 100 - cents(value)) > 0.000001
  )
    return "Enter zero or a positive amount with up to two decimal places."
  if (cents(value) >= cents(baselineAmount))
    return "Choose a limit below your baseline spending."
  return undefined
}

export function createHabitPlan(
  expenses: Expense[],
  plans: HabitPlan[],
  today: string,
  limit: number,
  confirmed: boolean,
  id: string,
  createdAt: string,
): HabitPlan {
  if (liveHabitPlan(plans, today))
    throw new Error("Finish or stop your current spending target first.")
  const recommendation = recommendSpending(expenses, today, plans)
  if (recommendation.kind !== "ready")
    throw new Error(
      "There is not enough qualifying spending history for a target yet.",
    )
  if (!confirmed)
    throw new Error("Confirm that these records reflect a usual week for you.")
  const error = habitLimitError(limit, recommendation.baselineAmount)
  if (error) throw new Error(error)
  const action = practicalHabitAction(
    recommendation.patterns,
    recommendation.baselineAmount,
    limit,
  )
  return {
    id,
    createdAt,
    limit,
    category: recommendation.category,
    baselineStart: recommendation.baselineStart,
    baselineEnd: recommendation.baselineEnd,
    baselineAmount: recommendation.baselineAmount,
    baselineTotal: recommendation.baselineTotal,
    baselineCount: recommendation.baselineCount,
    startDate: recommendation.startDate,
    endDate: recommendation.endDate,
    suggestedReductionPercent: recommendation.suggestedReductionPercent,
    ...(recommendation.basedOnPlanId
      ? { basedOnPlanId: recommendation.basedOnPlanId }
      : {}),
    ...(action ? { action } : {}),
  }
}

export function stopHabitPlan(plan: HabitPlan, today: string): HabitPlan {
  if (!["pending", "active"].includes(habitStatus(plan, today)))
    throw new Error("Only a pending or active target can be stopped.")
  return { ...plan, stoppedOn: today }
}

export function reviewHabitPlan(
  plan: HabitPlan,
  today: string,
  review: LoggingCompleteness | HabitReview,
): HabitPlan {
  if (habitStatus(plan, today) !== "completed")
    throw new Error("Review is available after the seven-day target ends.")
  const patch = typeof review === "string" ? { completeness: review } : review
  if (
    (!patch.completeness && !patch.difficulty) ||
    (patch.completeness !== undefined &&
      !["complete", "incomplete", "unsure"].includes(patch.completeness)) ||
    (patch.difficulty !== undefined &&
      !["easy", "manageable", "difficult"].includes(patch.difficulty))
  )
    throw new Error("Choose a valid review response.")
  return {
    ...plan,
    ...(patch.completeness !== undefined
      ? { completeness: patch.completeness }
      : {}),
    ...(patch.difficulty !== undefined ? { difficulty: patch.difficulty } : {}),
  }
}

export function habitProgress(
  plan: HabitPlan,
  expenses: Expense[],
  today: string,
) {
  const entries = expenses.filter(
    (e) =>
      !e.goalId &&
      e.date >= plan.startDate &&
      e.date <= plan.endDate &&
      e.date <= today &&
      (!plan.stoppedOn || e.date <= plan.stoppedOn),
  )
  const spent = sum(
    entries.filter((e) => !e.isNeeds && e.category === plan.category),
  )
  return {
    status: habitStatus(plan, today),
    spent,
    total: sum(entries),
    remaining: (cents(plan.limit) - cents(spent)) / 100,
    change: (cents(plan.baselineAmount) - cents(spent)) / 100,
  }
}
