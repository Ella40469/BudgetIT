import { useMemo, useState } from "react"
import laptop from "../assets/laptop-cut.webp"
import ViewHeader from "../components/ViewHeader"
import SpendingCoach from "../components/SpendingCoach"
import { PaintBar } from "../components/ui/Paint"
import { cx, fmtDate, peso, pesoShort } from "../lib/format"
import { CATEGORIES } from "../lib/meta"
import { CATEGORY_ORDER } from "../lib/types"
import { summarizeSpending } from "../lib/analytics/spending"
import { useBudget } from "../state/budget"

const RANGES = [7, 30] as const

export default function AnalyticsView() {
  const b = useBudget()
  const [range, setRange] = useState<typeof RANGES[number]>(7)

  const s = useMemo(
    () => summarizeSpending(b.expenses, b.today, range, CATEGORY_ORDER),
    [b.expenses, b.today, range],
  )

  const top = s.byCat[0]
  const needsPct = s.total ? Math.round((s.needs / s.total) * 100) : 0

  return (
    <div className="pb-8">
      <ViewHeader
        eyebrow="Where it went"
        title="Analytics"
        image={laptop}
        tint="#eceefb"
        blob="#d6dcf6"
      >
        <div
          role="group"
          aria-label="Time range"
          className="mt-3 inline-flex rounded-full bg-white/70 p-1 ring-1 ring-ink/8"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cx(
                "h-8 rounded-full px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum",
                range === r
                  ? "bg-ink text-paper"
                  : "text-ink-soft hover:text-ink",
              )}
            >
              {r} days
            </button>
          ))}
        </div>
      </ViewHeader>

      <div className="space-y-4 px-4 pt-5">
        <SpendingCoach />
        <section aria-label="Totals" className="grid grid-cols-3 gap-2">
          <Stat label="Spent" value={pesoShort(s.total)} />
          <Stat label="Per day" value={pesoShort(s.avg)} />
          <Stat label="Needs" value={`${needsPct}%`} />
        </section>

        {s.total === 0 ? (
          <p className="rounded-[26px] border-2 border-dashed border-ink/10 px-6 py-10 text-center text-[14px] text-ink-soft">
            No spending in the last {range} days. Nothing to chart yet.
          </p>
        ) : (
          <>
            <section
              aria-labelledby="trend-title"
              className="grain rounded-[28px] bg-white/80 p-4 ring-1 ring-ink/5"
            >
              <div className="flex items-baseline justify-between">
                <h2
                  id="trend-title"
                  className="font-display text-[19px] font-semibold text-ink"
                >
                  Daily spending
                </h2>
                <span className="text-[12.5px] font-bold text-ink-soft">
                  Peak {pesoShort(s.peak)}
                </span>
              </div>
              <ol
                className={cx(
                  "mt-4 flex h-[120px] items-end",
                  range === 7 ? "gap-2.5" : "gap-[3px]",
                )}
              >
                {s.days.map((d) => (
                  <li
                    key={d.d}
                    className="flex h-full flex-1 flex-col justify-end"
                  >
                    <span className="sr-only">
                      {fmtDate(d.d, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })}
                      : {peso(d.v)}
                    </span>
                    <span
                      aria-hidden
                      className={cx(
                        "w-full",
                        range === 7
                          ? "rounded-b-[4px] rounded-t-[10px]"
                          : "rounded-full",
                        d.v > 0 ? "paint-edge" : "bg-ink/6",
                      )}
                      style={{
                        height:
                          d.v > 0
                            ? `${Math.max(6, (d.v / s.peak) * 100)}%`
                            : "4px",
                        background:
                          d.v > 0
                            ? d.d === b.today
                              ? "#5e5190"
                              : "#a596d3"
                            : undefined,
                      }}
                    />
                  </li>
                ))}
              </ol>
              <div
                aria-hidden
                className="mt-2 flex justify-between text-[11.5px] font-extrabold text-ink-faint"
              >
                <span>{fmtDate(s.days[0].d)}</span>
                <span>Today</span>
              </div>
            </section>

            <section
              aria-labelledby="cat-title"
              className="grain rounded-[28px] bg-white/80 p-4 ring-1 ring-ink/5"
            >
              <h2
                id="cat-title"
                className="font-display text-[19px] font-semibold text-ink"
              >
                By category
              </h2>
              {top && (
                <p className="mt-1 text-[13px] text-ink-soft">
                  <strong className="text-ink">
                    {CATEGORIES[top.c].label}
                  </strong>{" "}
                  took {Math.round((top.v / s.total) * 100)}% of your spending.
                </p>
              )}
              <ul className="mt-4 space-y-3.5">
                {s.byCat.map(({ c, v }) => {
                  const m = CATEGORIES[c]
                  const Icon = m.icon
                  return (
                    <li key={c} className="flex items-center gap-3">
                      <span className="relative flex size-9 shrink-0 items-center justify-center">
                        <span
                          aria-hidden
                          className="absolute inset-0 rounded-[12px] paint-edge"
                          style={{ background: m.soft }}
                        />
                        <Icon
                          aria-hidden
                          className="relative size-4"
                          style={{ color: m.color }}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex justify-between text-[13px]">
                          <span className="font-bold text-ink">{m.label}</span>
                          <span className="font-display font-semibold tabular-nums text-ink">
                            {peso(v)}
                          </span>
                        </div>
                        <PaintBar
                          label={`${m.label} share of spending`}
                          value={v}
                          max={s.total}
                          color={m.color}
                          height={8}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section
              aria-labelledby="nw-title"
              className="grain rounded-[28px] bg-white/80 p-4 ring-1 ring-ink/5"
            >
              <h2
                id="nw-title"
                className="font-display text-[19px] font-semibold text-ink"
              >
                Needs vs wants
              </h2>
              <div
                className="mt-3 flex h-4 gap-1"
                role="img"
                aria-label={`Needs ${peso(s.needs)}, wants ${peso(s.wants)}`}
              >
                {s.needs > 0 && (
                  <span
                    className="rounded-full paint-edge"
                    style={{ flex: s.needs, background: "#8fb39a" }}
                  />
                )}
                {s.wants > 0 && (
                  <span
                    className="rounded-full paint-edge"
                    style={{ flex: s.wants, background: "#d9909f" }}
                  />
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                <div className="rounded-2xl bg-sage-soft p-3">
                  <p className="font-bold text-sage">Needs</p>
                  <p className="font-display text-[18px] font-semibold tabular-nums text-ink">
                    {peso(s.needs)}
                  </p>
                </div>
                <div className="rounded-2xl bg-clay-soft p-3">
                  <p className="font-bold text-clay">Wants</p>
                  <p className="font-display text-[18px] font-semibold tabular-nums text-ink">
                    {peso(s.wants)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[13px] text-ink-soft">
                Based on how you marked each purchase. Your spending coach uses
                these labels to suggest an optional adjustment to wants.
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="grain rounded-[20px] bg-white/80 px-3 py-3 ring-1 ring-ink/5">
      <p className="text-[11.5px] font-extrabold uppercase tracking-[.1em] text-ink-soft">
        {label}
      </p>
      <p className="mt-0.5 font-display text-[20px] font-semibold tabular-nums text-ink">
        {value}
      </p>
    </div>
  )
}
