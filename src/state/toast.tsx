import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { ToastStore } from "../lib/toast-store"

function useToastStore() {
  const [store] = useState(() => new ToastStore())
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => () => store.stop(), [store])
  return useMemo(
    () => ({
      ...snapshot,
      show: store.show,
      dismiss: store.dismiss,
      undo: store.undo,
      setPaused: store.setPaused,
      attempt: store.attempt,
    }),
    [snapshot, store],
  )
}

const ToastCtx = createContext<ReturnType<typeof useToastStore> | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const store = useToastStore()
  return <ToastCtx.Provider value={store}>{children}</ToastCtx.Provider>
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error("useToast must be used inside ToastProvider")
  return ctx
}
