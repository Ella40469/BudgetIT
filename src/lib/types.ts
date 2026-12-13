export const CATEGORY_ORDER = ['Food', 'Transport', 'Load', 'Supplies', 'Ambag', 'Leisure', 'Others'] as const
export type Category = typeof CATEGORY_ORDER[number]
export type Source = 'Parents' | 'Part-time' | 'Scholarship' | 'Sideline' | 'Relatives' | 'Others'
export type Cycle = 'weekly' | 'biweekly' | 'monthly'
export type DaysMode = 'schoolDays' | 'allDays'
export type Tint = 'lilac' | 'peach' | 'sage' | 'rose'

export interface Profile {
  name: string
  weeklyBudget: number
  nextRefillDate: string
  cycle: Cycle
  daysMode: DaysMode
}

export interface Expense {
  id: string
  amount: number
  category: Category
  description: string
  date: string
  isNeeds: boolean
  /** Set when this entry is money moved into a savings goal */
  goalId?: string
  stash?: boolean
  createdAt: string
}

export interface Allowance {
  id: string
  amount: number
  source: Source
  date: string
  note?: string
  createdAt: string
}

export type LoggingCompleteness = 'complete' | 'incomplete' | 'unsure'
export type HabitDifficulty = 'easy' | 'manageable' | 'difficult'

export interface HabitReview {
  completeness?: LoggingCompleteness
  difficulty?: HabitDifficulty
}

export interface PurchasePattern {
  description: string
  baselineCount: number
  baselineAmount: number
}

export interface HabitAction extends PurchasePattern {
  skipCount: number
  estimatedReduction: number
}

/** Accepted baselines are snapshots; later expense edits only change the outcome. */
export interface HabitPlan {
  id: string
  category: Category
  baselineStart: string
  baselineEnd: string
  baselineAmount: number
  baselineTotal: number
  baselineCount: number
  limit: number
  startDate: string
  endDate: string
  createdAt: string
  stoppedOn?: string
  completeness?: LoggingCompleteness
  difficulty?: HabitDifficulty
  action?: HabitAction
  suggestedReductionPercent?: number
  basedOnPlanId?: string
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  targetDate?: string
  tint: Tint
  createdAt: string
}

export type AffordStatus = 'safe' | 'tight' | 'risky' | 'over' | 'insufficient'

export interface AffordResult {
  price: number
  newBalance: number
  days: number
  currentRate: number
  newRate: number
  status: AffordStatus
  calendarDays: number
  calendarRateAfter: number
  needsHistory: {
    baselineStart: string
    baselineEnd: string
    total: number
    loggedDays: number
    dailyAverage: number | null
  }
}
