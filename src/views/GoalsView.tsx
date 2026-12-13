import { CircleCheck, Plus, Trash } from "lucide-react"
import { useState } from "react"
import notebook from "../assets/notebook-cut.webp"
import ViewHeader from "../components/ViewHeader"
import Button from "../components/ui/Button"
import ConfirmDialog from "../components/ui/ConfirmDialog"
import { PaintBar, Swatch } from "../components/ui/Paint"
import { diffDays, fmtDate, peso, pesoShort } from "../lib/format"
import { TINTS } from "../lib/meta"
import type { Goal } from "../lib/types"
import { useApp } from "../state/app"
import { useBudget } from "../state/budget"
import { useToast } from "../state/toast"

export default function GoalsView() {
  const b = useBudget()
  const { open } = useApp()
  const { show, attempt } = useToast()
  const [pending, setPending] = useState<Goal | null>(null)
  const pendingDeposits = pending
    ? b.expenses
        .filter((e) => e.goalId === pending.id)
        .reduce((s, e) => s + e.amount, 0)
    : 0

  const confirmDelete = () =>
    attempt(() => {
      if (!pending) return
      const removed = b.removeGoal(pending.id)
      setPending(null)
      if (removed)
        show({
          message: `Deleted “${removed.goal.name}”`,
          detail:
            pendingDeposits > 0
              ? `${peso(pendingDeposits)} returned to your balance`
              : undefined,
          onUndo: () => b.restoreGoal(removed),
        })
    })

  return (
    <div className="pb-8">
      <ViewHeader
        eyebrow="Savings goals"
        title="Goals"
        image={notebook}
        tint="#fcebe1"
        blob="#f6d3c2"
      >
        <p className="mt-2 text-[13.5px] text-ink-soft">
          <strong className="font-display text-[17px] font-semibold text-ink">
            {pesoShort(b.goalsSaved)}
          </strong>{" "}
          saved of {pesoShort(b.goalsTarget)}
        </p>
      </ViewHeader>

      <div className="space-y-3 px-4 pt-5">
        <Button
          className="w-full"
          onClick={() => open({ type: "goal" })}
          kbd="G"
        >
          <Plus aria-hidden className="size-[18px]" strokeWidth={2.6} /> New
          goal
        </Button>

        {b.goals.length === 0 && (
          <p className="rounded-[26px] border-2 border-dashed border-ink/10 px-6 py-10 text-center text-[14px] text-ink-soft">
            No goals yet. Name something you want and BudgetIT will help you
            pace it.
          </p>
        )}

        {b.goals.map((g, i) => {
          const t = TINTS[g.tint]
          const pct = Math.min(100, Math.round((g.saved / g.target) * 100))
          const done = g.saved >= g.target
          const left = g.target - g.saved
          const weeks = g.targetDate
            ? Math.max(1, Math.ceil(diffDays(b.today, g.targetDate) / 7))
            : 0
          return (
            <article
              key={g.id}
              aria-labelledby={`goal-${g.id}`}
              className="grain relative overflow-hidden rounded-[26px] bg-white/80 p-4 ring-1 ring-ink/5"
            >
              <Swatch
                color={t.soft}
                shape={i}
                className="-right-8 -top-10 h-32 w-36"
              />
              <div className="relative flex items-start gap-3">
                <span
                  aria-hidden
                  className="mt-1.5 size-3.5 shrink-0 rounded-full paint-edge"
                  style={{ background: t.paint }}
                />
                <div className="min-w-0 flex-1">
                  <h3
                    id={`goal-${g.id}`}
                    className="truncate font-display text-[19px] font-semibold leading-tight text-ink"
                  >
                    {g.name}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-ink-soft">
                    {done
                      ? "Fully funded"
                      : g.targetDate
                        ? `By ${fmtDate(g.targetDate, { month: "short", day: "numeric", year: "numeric" })} · ${pesoShort(left / weeks)}/week`
                        : "No deadline · save at your pace"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPending(g)}
                  aria-label={`Delete goal ${g.name}`}
                  title="Delete goal"
                  className="-mr-1.5 -mt-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-clay-soft hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
                >
                  <Trash aria-hidden className="size-4" />
                </button>
              </div>
              <div className="relative mt-4 flex items-baseline justify-between">
                <span className="font-display text-[22px] font-semibold tabular-nums text-ink">
                  {peso(g.saved)}
                </span>
                <span className="text-[12.5px] font-bold text-ink-soft">
                  of {peso(g.target)}
                </span>
              </div>
              <div className="relative mt-2">
                <PaintBar
                  label={`${g.name} progress`}
                  value={g.saved}
                  max={g.target}
                  color={t.paint}
                  height={12}
                />
              </div>
              <div className="relative mt-3 flex items-center justify-between">
                {done ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-sage">
                    <CircleCheck aria-hidden className="size-4" /> Reached
                  </span>
                ) : (
                  <span className="text-[13px] font-extrabold text-ink-soft">
                    {pct}% there
                  </span>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={done}
                  onClick={() => open({ type: "deposit", goalId: g.id })}
                >
                  <Plus aria-hidden className="size-4" /> Save
                </Button>
              </div>
            </article>
          )
        })}
      </div>

      <ConfirmDialog
        open={!!pending}
        title={`Delete “${pending?.name ?? ""}”?`}
        body={
          pendingDeposits > 0
            ? `The ${peso(pendingDeposits)} you deposited goes back to your balance. You can undo right after.`
            : "This removes the goal and its progress. You can undo right after."
        }
        confirmLabel="Delete goal"
        onCancel={() => setPending(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
