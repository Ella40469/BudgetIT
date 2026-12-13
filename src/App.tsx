import { AnimatePresence, MotionConfig, motion } from "motion/react"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react"
import Dock from "./components/Dock"
import ToastViewport from "./components/ToastViewport"
import ShortcutList from "./components/ShortcutList"
import AsyncSheet from "./components/AsyncSheet"
import { anyModalOpen } from "./components/ui/modalStack"
import { GouacheDefs, Swatch } from "./components/ui/Paint"
import AccountProvider, { useAccount } from "./state/account"
import { AppCtx, type SheetState, type Tab } from "./state/app"
import { BudgetProvider, useBudget } from "./state/budget"
import { ToastProvider, useToast } from "./state/toast"
import AsyncView from "./components/AsyncView"
import HomeView from "./views/HomeView"
import BudgetNotice from "./components/BudgetNotice"
import Button from "./components/ui/Button"

const SHEET_LOADERS = {
  expense: () => import("./components/sheets/ExpenseSheet"),
  allowance: () => import("./components/sheets/AllowanceSheet"),
  afford: () => import("./components/sheets/AffordSheet"),
  goal: () => import("./components/sheets/GoalSheet"),
  deposit: () => import("./components/sheets/DepositSheet"),
  settings: () => import("./components/sheets/SettingsSheet"),
  shortcuts: () => import("./components/sheets/ShortcutsSheet"),
  login: () => import("./components/sheets/LoginSheet"),
}

const TAB_KEYS: Record<string, Tab> = {
  "1": "home",
  "2": "week",
  "3": "goals",
  "4": "analytics",
  "5": "history",
}
const VIEW_LOADERS: Record<Exclude<Tab, "home">, () => Promise<{
  default: ComponentType
}>> = {
  week: () => import("./views/WeekView"),
  goals: () => import("./views/GoalsView"),
  analytics: () => import("./views/AnalyticsView"),
  history: () => import("./views/HistoryView"),
  profile: () => import("./views/ProfileView"),
}

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return (
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.tagName === "SELECT" ||
      el.isContentEditable)
  )
}

