import { assertBudget, parseBudget } from '../budget/budget-data.ts'
import type { BudgetData } from '../budget/budget-calculations.ts'

export type DeviceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export const browserStorage: DeviceStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
}
export const LEGACY_KEY = 'budgetit.v2'
export const budgetKey = (uid: string | null) => uid ? `budgetit.v3.user.${encodeURIComponent(uid)}` : 'budgetit.v3.guest'
export interface BudgetCache {
  version: 3
  ownerUid: string | null
  data: BudgetData
  pending: boolean
  baseJson: string | null
}

export function readCache(storage: DeviceStorage, uid: string | null): BudgetCache | null {
  const raw = storage.getItem(budgetKey(uid))
  if (raw === null) return null
  const cache: unknown = JSON.parse(raw)
  if (!cache || typeof cache !== 'object') throw new Error('The device budget cache is invalid.')
  const c = cache as BudgetCache
  if (c.version !== 3 || c.ownerUid !== uid || typeof c.pending !== 'boolean' || (c.baseJson !== null && typeof c.baseJson !== 'string')) throw new Error('The device budget has an invalid account owner or format.')
  assertBudget(c.data)
  if (c.baseJson !== null) parseBudget(c.baseJson)
  return c
}

export function writeCache(storage: DeviceStorage, cache: BudgetCache) {
  storage.setItem(budgetKey(cache.ownerUid), JSON.stringify(cache))
}

/** Copy first, verify the backup, then allow a fresh cache. Never touches the v2 key. */
export function preserveAndResetCache(storage: DeviceStorage, uid: string | null) {
  const key = budgetKey(uid)
  const raw = storage.getItem(key)
  if (raw === null) return
  const archive = `${key}.recovery.${Date.now()}.${crypto.randomUUID()}`
  storage.setItem(archive, raw)
  if (storage.getItem(archive) !== raw) throw new Error('Could not preserve a recovery copy. The original was kept.')
  storage.removeItem(key)
}

export interface DeviceSource { kind: 'guest' | 'legacy'; data: BudgetData }
export function readDeviceSource(storage: DeviceStorage, kind: DeviceSource['kind']): DeviceSource | null {
  if (kind === 'legacy') {
    const raw = storage.getItem(LEGACY_KEY)
    return raw === null ? null : { kind, data: parseBudget(raw) }
  }
  const cache = readCache(storage, null)
  return cache ? { kind, data: cache.data } : null
}
