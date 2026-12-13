import { addDays, mondayOf, todayStr } from '../format.ts'
import type { BudgetData } from './budget-calculations.ts'
import { habitStatus, normalizePurchaseDescription } from '../analytics/spending-coach.ts'
import { CATEGORY_ORDER, type HabitPlan } from '../types.ts'

type RecordValue = Record<string, unknown>
const object = (value: unknown): value is RecordValue => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const money = (value: unknown, positive = false): value is number => typeof value === 'number' && Number.isFinite(value) && (positive ? value > 0 : value >= 0)
const optionalText = (value: unknown) => value === undefined || typeof value === 'string'
const oneOf = (value: unknown, values: string[]) => typeof value === 'string' && values.includes(value)
export const validDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
const createdAt = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value))

export function emptyBudget(name = 'Student'): BudgetData {
  return {
    profile: { name, weeklyBudget: 0, nextRefillDate: addDays(mondayOf(todayStr()), 7), cycle: 'weekly', daysMode: 'schoolDays' },
    expenses: [], allowances: [], goals: [],
  }
}

/** Reject malformed records before any view or calculation can consume them. */
export function assertBudget(value: unknown): asserts value is BudgetData {
  if (!object(value) || !object(value.profile)) throw new Error('The budget profile is missing.')
  const p = value.profile
  if (!text(p.name) || !money(p.weeklyBudget) || !validDate(p.nextRefillDate) || !oneOf(p.cycle, ['weekly', 'biweekly', 'monthly']) || !oneOf(p.daysMode, ['schoolDays', 'allDays'])) {
    throw new Error('The budget settings contain invalid values.')
  }
  if (value.demo !== undefined && typeof value.demo !== 'boolean') throw new Error('The budget type is invalid.')
  const ids = new Set<string>()
  for (const key of ['expenses', 'allowances', 'goals'] as const) {
    const records = value[key]
    if (!Array.isArray(records)) throw new Error(`The ${key} list is missing.`)
    for (const record of records) {
      if (!object(record) || !text(record.id) || ids.has(record.id) || !createdAt(record.createdAt)) throw new Error(`The ${key} list contains an invalid or duplicate record.`)
      ids.add(record.id)
      if (key === 'expenses') {
        if (!money(record.amount, true) || !text(record.description) || !validDate(record.date) || typeof record.isNeeds !== 'boolean' || !oneOf(record.category, [...CATEGORY_ORDER]) || (record.goalId !== undefined && !text(record.goalId)) || (record.stash !== undefined && typeof record.stash !== 'boolean')) throw new Error('An expense contains invalid values.')
      } else if (key === 'allowances') {
        if (!money(record.amount, true) || !validDate(record.date) || !optionalText(record.note) || !oneOf(record.source, ['Parents', 'Part-time', 'Scholarship', 'Sideline', 'Relatives', 'Others'])) throw new Error('An allowance contains invalid values.')
      } else if (!text(record.name) || !money(record.target, true) || !money(record.saved) || (record.targetDate !== undefined && !validDate(record.targetDate)) || !oneOf(record.tint, ['lilac', 'peach', 'sage', 'rose'])) throw new Error('A savings goal contains invalid values.')
    }
  }
  const goals = new Set((value.goals as RecordValue[]).map((g) => g.id))
  if ((value.expenses as RecordValue[]).some((e) => e.goalId !== undefined && !goals.has(e.goalId))) throw new Error('A deposit refers to a missing savings goal.')
  if (value.habitPlans !== undefined) {
    if (!Array.isArray(value.habitPlans)) throw new Error('The spending targets list is invalid.')
    const centMoney = (v: unknown, positive = false) => money(v, positive) && Math.abs(v * 100 - Math.round(v * 100)) < 0.000001
    for (const plan of value.habitPlans) {
      if (!object(plan) || !text(plan.id) || ids.has(plan.id) || !createdAt(plan.createdAt)
        || !oneOf(plan.category, [...CATEGORY_ORDER]) || !validDate(plan.baselineStart) || !validDate(plan.baselineEnd)
        || !validDate(plan.startDate) || !validDate(plan.endDate)
        || addDays(plan.baselineStart, 6) !== plan.baselineEnd || addDays(plan.baselineEnd, 2) !== plan.startDate
        || addDays(plan.startDate, 6) !== plan.endDate
        || !centMoney(plan.baselineAmount, true) || !centMoney(plan.baselineTotal, true)
        || (plan.baselineTotal as number) < (plan.baselineAmount as number)
        || !centMoney(plan.limit) || (plan.limit as number) >= (plan.baselineAmount as number)
        || !Number.isInteger(plan.baselineCount) || (plan.baselineCount as number) < 2
        || (plan.stoppedOn !== undefined && (!validDate(plan.stoppedOn) || plan.stoppedOn < addDays(plan.startDate, -1) || plan.stoppedOn > plan.endDate))
        || (plan.completeness !== undefined && (!oneOf(plan.completeness, ['complete', 'incomplete', 'unsure']) || plan.stoppedOn !== undefined))) {
        throw new Error('A spending target contains invalid values.')
      }
      ids.add(plan.id)
      if ((plan.difficulty !== undefined && (!oneOf(plan.difficulty, ['easy', 'manageable', 'difficult']) || plan.stoppedOn !== undefined))
        || (plan.suggestedReductionPercent !== undefined && (!centMoney(plan.suggestedReductionPercent) || (plan.suggestedReductionPercent as number) < 5 || (plan.suggestedReductionPercent as number) > 30))
        || (plan.basedOnPlanId !== undefined && (!text(plan.basedOnPlanId) || plan.basedOnPlanId === plan.id))) throw new Error('A spending target contains invalid coaching feedback.')
      if (plan.action !== undefined) {
        const action = plan.action
        if (!object(action) || !text(action.description) || !normalizePurchaseDescription(action.description)
          || !Number.isInteger(action.baselineCount) || (action.baselineCount as number) < 2 || (action.baselineCount as number) > (plan.baselineCount as number)
          || !centMoney(action.baselineAmount, true) || (action.baselineAmount as number) > (plan.baselineAmount as number)
          || !Number.isInteger(action.skipCount) || (action.skipCount as number) < 1 || (action.skipCount as number) > (action.baselineCount as number)
          || !centMoney(action.estimatedReduction, true) || (action.estimatedReduction as number) > (action.baselineAmount as number)
          || Math.round((action.estimatedReduction as number) * 100) !== Math.round((action.baselineAmount as number) * 100 * (action.skipCount as number) / (action.baselineCount as number))) throw new Error('A spending target contains an invalid practical suggestion.')
      }
    }
    const livePlans = (value.habitPlans as HabitPlan[]).filter((plan) => ['pending', 'active'].includes(habitStatus(plan, todayStr())))
    if (livePlans.length > 1) throw new Error('The budget contains overlapping pending or active spending targets. Only one target can run at a time.')
  }
}

