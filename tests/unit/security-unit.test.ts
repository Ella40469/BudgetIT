import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { assertBudget, emptyBudget, mergeBudgets, parseBudget, validDate } from '../../src/lib/budget/budget-data.ts'
import { AuthSession, authError, type AccountUser, type AuthAdapter } from '../../src/lib/services/auth-session.ts'
import { BudgetSession, type BudgetCloud, type CloudSnapshot } from '../../src/lib/budget/budget-session.ts'
import { budgetKey, LEGACY_KEY, readCache, readDeviceSource, writeCache, preserveAndResetCache } from '../../src/lib/services/device-storage.ts'
import { firebaseSettings } from '../../src/lib/services/firebase-config.ts'
import type { BudgetData } from '../../src/lib/budget/budget-calculations.ts'
import { MemoryStorage, exampleBudget, deferred } from '../helpers.ts'

class FakeCloud implements BudgetCloud {
  observers: Array<{ uid: string; next: (snapshot: CloudSnapshot) => void; error: (error: unknown) => void; removed: boolean }> = []
  writes: Array<{ uid: string; json: string }> = []
  failWrite = false
  holdWrite: ReturnType<typeof deferred<void>> | null = null
  holdImport: ReturnType<typeof deferred<BudgetData>> | null = null
  failImport = false
  current = emptyBudget()
  subscribe: BudgetCloud['subscribe'] = (uid, next, error) => {
    const observer = { uid, next, error, removed: false }
    this.observers.push(observer)
    return () => { observer.removed = true }
  }
  write: BudgetCloud['write'] = async (uid, json) => {
    this.writes.push({ uid, json })
    if (this.failWrite) throw new Error('Write denied')
    if (this.holdWrite) await this.holdWrite.promise
  }
  import: BudgetCloud['import'] = async (_uid, source, active) => {
    if (this.failImport) throw new Error('Transaction failed')
    const result = this.holdImport ? await this.holdImport.promise : mergeBudgets(this.current, source)
    if (!active()) throw new Error('Session changed')
    this.current = result
    return result
  }
  emit(data: BudgetData | null, index = this.observers.length - 1, flags: Partial<CloudSnapshot> = {}) {
    this.current = data ?? emptyBudget()
    this.observers[index].next({ json: data === null ? null : JSON.stringify(data), fromCache: false, pending: false, ...flags })
  }
}
function setup(uid: string | null = 'alice', storage = new MemoryStorage(), cloud = new FakeCloud()) {
  const identity = { uid }
  const session = new BudgetSession({ uid, name: uid ?? 'Guest', currentUid: () => identity.uid, storage, cloud, delay: 10000 })
  session.start()
  return { session, identity, storage, cloud }
}

