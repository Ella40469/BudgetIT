import { assertBudget, emptyBudget, parseBudget } from './budget-data.ts'
import { readCache, writeCache, type DeviceStorage } from '../services/device-storage.ts'
import type { BudgetData } from './budget-calculations.ts'

export type SyncStatus = 'loading' | 'local' | 'saving' | 'saved' | 'error'
export interface CloudSnapshot { json: string | null; fromCache: boolean; pending: boolean }
export interface BudgetCloud {
  subscribe: (uid: string, next: (snapshot: CloudSnapshot) => void, error: (error: unknown) => void) => () => void
  write: (uid: string, json: string) => Promise<void>
  import: (uid: string, source: BudgetData, active: () => boolean, initialAccount: BudgetData) => Promise<BudgetData>
}
export interface SessionState {
  data: BudgetData
  status: SyncStatus
  ready: boolean
  importing: boolean
  blocked: boolean
  error: string | null
  storageError: string | null
}
interface Options {
  uid: string | null
  name: string
  currentUid: () => string | null
  storage: DeviceStorage
  cloud: BudgetCloud
  delay?: number
}
const message = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.'

/** Each instance owns one identity for its entire lifetime. It never retargets a write. */
export class BudgetSession {
  private options: Options
  private state: SessionState
  private listeners = new Set<() => void>()
  private epoch = 0
  private running = false
  private hydrated = false
  private dirty = false
  private writing = false
  private version = 0
  private baseJson: string | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private unsubscribeCloud: (() => void) | undefined

  constructor(options: Options) {
    this.options = options
    this.state = { data: emptyBudget(options.name), status: options.uid ? 'loading' : 'local', ready: !options.uid, importing: false, blocked: false, error: null, storageError: null }
    try {
      const cache = readCache(options.storage, options.uid)
      if (cache) {
        this.state.data = cache.data
        this.dirty = !!options.uid && cache.pending
        this.baseJson = cache.baseJson
      }
    } catch (error) {
      this.state = { ...this.state, ready: false, blocked: true, status: 'error', error: `${message(error)} The original device copy was preserved.` }
    }
  }

  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private update(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }
  private active = (epoch = this.epoch) => this.running && epoch === this.epoch && this.options.currentUid() === this.options.uid
  private persist() {
    try {
      writeCache(this.options.storage, { version: 3, ownerUid: this.options.uid, data: this.state.data, pending: this.dirty, baseJson: this.baseJson })
      if (this.state.storageError) this.update({ storageError: null })
      return true
    } catch {
      this.update({ storageError: 'The device copy could not be saved. Keep this page open and download a recovery copy.' })
      return false
    }
  }

  start() {
    if (this.running) return
    this.running = true
    this.epoch++
    if (this.state.blocked || !this.active()) return
    if (!this.options.uid) { this.hydrated = true; return }
    this.listen()
  }
  stop() {
    this.running = false
    this.epoch++
    clearTimeout(this.timer)
    this.timer = undefined
    this.unsubscribeCloud?.()
    this.unsubscribeCloud = undefined
    this.writing = false
  }
  private listen() {
    const uid = this.options.uid
    if (!uid) return
    const epoch = ++this.epoch
    this.unsubscribeCloud?.()
    this.unsubscribeCloud = this.options.cloud.subscribe(uid, (snapshot) => {
      if (!this.active(epoch) || snapshot.pending || snapshot.fromCache || this.writing || this.state.importing) return
      try {
        const cloudData = snapshot.json === null ? emptyBudget(this.options.name) : parseBudget(snapshot.json)
        if (this.dirty) {
          const localJson = JSON.stringify(this.state.data)
          if (snapshot.json === localJson) {
            this.dirty = false
          } else if (snapshot.json !== this.baseJson) {
            this.update({ ready: true, status: 'error', blocked: true, error: 'The cloud budget changed while this device had unsent edits. Both copies were kept. Download this device copy before choosing a fresh cloud load.' })
            return
          }
        } else {
          this.update({ data: cloudData })
        }
        this.baseJson = snapshot.json
        this.hydrated = true
        this.update({ ready: true, status: this.dirty ? 'saving' : 'saved', error: null })
        this.persist()
        if (this.dirty) this.schedule()
      } catch (error) {
        this.update({ status: 'error', blocked: true, error: `${message(error)} The cloud record was left unchanged.` })
      }
    }, (error) => {
      if (this.active(epoch)) this.update({ status: 'error', error: `Cloud access failed. ${message(error)} Your device copy was kept.` })
    })
  }

  commit = (data: BudgetData): boolean => {
    if (!this.active() || !this.hydrated || this.state.blocked || this.state.importing) return false
    assertBudget(data)
    this.version++
    this.dirty = !!this.options.uid
    this.update({ data, status: this.options.uid ? 'saving' : 'local', error: null })
    const persisted = this.persist()
    if (!this.options.uid && !persisted) this.update({ status: 'error' })
    if (this.options.uid) this.schedule()
    return true
  }
  private schedule() {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { void this.flush() }, this.options.delay ?? 300)
  }
  flush = async () => {
    clearTimeout(this.timer)
    this.timer = undefined
    const uid = this.options.uid
    if (!uid || !this.active() || !this.dirty || this.writing || this.state.importing || this.state.blocked) return
    const epoch = this.epoch
    const version = this.version
    const json = JSON.stringify(this.state.data)
    this.writing = true
    try {
      await this.options.cloud.write(uid, json)
      if (!this.active(epoch)) return
      this.baseJson = json
      this.dirty = version !== this.version
      this.writing = false
      this.update({ status: this.dirty ? 'saving' : 'saved', error: null })
      this.persist()
      if (this.dirty) this.schedule()
    } catch (error) {
      if (!this.active(epoch)) return
      this.writing = false
      this.update({ status: 'error', error: `Your account save failed. ${message(error)} ${this.state.storageError ? 'Keep this page open and download your changes.' : 'Your changes remain saved on this device.'}` })
    }
  }
  retry = () => {
    if (!this.active() || this.writing || this.state.importing || this.state.blocked) return
    if (this.options.uid) { this.update({ status: 'loading', error: null }); this.listen() }
    else if (this.persist()) this.update({ status: 'local', error: null })
  }
  canImport = () => !!this.options.uid && this.active() && this.hydrated && !this.dirty && !this.writing && !this.state.importing && !this.state.blocked && this.state.status === 'saved'
  importBudget = async (source: BudgetData) => {
    if (!this.canImport()) throw new Error('Wait until this account has finished loading and saving before importing.')
    assertBudget(source)
    const epoch = this.epoch
    const active = () => this.active(epoch)
    this.update({ importing: true, error: null })
    try {
      const data = await this.options.cloud.import(this.options.uid!, source, active, this.state.data)
      if (!active()) return false
      assertBudget(data)
      this.baseJson = JSON.stringify(data)
      this.dirty = false
      this.update({ data, importing: false, status: 'saved' })
      this.persist()
      return true
    } catch (error) {
      if (!active()) return false
      this.update({ importing: false, status: 'error', error: `${message(error)} The device source was kept.` })
      throw error
    }
  }
}
