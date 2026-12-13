import { emptyBudget } from '../src/lib/budget/budget-data.ts'
import type { BudgetData } from '../src/lib/budget/budget-calculations.ts'
import type { DeviceStorage } from '../src/lib/services/device-storage.ts'

export class MemoryStorage implements DeviceStorage {
  values = new Map<string, string>()
  failWrites = false
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { if (this.failWrites) throw new Error('Storage full'); this.values.set(key, value) }
  removeItem(key: string) { this.values.delete(key) }
}
export function exampleBudget(name = 'Student'): BudgetData {
  return {
    ...emptyBudget(name),
    allowances: [{ id: 'income', amount: 1000, source: 'Parents', date: '2026-11-16', createdAt: '2026-11-16T08:00:00.000Z' }],
    expenses: [{ id: 'food', amount: 85, description: 'Lunch', category: 'Food', isNeeds: true, date: '2026-11-16', createdAt: '2026-11-16T09:00:00.000Z' }],
    goals: [{ id: 'books', name: 'Books', target: 500, saved: 0, tint: 'lilac', createdAt: '2026-11-16T09:00:00.000Z' }],
  }
}
export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
