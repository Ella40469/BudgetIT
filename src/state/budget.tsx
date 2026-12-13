import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { auth, db } from "../lib/services/firebase"
import { deriveBudget } from "../lib/budget/budget-calculations"
import { BudgetSession } from "../lib/budget/budget-session"
import { createBudgetCloud } from "../lib/services/budget-cloud"
import { browserStorage } from "../lib/services/device-storage"
import { assessAffordability } from "../lib/analytics/affordability"
import type { BudgetSnapshot } from "../lib/budget/budget-history"
import { createBudgetActions } from "../lib/budget/budget-actions"
import useToday from "../hooks/useToday"
import { useAccount, firstName } from "./account"
export type Snapshot = BudgetSnapshot

function useBudgetStore() {
  const { user } = useAccount()
  const [session] = useState(
    () =>
      new BudgetSession({
        uid: user?.uid ?? null,
        name: user ? firstName(user.name) : "Student",
        currentUid: () => auth.currentUser?.uid ?? null,
        storage: browserStorage,
        cloud: createBudgetCloud(db, () => auth.currentUser?.uid ?? null),
      }),
  )
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const data = snapshot.data
  const today = useToday()
  useEffect(() => {
    session.start()
    const flush = () => {
      if (document.visibilityState === "hidden") void session.flush()
    }
    document.addEventListener("visibilitychange", flush)
    return () => {
      document.removeEventListener("visibilitychange", flush)
      session.stop()
    }
  }, [session])
  const derived = useMemo(() => deriveBudget(data, today), [data, today])

  const afford = useCallback(
    (price: number) => assessAffordability(price, derived, data.expenses),
    [derived, data.expenses],
  )

  const actions = useMemo(() => createBudgetActions(session), [session])

  return useMemo(
    () => ({
      ...data,
      ...derived,
      afford,
      ...actions,
      synced: !!user && snapshot.status === "saved",
      syncStatus: snapshot.status,
      ready: snapshot.ready,
      blocked: snapshot.blocked,
      importing: snapshot.importing,
      syncError: snapshot.error,
      storageError: snapshot.storageError,
      canImport:
        !!user &&
        snapshot.status === "saved" &&
        !snapshot.importing &&
        !snapshot.blocked,
      retrySync: session.retry,
      importBudget: session.importBudget,
    }),
    [data, derived, afford, actions, user, snapshot, session],
  )
}

export type Budget = ReturnType<typeof useBudgetStore>
const BudgetCtx = createContext<Budget | null>(null)

export function BudgetProvider({ children }: { children: ReactNode }) {
  const store = useBudgetStore()
  return <BudgetCtx.Provider value={store}>{children}</BudgetCtx.Provider>
}

export function useBudget() {
  const ctx = useContext(BudgetCtx)
  if (!ctx) throw new Error("useBudget must be used inside BudgetProvider")
  return ctx
}