test('new guests start empty and never read or modify legacy data automatically', () => {
  const storage = new MemoryStorage(); const raw = JSON.stringify(exampleBudget('Legacy'))
  storage.setItem(LEGACY_KEY, raw)
  const { session } = setup(null, storage)
  assert.deepEqual(session.getSnapshot().data.expenses, [])
  assert.equal(storage.getItem(LEGACY_KEY), raw)
  session.stop()
})
test('legacy recovery requires a separate read and preserves the exact source', () => {
  const storage = new MemoryStorage(); const raw = JSON.stringify(exampleBudget('Legacy'))
  storage.setItem(LEGACY_KEY, raw)
  const source = readDeviceSource(storage, 'legacy')!
  const { session } = setup(null, storage)
  session.commit(mergeBudgets(session.getSnapshot().data, source.data))
  assert.equal(session.getSnapshot().data.expenses.length, 1)
  assert.equal(storage.getItem(LEGACY_KEY), raw)
  session.stop()
})
test('reading a preview then cancelling performs no storage or cloud writes', () => {
  const storage = new MemoryStorage()
  writeCache(storage, { version: 3, ownerUid: null, data: exampleBudget(), pending: false, baseJson: null })
  const before = [...storage.values]
  readDeviceSource(storage, 'guest')
  assert.deepEqual([...storage.values], before)
})
test('guest, Alice, and Bob caches remain separate, including reload', () => {
  const storage = new MemoryStorage()
  for (const owner of [null, 'alice', 'bob']) writeCache(storage, { version: 3, ownerUid: owner, data: exampleBudget(owner ?? 'Guest'), pending: false, baseJson: null })
  assert.equal(readCache(storage, null)?.data.profile.name, 'Guest')
  assert.equal(readCache(storage, 'alice')?.data.profile.name, 'alice')
  assert.equal(readCache(storage, 'bob')?.data.profile.name, 'bob')
  const { session, cloud } = setup('bob', storage)
  assert.equal(session.getSnapshot().ready, false)
  cloud.emit(exampleBudget('Bob cloud'))
  assert.equal(session.getSnapshot().data.profile.name, 'Bob cloud')
  assert.equal(readCache(storage, 'alice')?.data.profile.name, 'alice')
  session.stop()
})
test('a cache with the wrong owner blocks access and remains untouched', () => {
  const storage = new MemoryStorage()
  const raw = JSON.stringify({ version: 3, ownerUid: 'alice', data: exampleBudget(), pending: false, baseJson: null })
  storage.setItem(budgetKey('bob'), raw)
  const { session, cloud } = setup('bob', storage)
  assert.equal(session.getSnapshot().blocked, true)
  assert.equal(cloud.observers.length, 0)
  assert.equal(storage.getItem(budgetKey('bob')), raw)
  session.stop()
})
test('malformed cache and legacy JSON remain recoverable without silent replacement', () => {
  const storage = new MemoryStorage()
  storage.setItem(budgetKey(null), '{broken'); storage.setItem(LEGACY_KEY, '{old-broken')
  const { session } = setup(null, storage)
  assert.equal(session.getSnapshot().ready, false)
  assert.equal(session.commit(exampleBudget()), false)
  assert.throws(() => readDeviceSource(storage, 'legacy'))
  assert.equal(storage.getItem(budgetKey(null)), '{broken')
  assert.equal(storage.getItem(LEGACY_KEY), '{old-broken')
  session.stop()
})
test('fresh reload archives and verifies the device copy before removing the cache', () => {
  const storage = new MemoryStorage(); storage.setItem(budgetKey(null), '{broken'); storage.setItem(LEGACY_KEY, 'legacy')
  preserveAndResetCache(storage, null)
  assert.equal(storage.getItem(budgetKey(null)), null)
  assert.equal([...storage.values.values()].includes('{broken'), true)
  assert.equal(storage.getItem(LEGACY_KEY), 'legacy')
})
test('failed archive leaves the original cache in place', () => {
  const storage = new MemoryStorage(); storage.setItem(budgetKey(null), '{broken'); storage.failWrites = true
  assert.throws(() => preserveAndResetCache(storage, null))
  assert.equal(storage.getItem(budgetKey(null)), '{broken')
})