export function parseBudget(raw: string): BudgetData {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new Error('The saved budget is not valid JSON.') }
  assertBudget(value)
  return value
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (object(value)) return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`
  return JSON.stringify(value)
}

/** Imports are all-or-nothing; different records sharing an ID require human review. */
export function mergeBudgets(account: BudgetData, source: BudgetData): BudgetData {
  assertBudget(account)
  assertBudget(source)
  const merge = <T extends { id: string }>(base: T[], extra: T[]) => {
    const records = new Map(base.map((record) => [record.id, record]))
    for (const record of extra) {
      const existing = records.get(record.id)
      if (existing && canonical(existing) !== canonical(record)) throw new Error('Some record IDs have different contents. Nothing was imported; both copies were kept.')
      if (!existing) records.set(record.id, record)
    }
    return [...records.values()]
  }
  const newest = <T extends { date: string; createdAt: string }>(records: T[]) => records.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const habitPlans = merge(account.habitPlans ?? [], source.habitPlans ?? [])
  const livePlans = habitPlans.filter((plan) => ['pending', 'active'].includes(habitStatus(plan, todayStr())))
  if (livePlans.length > 1) throw new Error('The budgets contain overlapping pending or active spending targets. Finish or stop a target before importing. Nothing was imported; both copies were kept.')
  const result = { ...account, expenses: newest(merge(account.expenses, source.expenses)), allowances: newest(merge(account.allowances, source.allowances)), goals: merge(account.goals, source.goals), ...((account.habitPlans || source.habitPlans) ? { habitPlans } : {}) }
  assertBudget(result)
  return result
}

export const recordCounts = (data: BudgetData) => `${data.expenses.length} expenses, ${data.allowances.length} allowances, ${data.goals.length} goals, and ${data.habitPlans?.length ?? 0} spending targets`
