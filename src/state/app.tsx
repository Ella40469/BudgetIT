import { createContext, useContext } from "react"

export type Tab = "home" | "week" | "goals" | "analytics" | "history" | "profile"

export type SheetState = {
  type: "expense"
  preset?: { description: string ; amount: number }
} | { type: "allowance" } | { type: "afford" } | { type: "goal" } | {
  type: "deposit"
  goalId?: string
  amount?: number
} | { type: "shortcuts" } | { type: "settings" } | { type: "login" } | null

export interface AppApi {
  tab: Tab
  go: (t: Tab) => void
  open: (s: SheetState) => void
  searchHistory: () => void
  historySearchRequested: boolean
  completeHistorySearch: () => void
}

export const AppCtx = createContext<AppApi | null>(null)

export function useApp() {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error("useApp must be used inside AppCtx")
  return ctx
}