for (const [name, mutate] of [
  ['missing profile', (d: Record<string, unknown>) => { delete d.profile }],
  ['invalid calendar date', (d: BudgetData) => { d.expenses[0].date = '2026-02-30' }],
  ['unknown category', (d: BudgetData) => { Object.assign(d.expenses[0], { category: 'Unknown' }) }],
  ['nonfinite amount', (d: BudgetData) => { d.expenses[0].amount = Number.NaN }],
  ['negative savings', (d: BudgetData) => { d.goals[0].saved = -1 }],
  ['duplicate ID', (d: BudgetData) => { d.expenses.push({ ...d.expenses[0] }) }],
  ['invalid boolean', (d: BudgetData) => { Object.assign(d.expenses[0], { isNeeds: 'yes' }) }],
  ['missing goal reference', (d: BudgetData) => { d.expenses[0].goalId = 'missing' }],
  ['invalid timestamp', (d: BudgetData) => { d.allowances[0].createdAt = 'bad' }],
  ['timestamp calendar rollover', (d: BudgetData) => { d.allowances[0].createdAt = '2026-02-30T08:00:00.000Z' }],
  ['IDs shared across collections', (d: BudgetData) => { d.allowances[0].id = d.expenses[0].id }],
] as Array<[string, (data: BudgetData & Record<string, unknown>) => void]>) {
  test(`validation rejects ${name}`, () => { const data = exampleBudget() as BudgetData & Record<string, unknown>; mutate(data); assert.throws(() => assertBudget(data)) })
}
test('validation permits empty budgets, decimal amounts, and retained goal savings after history clearing', () => {
  assertBudget(emptyBudget())
  const data = exampleBudget(); data.goals[0].saved = 200; data.expenses = []; data.allowances = []
  assertBudget(data)
  assert.equal(validDate('2024-02-29'), true)
  assert.equal(validDate('2026-02-29'), false)
  assert.throws(() => parseBudget('null'))
})
test('imports preserve account settings, skip identical IDs, and are repeatable', () => {
  const account = exampleBudget('Account'); const source = exampleBudget('Guest')
  source.allowances.push({ ...source.allowances[0], id: 'extra', amount: 250 })
  const before = structuredClone({ account, source })
  const result = mergeBudgets(account, source)
  assert.equal(result.profile.name, 'Account')
  assert.equal(result.allowances.length, 2)
  assert.deepEqual(mergeBudgets(result, source), result)
  assert.deepEqual({ account, source }, before)
})
test('imports compare values independently of object property order', () => {
  const account = exampleBudget(); const source = exampleBudget()
  source.expenses[0] = Object.fromEntries(Object.entries(source.expenses[0]).reverse()) as unknown as typeof source.expenses[0]
  assert.doesNotThrow(() => mergeBudgets(account, source))
})
test('different matching IDs abort the entire import without partial additions', () => {
  const account = exampleBudget('Account'); const source = exampleBudget('Guest')
  source.allowances.unshift({ ...source.allowances[0], id: 'new' }); source.expenses[0].amount = 99
  const before = structuredClone({ account, source })
  assert.throws(() => mergeBudgets(account, source), /Nothing was imported/)
  assert.deepEqual({ account, source }, before)
})
test('A → sign-out → B rejects stale undo, queued timers, and delayed snapshot callbacks', async () => {
  const h = setup(); h.cloud.emit(exampleBudget('Alice'))
  const staleUndo = () => h.session.commit(emptyBudget('Old undo'))
  const oldObserver = h.cloud.observers[0]
  h.session.commit(exampleBudget('Unsent Alice'))
  h.identity.uid = null; h.session.stop()
  assert.equal(staleUndo(), false)
  await h.session.flush()
  oldObserver.next({ json: JSON.stringify(exampleBudget('Stale callback')), fromCache: false, pending: false })
  const b = setup('bob', h.storage, h.cloud); b.cloud.emit(exampleBudget('Bob'))
  assert.equal(b.session.getSnapshot().data.profile.name, 'Bob')
  assert.equal(h.session.getSnapshot().data.profile.name, 'Unsent Alice')
  assert.equal(h.cloud.writes.length, 0)
  assert.equal(readCache(h.storage, 'alice')?.pending, true)
  b.session.stop()
})
test('StrictMode-style stop/start and subscription retries ignore the old callback epoch', () => {
  const h = setup(); const old = h.cloud.observers[0]
  h.session.stop(); h.session.start()
  h.cloud.emit(exampleBudget('Current'))
  old.next({ json: JSON.stringify(exampleBudget('Obsolete')), fromCache: false, pending: false })
  assert.equal(h.session.getSnapshot().data.profile.name, 'Current')
  h.session.retry(); const previous = h.cloud.observers[1]
  h.cloud.emit(exampleBudget('Retried'))
  previous.next({ json: JSON.stringify(exampleBudget('Old retry')), fromCache: false, pending: false })
  assert.equal(h.session.getSnapshot().data.profile.name, 'Retried')
  h.session.stop()
})
test('an in-flight save completing after account change cannot update another session', async () => {
  const h = setup(); h.cloud.emit(exampleBudget('Alice')); h.cloud.holdWrite = deferred<void>()
  h.session.commit(exampleBudget('Alice edit')); const saving = h.session.flush()
  h.identity.uid = 'bob'; h.session.stop()
  const b = setup('bob', h.storage, h.cloud); b.cloud.emit(exampleBudget('Bob'))
  h.cloud.holdWrite.resolve(); await saving
  assert.equal(h.cloud.writes[0].uid, 'alice')
  assert.equal(b.session.getSnapshot().data.profile.name, 'Bob')
  assert.equal(readCache(h.storage, 'alice')?.pending, true)
  b.session.stop()
})
test('saving state remains pending until acknowledgment; edits during a write are serialized', async () => {
  const h = setup(); h.cloud.emit(exampleBudget()); h.cloud.holdWrite = deferred<void>()
  h.session.commit(exampleBudget('First')); const saving = h.session.flush()
  assert.equal(h.session.getSnapshot().status, 'saving')
  h.session.commit(exampleBudget('Second')); await h.session.flush()
  assert.equal(h.cloud.writes.length, 1)
  h.cloud.holdWrite.resolve(); await saving; h.cloud.holdWrite = null
  assert.equal(h.session.getSnapshot().status, 'saving')
  await h.session.flush()
  assert.equal(h.cloud.writes.length, 2)
  assert.equal(h.session.getSnapshot().status, 'saved')
  assert.equal(readCache(h.storage, 'alice')?.pending, false)
  h.session.stop()
})
test('failed saves retain pending data and can be retried', async () => {
  const h = setup(); const original = exampleBudget('Original'); h.cloud.emit(original); h.cloud.failWrite = true
  h.session.commit(exampleBudget('Edited')); await h.session.flush()
  assert.equal(h.session.getSnapshot().status, 'error')
  assert.equal(readCache(h.storage, 'alice')?.pending, true)
  h.cloud.failWrite = false; h.session.retry(); h.cloud.emit(original); await h.session.flush()
  assert.equal(h.session.getSnapshot().status, 'saved')
  assert.equal(h.session.getSnapshot().data.profile.name, 'Edited')
  h.session.stop()
})
test('unsent edits survive reload; remote changes block silent overwrite', () => {
  const storage = new MemoryStorage(); const original = exampleBudget('Original')
  writeCache(storage, { version: 3, ownerUid: 'alice', data: exampleBudget('Unsent'), pending: true, baseJson: JSON.stringify(original) })
  const h = setup('alice', storage); h.cloud.emit(exampleBudget('Other device'))
  assert.equal(h.session.getSnapshot().blocked, true)
  assert.equal(h.session.getSnapshot().status, 'error')
  assert.equal(readCache(storage, 'alice')?.data.profile.name, 'Unsent')
  assert.equal(h.cloud.writes.length, 0)
  h.session.stop()
})
test('unconfirmed and cache-only snapshots never announce a cloud save', () => {
  const h = setup(); h.cloud.emit(exampleBudget(), 0, { fromCache: true })
  assert.equal(h.session.getSnapshot().status, 'loading')
  h.cloud.emit(exampleBudget(), 0, { pending: true })
  assert.equal(h.session.getSnapshot().ready, false)
  h.cloud.observers[0].error(new Error('Denied'))
  assert.equal(h.session.getSnapshot().status, 'error')
  h.session.stop()
})
test('invalid cloud records remain unmodified and block editing', () => {
  const h = setup(); h.cloud.observers[0].next({ json: '{broken', fromCache: false, pending: false })
  assert.equal(h.session.getSnapshot().blocked, true)
  assert.equal(h.session.commit(exampleBudget()), false)
  assert.equal(h.cloud.writes.length, 0)
  h.session.stop()
})
test('guest storage failure is visible and the latest in-memory data survives', () => {
  const h = setup(null); h.storage.failWrites = true
  h.session.commit(exampleBudget('Latest'))
  assert.equal(h.session.getSnapshot().status, 'error')
  assert.equal(h.session.getSnapshot().data.profile.name, 'Latest')
  h.storage.failWrites = false; h.session.retry()
  assert.equal(h.session.getSnapshot().status, 'local')
  h.session.stop()
})
test('imports wait for a loaded account with no pending saves', async () => {
  const h = setup()
  await assert.rejects(h.session.importBudget(exampleBudget()), /Wait until/)
  h.cloud.emit(emptyBudget()); h.session.commit(emptyBudget('Pending'))
  await assert.rejects(h.session.importBudget(exampleBudget()), /Wait until/)
  h.session.stop()
})
test('successful imports and failed transactions both preserve guest and legacy sources', async () => {
  const h = setup(); const source = exampleBudget('Guest'); const legacy = JSON.stringify(source)
  h.storage.setItem(LEGACY_KEY, legacy); writeCache(h.storage, { version: 3, ownerUid: null, data: source, pending: false, baseJson: null })
  const guest = h.storage.getItem(budgetKey(null)); h.cloud.emit(emptyBudget('Account'))
  assert.equal(await h.session.importBudget(source), true)
  assert.equal(h.session.getSnapshot().data.profile.name, 'Account')
  h.cloud.failImport = true
  await assert.rejects(h.session.importBudget(source), /Transaction failed/)
  assert.equal(h.session.getSnapshot().status, 'error')
  assert.equal(h.storage.getItem(LEGACY_KEY), legacy)
  assert.equal(h.storage.getItem(budgetKey(null)), guest)
  h.session.stop()
})
test('imports freeze edits and ignore results after account changes', async () => {
  const h = setup(); h.cloud.emit(emptyBudget()); h.cloud.holdImport = deferred<BudgetData>()
  const importing = h.session.importBudget(exampleBudget())
  assert.equal(h.session.getSnapshot().importing, true)
  assert.equal(h.session.commit(exampleBudget('Forbidden')), false)
  h.identity.uid = 'bob'; h.session.stop(); h.cloud.holdImport.resolve(exampleBudget('Old import'))
  assert.equal(await importing, false)
  assert.equal(readCache(h.storage, 'bob'), null)
})

