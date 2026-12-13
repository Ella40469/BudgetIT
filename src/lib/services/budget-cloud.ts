import { doc, onSnapshot, runTransaction, setDoc, type Firestore } from 'firebase/firestore'
import { assertBudget, mergeBudgets, parseBudget } from '../budget/budget-data.ts'
import type { BudgetCloud } from '../budget/budget-session.ts'

export function createBudgetCloud(db: Firestore, currentUid: () => string | null): BudgetCloud {
  const requireOwner = (uid: string) => {
    if (currentUid() !== uid) throw new Error('The signed-in account changed. Please try again in the current account.')
  }
  return {
    subscribe(uid, next, error) {
      requireOwner(uid)
      return onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, (snapshot) => {
        next({ json: snapshot.exists() ? snapshot.data().json : null, fromCache: snapshot.metadata.fromCache, pending: snapshot.metadata.hasPendingWrites })
      }, error)
    },
    async write(uid, json) {
      requireOwner(uid)
      parseBudget(json)
      await setDoc(doc(db, 'users', uid), { json, updatedAt: Date.now() })
    },
    async import(uid, source, active, initialAccount) {
      requireOwner(uid)
      assertBudget(source)
      assertBudget(initialAccount)
      return runTransaction(db, async (transaction) => {
        requireOwner(uid)
        if (!active()) throw new Error('The account session changed before import completed.')
        const reference = doc(db, 'users', uid)
        const snapshot = await transaction.get(reference)
        const account = snapshot.exists() ? parseBudget(snapshot.data().json) : initialAccount
        const merged = mergeBudgets(account, source)
        requireOwner(uid)
        if (!active()) throw new Error('The account session changed before import completed.')
        transaction.set(reference, { json: JSON.stringify(merged), updatedAt: Date.now() })
        return merged
      })
    },
  }
}
