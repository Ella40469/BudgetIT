import { PiggyBank, Settings2 } from 'lucide-react'
import piggy from '../assets/piggy-cut.webp'
import EntryRow from '../components/EntryRow'
import ViewHeader from '../components/ViewHeader'
import SpendingCoach from '../components/SpendingCoach'
import Button from '../components/ui/Button'
import { PaintBar } from '../components/ui/Paint'
import { cx, fmtDate, peso, pesoShort } from '../lib/format'
import { useApp } from '../state/app'
import { useBudget } from '../state/budget'

export default function WeekView() {
  const b = useBudget()
  const { open } = useApp()
  const w = b.week
  const max = Math.max(w.dailyTarget * 1.35, ...w.days.map((d) => d.spent), 1)
  const targetPct = (w.dailyTarget / max) * 100
  const openGoals = b.goals.filter((g) => g.saved < g.target).length
  const stash = Math.min(w.stashable, Math.max(0, b.balance))
  const canStash = stash > 0 && openGoals > 0
  const weekEntries = b.expenses.filter((e) => !e.goalId && e.date >= w.days[0].date && e.date <= w.days[6].date)
  const overBudget = w.left < 0

  return (
    <div className="pb-8">
      <ViewHeader eyebrow={`Week of ${fmtDate(w.days[0].date)}`} title="Savings for the Week" image={piggy} tint="#f1ebfb" blob="#f2d3da">
        <p className="mt-2 text-[13.5px] text-ink-soft">Finish a day under target and the difference drops into the pig.</p>
      </ViewHeader>

      <div className="space-y-4 px-4 pt-5">
        <SpendingCoach compact />
        <section aria-label="Week summary" className="grid grid-cols-2 gap-3">
          <div className="grain rounded-[24px] bg-sage-soft p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-[.12em] text-sage">Saved so far</p>
            <p className="mt-1 font-display text-[28px] font-semibold leading-none tabular-nums text-ink">{pesoShort(w.savedSoFar)}</p>
            <p className="mt-1.5 text-[12.5px] text-ink-soft">
              {w.underDays} under-budget day{w.underDays === 1 ? '' : 's'}
            </p>
          </div>
          <div className={cx('grain rounded-[24px] p-4', overBudget ? 'bg-clay-soft' : 'bg-white/80 ring-1 ring-ink/5')}>
            <p className={cx('text-[12px] font-extrabold uppercase tracking-[.12em]', overBudget ? 'text-clay' : 'text-ink-soft')}>
              {overBudget ? 'Over budget' : 'Left this week'}
            </p>
            <p className="mt-1 font-display text-[28px] font-semibold leading-none tabular-nums text-ink">{pesoShort(Math.abs(w.left))}</p>
            <p className="mt-1.5 text-[12.5px] text-ink-soft">of {pesoShort(w.budget)} budget</p>
          </div>
        </section>

        <PaintBar label="Weekly budget used" value={w.spent} max={w.budget} color={overBudget ? '#c46a7e' : '#a596d3'} height={12} />

        <section aria-labelledby="chart-title" className="grain rounded-[28px] bg-white/80 p-4 pb-3 ring-1 ring-ink/5">
          <div className="flex items-baseline justify-between">
            <h2 id="chart-title" className="font-display text-[19px] font-semibold text-ink">
              Day by day
            </h2>
            <span className="text-[12.5px] font-bold text-ink-soft">Target {pesoShort(w.dailyTarget)}/day</span>
          </div>
          <div className="relative mt-4 h-[168px]">
            <span aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-iris/45" style={{ bottom: `${targetPct}%` }} />
            <ol className="relative grid h-full grid-cols-7 items-end gap-2">
              {w.days.map((d) => {
                const h = (d.spent / max) * 100
                const color = d.state === 'today' ? '#887caf' : d.under ? '#8fb39a' : '#d9909f'
                return (
                  <li key={d.date} className="flex h-full flex-col items-center justify-end">
                    <span className="sr-only">
                      {fmtDate(d.date, { weekday: 'long' })}: spent {peso(d.spent)}
                      {d.target ? ` of ${peso(d.target)} target` : ', rest day'}
                    </span>
                    {d.spent > 0 && (
                      <span aria-hidden className="mb-1 text-[10.5px] font-extrabold tabular-nums text-ink-soft">
                        {Math.round(d.spent)}
                      </span>
                    )}
                    <span
                      aria-hidden
                      className={cx('w-full rounded-b-[5px] rounded-t-[12px]', d.spent > 0 ? 'paint-edge' : 'border-2 border-dashed border-ink/10')}
                      style={{ height: d.spent > 0 ? `${Math.max(h, 4)}%` : '10%', background: d.spent > 0 ? color : 'transparent' }}
                    />
                  </li>
                )
              })}
            </ol>
          </div>
          <ol aria-hidden className="mt-2 grid grid-cols-7 gap-2 text-center text-[11.5px] font-extrabold">
            {w.days.map((d) => (
              <li key={d.date} className={d.state === 'today' ? 'text-plum' : 'text-ink-faint'}>
                {fmtDate(d.date, { weekday: 'short' }).slice(0, 2)}
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-bold text-ink-soft">
            <Legend color="#8fb39a" label="Under target" />
            <Legend color="#d9909f" label="Over target" />
            <Legend color="#887caf" label="Today" />
          </div>
        </section>

        <section className="grain rounded-[28px] bg-[#f1ebfb] p-4">
          <div className="flex items-start gap-3">
            <span className="relative flex size-10 shrink-0 items-center justify-center">
              <span aria-hidden className="absolute inset-0 rounded-full bg-[#f2d3da] paint-edge" />
              <PiggyBank aria-hidden className="relative size-5 text-plum" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-extrabold text-ink">
                Today: {pesoShort(b.todaySpent)} of {pesoShort(w.todayTarget)}
              </p>
              <p className="text-[13px] text-ink-soft">
                {w.todayTarget === 0
                  ? 'Rest day. Whatever you skip spending stays in your balance.'
                  : b.todaySpent <= w.todayTarget
                    ? `${pesoShort(w.todayTarget - b.todaySpent)} more and you're still under.`
                    : `${pesoShort(b.todaySpent - w.todayTarget)} over today's target.`}
              </p>
            </div>
          </div>
          <Button className="mt-4 w-full" disabled={!canStash} onClick={() => open({ type: 'deposit', amount: stash })}>
            Save {pesoShort(stash)} to a goal
          </Button>
          {!canStash && (
            <p className="mt-2 text-center text-[12.5px] text-ink-soft">
              {openGoals === 0
                ? 'Create a goal first to save your extra.'
                : w.stashed > 0 && w.savedSoFar > 0
                  ? "You've already saved this week's extra to a goal."
                  : 'Finish a day under target to have something to save.'}
            </p>
          )}
          <button
            type="button"
            onClick={() => open({ type: 'settings' })}
            className="mx-auto mt-2 flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold text-plum transition hover:bg-plum/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
          >
            <Settings2 aria-hidden className="size-4" /> Change weekly budget
          </button>
        </section>

        <section aria-labelledby="wk-entries">
          <h2 id="wk-entries" className="mb-1 px-1 font-display text-[19px] font-semibold text-ink">
            Spent this week
          </h2>
          <div className="rounded-[26px] bg-white/70 px-4 py-1.5 ring-1 ring-ink/5">
            {weekEntries.length ? (
              <div className="divide-y divide-ink/6">
                {weekEntries.map((e) => (
                  <EntryRow key={e.id} entry={{ kind: 'expense', item: e }} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-[13.5px] text-ink-soft">A clean slate. Nothing spent this week yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="size-2.5 rounded-full paint-edge" style={{ background: color }} />
      {label}
    </span>
  )
}