function authHarness() {
  const observers: Array<(user: AccountUser | null) => void> = []
  const errors: Array<(error: unknown) => void> = []
  const redirect = deferred<unknown>()
  const adapter: AuthAdapter = { observe: (next, error) => { observers.push(next); errors.push(error); return () => undefined }, redirectResult: () => redirect.promise, signIn: async () => undefined, signOut: async () => undefined }
  const session = new AuthSession(adapter); session.start()
  return { observers, errors, redirect, adapter, session }
}
test('auth observer failures keep private data behind the restoration gate', async () => {
  const h = authHarness()
  h.observers[0]({ uid: 'alice', name: 'Alice', email: '' })
  h.errors[0](new Error('Session unavailable')); h.redirect.resolve(null); await setImmediate()
  assert.equal(h.session.getSnapshot().loading, true)
  assert.equal(h.session.getSnapshot().user, null)
  assert.match(h.session.getSnapshot().error!, /restored/)
  h.session.stop()
})
test('auth waits for both initial observation and redirect completion', async () => {
  const h = authHarness(); h.observers[0]({ uid: 'alice', name: 'Alice', email: 'alice@example.invalid' })
  assert.equal(h.session.getSnapshot().loading, true)
  h.redirect.resolve(null); await setImmediate()
  assert.equal(h.session.getSnapshot().loading, false)
  assert.equal(h.session.getSnapshot().user?.uid, 'alice')
  h.session.stop()
})
test('popup return values cannot fabricate an identity; account changes advance session generation', async () => {
  const h = authHarness(); h.redirect.resolve(null); h.observers[0](null); await setImmediate()
  await h.session.signInWithGoogle()
  assert.equal(h.session.getSnapshot().user, null)
  h.observers[0]({ uid: 'alice', name: 'Alice', email: '' }); const first = h.session.getSnapshot().generation
  h.observers[0](null); h.observers[0]({ uid: 'bob', name: 'Bob', email: '' })
  assert.ok(h.session.getSnapshot().generation > first)
  h.session.stop()
})
test('auth ignores obsolete observers and reports redirect, popup, and sign-out failures', async () => {
  const h = authHarness(); h.session.stop(); h.session.start()
  h.observers[0]({ uid: 'old', name: 'Old', email: '' })
  assert.equal(h.session.getSnapshot().user, null)
  h.observers[1](null); h.redirect.reject({ code: 'auth/network-request-failed' }); await setImmediate()
  assert.match(h.session.getSnapshot().error!, /connection/)
  h.adapter.signIn = async () => { throw { code: 'auth/popup-blocked' } }; await h.session.signInWithGoogle()
  assert.match(h.session.getSnapshot().error!, /blocked/)
  h.adapter.signOut = async () => { throw new Error('Offline') }
  assert.equal(await h.session.signOut(), false)
  assert.match(h.session.getSnapshot().error!, /Sign-out/)
  assert.equal(authError({ code: 'auth/popup-closed-by-user' }), null)
  h.session.stop()
})
test('emulator configuration fails closed outside its explicit local demo mode', () => {
  const values = { VITE_USE_FIREBASE_EMULATORS: 'true', VITE_FIREBASE_PROJECT_ID: 'demo-budgetit', VITE_FIREBASE_API_KEY: 'demo-key', VITE_FIREBASE_AUTH_DOMAIN: 'localhost', VITE_FIREBASE_APP_ID: 'demo-app' }
  assert.equal(firebaseSettings('emulator', values, '127.0.0.1', '127.0.0.1:8444').emulator, true)
  assert.throws(() => firebaseSettings('production', values, '127.0.0.1', '127.0.0.1:8444'))
  assert.throws(() => firebaseSettings('emulator', values, 'example.com', 'example.com'))
  assert.throws(() => firebaseSettings('emulator', { ...values, VITE_FIREBASE_PROJECT_ID: 'live-project' }, 'localhost', 'localhost'))
  assert.throws(() => firebaseSettings('development', { ...values, VITE_USE_FIREBASE_EMULATORS: 'false' }, 'localhost', 'localhost'))
})
