import { Search, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import frame from "../assets/frame-cut.webp"
import EntryRow, { type Entry } from "../components/EntryRow"
import ViewHeader from "../components/ViewHeader"
import Button from "../components/ui/Button"
import ConfirmDialog from "../components/ui/ConfirmDialog"
import Kbd from "../components/ui/Kbd"
import { cx, peso, relDay } from "../lib/format"
import { CATEGORIES, SOURCES } from "../lib/meta"
import { useBudget } from "../state/budget"
import { useToast } from "../state/toast"
import { useApp } from "../state/app"
import { useAccount } from "../state/account"
import {
  filterEntries,
  groupEntries,
  sortEntries,
  type HistoryFilter,
} from "../lib/budget/history"

type Filter = HistoryFilter
const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "spent", label: "Spent" },
  { id: "allowance", label: "Allowance" },
  { id: "saved", label: "Saved" },
]

export default function HistoryView() {
  const b = useBudget()
  const { user } = useAccount()
  const { historySearchRequested, completeHistorySearch } = useApp()
  const { show, attempt } = useToast()
  const [filter, setFilter] = useState<Filter>("all")
  const [q, setQ] = useState("")
  const [confirmClear, setConfirmClear] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!historySearchRequested) return
    searchRef.current?.focus()
    completeHistorySearch()
  }, [historySearchRequested, completeHistorySearch])

  const sortedEntries = useMemo(
    () => sortEntries(b.expenses, b.allowances),
    [b.expenses, b.allowances],
  )
  const entries = useMemo(
    () => filterEntries(sortedEntries, filter, q, CATEGORIES, SOURCES),
    [sortedEntries, filter, q],
  )
  const groups = useMemo(() => groupEntries(entries), [entries])

  // Single deletes are instantly reversible, so they use Undo instead of a confirmation
  const remove = (e: Entry) =>
    attempt(() => {
      if (e.kind === "expense") {
        const r = b.removeExpense(e.item.id)
        if (r)
          show({
            message: "Entry deleted",
            detail: `${r.description} · ${peso(r.amount)}`,
            onUndo: () => b.restoreExpense(r),
          })
      } else {
        const r = b.removeAllowance(e.item.id)
        if (r)
          show({
            message: "Allowance deleted",
            detail: `${peso(r.amount)} removed from balance`,
            onUndo: () => b.restoreAllowance(r),
          })
      }
    })

  const total = b.expenses.length + b.allowances.length

  return (
    <div className="pb-8">
      <ViewHeader
        eyebrow="Every peso, framed"
        title="History"
        image={frame}
        tint="#f6ece0"
        blob="#ecd9c3"
      >
        <p className="mt-2 text-[13.5px] text-ink-soft">
          {total} entries{" "}
          {b.synced
            ? "saved to your account."
            : user
              ? "in your account budget; device copy retained."
              : "kept on this device."}
        </p>
      </ViewHeader>

      <div className="px-4 pt-5">
        <div className="relative">
          <label htmlFor="history-search" className="sr-only">
            Search history
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-faint"
          />
          <input
            id="history-search"
            ref={searchRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q) {
                e.preventDefault()
                setQ("")
              }
            }}
            placeholder="Search entries"
            className="h-12 w-full rounded-2xl bg-white pl-11 pr-12 text-[15px] font-semibold text-ink ring-1 ring-ink/12 placeholder:font-medium placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-plum [&::-webkit-search-cancel-button]:hidden"
          />
          {q ? (
            <button
              type="button"
              onClick={() => {
                setQ("")
                searchRef.current?.focus()
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint hover:bg-ink/6 hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          ) : (
            <Kbd className="absolute right-3 top-1/2 -translate-y-1/2">/</Kbd>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter entries"
          className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4"
        >
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cx(
                "h-9 shrink-0 rounded-full px-4 text-[13px] font-extrabold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum",
                filter === f.id
                  ? "bg-ink text-paper ring-ink"
                  : "bg-white/80 text-ink-soft ring-ink/10 hover:text-ink",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {groups.length === 0 ? (
            <p className="rounded-[26px] border-2 border-dashed border-ink/10 px-6 py-10 text-center text-[14px] text-ink-soft">
              {total === 0
                ? "Your history is empty. New entries will appear here."
                : q
                  ? `No entries match “${q}”.`
                  : "No entries of this type yet."}
            </p>
          ) : (
            groups.map(([date, list]) => (
              <section key={date} aria-label={relDay(date)}>
                <h2 className="mb-1 px-1 text-[12px] font-extrabold uppercase tracking-[.12em] text-ink-faint">
                  {relDay(date)}
                </h2>
                <div className="divide-y divide-ink/6 rounded-[24px] bg-white/75 px-4 py-1 ring-1 ring-ink/5">
                  {list.map((e) => (
                    <EntryRow
                      key={e.item.id}
                      entry={e}
                      showDate={false}
                      onDelete={() => remove(e)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {(total > 0 || !!b.habitPlans?.length) && (
          <div className="mt-6 text-center">
            <Button
              variant="ghost"
              size="sm"
              className="!text-clay hover:!bg-clay-soft"
              onClick={() => setConfirmClear(true)}
            >
              Clear all history
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all history?"
        body={
          user
            ? `This deletes all ${total} entries and spending targets from your account on every device and sets your balance to ₱0. Goals keep their saved amounts. Undo is only available for a few seconds.`
            : `This deletes all ${total} entries and spending targets and sets your balance to ₱0. Goals keep their saved amounts. You can undo right after.`
        }
        confirmLabel="Clear history"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() =>
          attempt(() => {
            const snap = b.clearHistory()
            setConfirmClear(false)
            show({
              message: "History cleared",
              detail: `${total} entries removed`,
              onUndo: () => b.restoreSnapshot(snap),
            })
          })
        }
      />
    </div>
  )
}