function Shell() {
  const [tab, setTab] = useState<Tab>("home")
  const [sheet, setSheet] = useState<SheetState>(null)
  const [historySearchRequested, setHistorySearchRequested] = useState(false)
  const budget = useBudget()
  const mainRef = useRef<HTMLElement>(null)
  const { undo } = useToast()

  const go = useCallback((t: Tab) => {
    setHistorySearchRequested(false)
    setTab(t)
    mainRef.current?.scrollTo({ top: 0 })
  }, [])
  const open = useCallback((s: SheetState) => setSheet(s), [])
  const close = useCallback(() => setSheet(null), [])
  const searchHistory = useCallback(() => {
    go("history")
    setHistorySearchRequested(true)
  }, [go])
  const completeHistorySearch = useCallback(
    () => setHistorySearchRequested(false),
    [],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || budget.importing) return
      const typing = isTyping(e.target)
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        // Leave native text undo alone while typing
        if (typing || anyModalOpen()) return
        if (undo()) e.preventDefault()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing || anyModalOpen()) return
      const k = e.key.toLowerCase()
      const run = (fn: () => void) => {
        e.preventDefault()
        fn()
      }
      if (e.key === "?") run(() => open({ type: "shortcuts" }))
      else if (k === "e") run(() => open({ type: "expense" }))
      else if (k === "a") run(() => open({ type: "allowance" }))
      else if (k === "c") run(() => open({ type: "afford" }))
      else if (k === "g") run(() => open({ type: "goal" }))
      else if (TAB_KEYS[e.key]) run(() => go(TAB_KEYS[e.key]))
      else if (e.key === "/") run(searchHistory)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, open, undo, searchHistory, budget.importing])

  const api = useMemo(
    () => ({
      tab,
      go,
      open,
      searchHistory,
      historySearchRequested,
      completeHistorySearch,
    }),
    [
      tab,
      go,
      open,
      searchHistory,
      historySearchRequested,
      completeHistorySearch,
    ],
  )

  return (
    <AppCtx.Provider value={api}>
      <GouacheDefs />
      <div className="relative min-h-dvh w-full overflow-hidden bg-[#ebe4f4] sm:flex sm:items-center sm:justify-center sm:gap-16 sm:p-6">
        {/* Painted backdrop for larger screens */}
        <div
          aria-hidden
          className="grain pointer-events-none absolute inset-0 hidden sm:block"
        >
          <Swatch
            color="#d9cdf6"
            shape={0}
            className="-left-40 -top-32 h-[520px] w-[620px] opacity-70"
          />
          <Swatch
            color="#f4d9d6"
            shape={2}
            className="-bottom-48 right-[-120px] h-[560px] w-[640px] opacity-60"
          />
          <Swatch
            color="#cdbdff"
            shape={3}
            className="bottom-24 left-[12%] h-40 w-48 opacity-40"
          />
        </div>

        <aside className="relative hidden w-[300px] shrink-0 text-ink lg:block">
          <p className="text-[12px] font-extrabold uppercase tracking-[.18em] text-ink-soft">
            BudgetIT · Student allowance
          </p>
          <h1 className="mt-3 font-display text-[46px] font-semibold leading-[1.02]">
            A cozy corner for every peso.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Hand-painted and forgiving. Every change can be undone, and anything
            destructive asks first.
          </p>
          <div className="grain mt-8 rounded-[28px] bg-white/60 p-5 ring-1 ring-ink/5 backdrop-blur">
            <p className="mb-3 font-display text-[19px] font-semibold">
              Keyboard shortcuts
            </p>
            <ShortcutList dense />
          </div>
        </aside>

        <div className="relative mx-auto flex h-dvh w-full flex-col overflow-hidden bg-paper sm:mx-0 sm:aspect-[9/19.5] sm:h-[min(845px,calc(100dvh-48px))] sm:w-auto sm:shrink-0 sm:rounded-[48px] sm:shadow-[0_40px_80px_-30px_rgba(42,33,64,.55)] sm:ring-[10px] sm:ring-[#2c2440]">
          <div className="contents" inert={budget.importing}>
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-2.5 z-[70] hidden h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-[#1d1729] sm:block"
            />
            <BudgetNotice />
            <main
              ref={mainRef}
              className="scrollbar-none relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  className={tab === "home" ? "" : "pb-28"}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  {tab === "home" ? (
                    <HomeView />
                  ) : (
                    <AsyncView load={VIEW_LOADERS[tab]} />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
            <Dock />
            <ToastViewport />

            <AsyncSheet
              load={SHEET_LOADERS.expense}
              sheetProps={{
                open: sheet?.type === "expense",
                onClose: close,
                preset: sheet?.type === "expense" ? sheet.preset : undefined,
              }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.allowance}
              sheetProps={{ open: sheet?.type === "allowance", onClose: close }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.afford}
              sheetProps={{
                open: sheet?.type === "afford",
                onClose: close,
                onLog: (description: string, amount: number) =>
                  open({ type: "expense", preset: { description, amount } }),
              }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.goal}
              sheetProps={{ open: sheet?.type === "goal", onClose: close }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.deposit}
              sheetProps={{
                open: sheet?.type === "deposit",
                onClose: close,
                goalId: sheet?.type === "deposit" ? sheet.goalId : undefined,
                amount: sheet?.type === "deposit" ? sheet.amount : undefined,
              }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.settings}
              sheetProps={{ open: sheet?.type === "settings", onClose: close }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.shortcuts}
              sheetProps={{ open: sheet?.type === "shortcuts", onClose: close }}
            />
            <AsyncSheet
              load={SHEET_LOADERS.login}
              sheetProps={{ open: sheet?.type === "login", onClose: close }}
            />
          </div>
          {budget.importing && (
            <div
              role="status"
              className="absolute inset-0 z-[90] flex items-center justify-center bg-paper/95 p-6 text-center font-bold text-ink"
            >
              Importing your device records…
            </div>
          )}
        </div>
      </div>
    </AppCtx.Provider>
  )
}

function BudgetGate() {
  const budget = useBudget()
  const account = useAccount()
  if (!budget.ready || budget.blocked)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper-2 p-6">
        <BudgetNotice full />
        {account.user && (
          <Button
            variant="secondary"
            disabled={account.busy}
            onClick={() => {
              void account.signOut()
            }}
          >
            Sign out
          </Button>
        )}
      </main>
    )
  return <Shell />
}
function AccountGate() {
  const account = useAccount()
  if (account.loading)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper p-6 text-ink">
        <p role="status">Restoring your account…</p>
        {account.error && (
          <>
            <p role="alert">{account.error}</p>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </>
        )}
      </main>
    )
  return (
    <ToastProvider
      key={(account.user?.uid ?? "guest") + ":" + account.generation}
    >
      <BudgetProvider>
        <BudgetGate />
      </BudgetProvider>
    </ToastProvider>
  )
}
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AccountProvider>
        <AccountGate />
      </AccountProvider>
    </MotionConfig>
  )
}
