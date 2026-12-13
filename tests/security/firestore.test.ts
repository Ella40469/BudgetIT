import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test, { after, before, beforeEach } from 'node:test'
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
import { exampleBudget } from '../helpers.ts'

if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') throw new Error('Security tests require the explicit local demo-budgetit emulators.')
let env: RulesTestEnvironment
const payload = () => ({ json: JSON.stringify(exampleBudget()), updatedAt: Date.now() })
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-budgetit', firestore: { host: '127.0.0.1', port: 8080, rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8') } })
})
beforeEach(async () => { await env.clearFirestore() })
after(async () => { await env?.cleanup() })

test('owner can create, get, update, and delete their budget', async () => {
  const reference = doc(env.authenticatedContext('alice').firestore(), 'users', 'alice')
  await assertSucceeds(setDoc(reference, payload()))
  assert.equal((await assertSucceeds(getDoc(reference))).exists(), true)
  await assertSucceeds(updateDoc(reference, { updatedAt: Date.now() }))
  await assertSucceeds(deleteDoc(reference))
})
test('unauthenticated clients cannot read, create, update, or delete a user budget', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'users', 'alice'), payload()) })
  const reference = doc(env.unauthenticatedContext().firestore(), 'users', 'alice')
  await assertFails(getDoc(reference)); await assertFails(setDoc(reference, payload()))
  await assertFails(updateDoc(reference, { updatedAt: Date.now() })); await assertFails(deleteDoc(reference))
})
test('Bob cannot read, create, update, or delete Alice’s budget', async () => {
  const db = env.authenticatedContext('bob').firestore()
  await assertFails(setDoc(doc(db, 'users', 'alice'), payload()))
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'users', 'alice'), payload()) })
  await assertFails(getDoc(doc(db, 'users', 'alice')))
  await assertFails(updateDoc(doc(db, 'users', 'alice'), { updatedAt: Date.now() }))
  await assertFails(deleteDoc(doc(db, 'users', 'alice')))
})
test('a client-supplied admin claim grants no cross-user access', async () => {
  const db = env.authenticatedContext('bob', { admin: true }).firestore()
  await assertFails(getDoc(doc(db, 'users', 'alice')))
  await assertFails(setDoc(doc(db, 'users', 'alice'), payload()))
})
test('collection listing, subcollections, and unrelated paths are denied', async () => {
  const db = env.authenticatedContext('alice').firestore()
  await assertFails(getDocs(collection(db, 'users')))
  await assertFails(setDoc(doc(db, 'users', 'alice', 'private', 'record'), payload()))
  await assertFails(getDoc(doc(db, 'other', 'alice')))
  await assertFails(setDoc(doc(db, 'other', 'alice'), payload()))
})
for (const [name, value] of [
  ['missing json', { updatedAt: 1 }], ['missing updatedAt', { json: '{}' }], ['extra fields', { ...payload(), isAdmin: true }],
  ['non-string json', { json: {}, updatedAt: 1 }], ['empty json', { json: '', updatedAt: 1 }],
  ['non-integer timestamp', { json: '{}', updatedAt: 1.5 }], ['negative timestamp', { json: '{}', updatedAt: -1 }],
] as Array<[string, Record<string, unknown>]>) {
  test(`invalid envelope is denied: ${name}`, async () => {
    const reference = doc(env.authenticatedContext('alice').firestore(), 'users', 'alice')
    await assertFails(setDoc(reference, value))
    await assertSucceeds(setDoc(reference, payload()))
    await assertFails(setDoc(reference, value))
  })
}
