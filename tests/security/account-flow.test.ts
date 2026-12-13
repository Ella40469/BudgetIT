import assert from 'node:assert/strict'
import test from 'node:test'
import { initializeApp, deleteApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, terminate } from 'firebase/firestore'
import { BudgetSession } from '../../src/lib/budget/budget-session.ts'
import { createBudgetCloud } from '../../src/lib/services/budget-cloud.ts'
import { AuthSession } from '../../src/lib/services/auth-session.ts'
import { budgetKey, LEGACY_KEY, readCache, writeCache } from '../../src/lib/services/device-storage.ts'
import { emptyBudget } from '../../src/lib/budget/budget-data.ts'
import { exampleBudget, MemoryStorage } from '../helpers.ts'

if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') throw new Error('Refusing to run account tests without local demo emulators.')
function waitFor<T>(read: () => T, subscribe: (listener: () => void) => () => void, predicate: (value: T) => boolean): Promise<T> {
  if (predicate(read())) return Promise.resolve(read())
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { unsub(); reject(new Error('Timed out waiting for emulator state: ' + JSON.stringify(read()))) }, 15000)
    const unsub = subscribe(() => { const value = read(); if (predicate(value)) { clearTimeout(timeout); unsub(); resolve(value) } })
  })
}
test('real Auth/Firestore emulators: account isolation, imports, failed transactions, switching, and reload', async (t) => {
  const app = initializeApp({ projectId: 'demo-budgetit', apiKey: 'demo-budgetit-key', appId: '1:1234567890:web:budgetit' }, `flow-${Date.now()}`)
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080)
  const cloud = createBudgetCloud(db, () => auth.currentUser?.uid ?? null)
  const storage = new MemoryStorage()
  const sessions: BudgetSession[] = []
  const start = (uid: string, name = 'Student') => {
    const session = new BudgetSession({ uid, name, currentUid: () => auth.currentUser?.uid ?? null, storage, cloud, delay: 10000 })
    sessions.push(session); session.start(); return session
  }
  const ready = (session: BudgetSession) => waitFor(session.getSnapshot, session.subscribe, (state) => state.status === 'saved')
  const suffix = Date.now()
  const aliceEmail = `alice-${suffix}@example.invalid`; const bobEmail = `bob-${suffix}@example.invalid`; const password = 'emulator-only-test-password'
  const account = new AuthSession({
    observe: (next, error) => onAuthStateChanged(auth, (user) => next(user ? { uid: user.uid, name: 'Student', email: user.email ?? '' } : null), error),
    redirectResult: async () => null, signIn: async () => undefined, signOut: () => signOut(auth),
  })
  account.start()
  t.after(async () => { for (const session of sessions) session.stop(); account.stop(); await terminate(db); await deleteApp(app) })
  const aUser = (await createUserWithEmailAndPassword(auth, aliceEmail, password)).user
  await waitFor(account.getSnapshot, account.subscribe, (state) => !state.loading && state.user?.uid === aUser.uid)
  const alice = start(aUser.uid, 'Alice settings'); await ready(alice)
  assert.equal(alice.getSnapshot().data.expenses.length, 0)
  const guest = exampleBudget('Guest')
  guest.habitPlans = [{
    id: 'coaching-history', category: 'Food', baselineStart: '2026-11-01', baselineEnd: '2026-11-07',
    startDate: '2026-11-09', endDate: '2026-11-15', baselineAmount: 320, baselineTotal: 400, baselineCount: 4,
    limit: 256, createdAt: '2026-11-08T10:00:00.000Z', completeness: 'complete', difficulty: 'manageable', suggestedReductionPercent: 20,
    action: { description: 'Milk tea', baselineCount: 4, baselineAmount: 320, skipCount: 1, estimatedReduction: 80 },
  }]
  writeCache(storage, { version: 3, ownerUid: null, data: guest, pending: false, baseJson: null })
  const sourceRaw = storage.getItem(budgetKey(null)); const legacyRaw = JSON.stringify(guest); storage.setItem(LEGACY_KEY, legacyRaw)
  assert.equal(await alice.importBudget(guest), true)
  assert.equal(alice.getSnapshot().data.profile.name, 'Alice settings')
  assert.equal(alice.getSnapshot().data.expenses.length, 1)
  assert.deepEqual(alice.getSnapshot().data.habitPlans, guest.habitPlans)
  await alice.importBudget(guest)
  assert.equal(alice.getSnapshot().data.expenses.length, 1)
  const cloudBefore = (await getDoc(doc(db, 'users', aUser.uid))).data()!.json
  const conflicting = structuredClone(guest); conflicting.expenses[0].amount = 999
  await assert.rejects(alice.importBudget(conflicting), /Nothing was imported/)
  assert.equal((await getDoc(doc(db, 'users', aUser.uid))).data()!.json, cloudBefore)
  assert.equal(storage.getItem(budgetKey(null)), sourceRaw)
  assert.equal(storage.getItem(LEGACY_KEY), legacyRaw)
  alice.retry(); await ready(alice)
  const edits = structuredClone(alice.getSnapshot().data); edits.profile.name = 'Alice saved'
  edits.habitPlans![0].difficulty = 'difficult'
  alice.commit(edits); assert.equal(alice.getSnapshot().status, 'saving'); await alice.flush()
  assert.equal(readCache(storage, aUser.uid)?.pending, false)
  const staleUndo = () => alice.commit(emptyBudget('Obsolete undo'))
  alice.stop(); await signOut(auth)
  await waitFor(account.getSnapshot, account.subscribe, (state) => state.user === null)
  const bUser = (await createUserWithEmailAndPassword(auth, bobEmail, password)).user
  const bob = start(bUser.uid); await ready(bob)
  assert.equal(bob.getSnapshot().data.expenses.length, 0)
  assert.equal(bob.getSnapshot().data.habitPlans?.length ?? 0, 0)
  assert.equal(staleUndo(), false)
  await assert.rejects(getDoc(doc(db, 'users', aUser.uid)), /permission/i)
  await assert.rejects(cloud.write(aUser.uid, JSON.stringify(guest)), /account changed/)
  assert.equal(readCache(storage, aUser.uid)?.data.profile.name, 'Alice saved')
  bob.stop(); await signOut(auth); await signInWithEmailAndPassword(auth, aliceEmail, password)
  const reloaded = start(aUser.uid); await ready(reloaded)
  assert.equal(reloaded.getSnapshot().data.profile.name, 'Alice saved')
  assert.equal(reloaded.getSnapshot().data.expenses.length, 1)
  assert.deepEqual(reloaded.getSnapshot().data.habitPlans, edits.habitPlans)
  assert.equal(storage.getItem(LEGACY_KEY), legacyRaw)
})
