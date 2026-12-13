import { useState } from "react"
import cat from "../../assets/cat-cut.webp"
import {
  cx,
  fmtDate,
  parseAmount,
  peso,
  validateAmount,
} from "../../lib/format"
import type { AffordStatus } from "../../lib/types"
import { useBudget } from "../../state/budget"
import Button from "../ui/Button"
import { Field, MoneyInput, TextInput } from "../ui/Field"
import { Art, PaintBar, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

const VERDICT: Record<AffordStatus, {
  title: string
  line: string
  paint: string
  soft: string
  text: string
}> = {
  safe: {
    title: "Room against your recorded needs",
    line: "This leaves a margin against your recent needs pace. Future spending can differ.",
    paint: "#8fb39a",
    soft: "#e3eee4",
    text: "text-sage",
  },
  tight: {
    title: "A narrow margin",
    line: "This leaves less than a 20% margin above your recent needs pace. Consider a cheaper option.",
    paint: "#e2b46a",
    soft: "#f8ebd3",
    text: "text-ochre",
  },
  risky: {
    title: "Below your recorded needs pace",
    line: "Consider waiting, choosing a cheaper option, or reducing another optional purchase.",
    paint: "#d98a7a",
    soft: "#fbe4dc",
    text: "text-[#a14f3c]",
  },
  over: {
    title: "You can't cover this",
    line: "It costs more than you have right now.",
    paint: "#c46a7e",
    soft: "#f7e1e4",
    text: "text-clay",
  },
  insufficient: {
    title: "More needs history would help",
    line: "Your balance effect is shown below. There is not enough recorded needs history for a personalized comparison yet.",
    paint: "#a596d3",
    soft: "#efe9fb",
    text: "text-plum",
  },
}

interface Props {
  open: boolean
  onClose: () => void
  onLog: (description: string, amount: number) => void
}

export default function AffordSheet({ open, onClose, onLog }: Props) {
  const b = useBudget()
  const [item, setItem] = useState("")
  const [price, setPrice] = useState("")

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setItem("")
      setPrice("")
    }
  }

  const error = price.trim() ? validateAmount(price) : undefined
  const result = price.trim() && !error ? b.afford(parseAmount(price)) : null
  const v = result ? VERDICT[result.status] : null
  const dayWord = `${b.profile.daysMode === "schoolDays" ? "school " : ""}day${
    b.daysLeft === 1 ? "" : "s"
  }`

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Can I afford it?"
      description="Ask before you buy. Nothing is saved until you log it."
      tint="#efe9fb"
      art={
        <>
          <Swatch color="#dcd0fa" shape={3} className="inset-0" />
          <Art src={cat} className="relative size-full scale-110" />
        </>
      }
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" onClick={onClose}>
            Not now
          </Button>
          <Button
            size="lg"
            disabled={!result || result.status === "over"}
            onClick={() =>
              result && onLog(item.trim() || "Planned purchase", result.price)
            }
          >
            Log as expense
          </Button>
        </div>
      }
    >
      <form
        noValidate
        onSubmit={(e) => e.preventDefault()}
        className="space-y-5"
      >
        <Field id="af-price" label="Price" error={error}>
          <MoneyInput
            id="af-price"
            data-autofocus
            placeholder="0.00"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            invalid={!!error}
            describedBy={error ? "af-price-error" : undefined}
          />
        </Field>
        <Field id="af-item" label="What is it?" optional>
          <TextInput
            id="af-item"
            placeholder="e.g. New hoodie"
            maxLength={60}
            value={item}
            onChange={(e) => setItem(e.target.value)}
          />
        </Field>
      </form>

      <div aria-live="polite" className="mt-5">
        {result && v ? (
          <section
            className="grain relative overflow-hidden rounded-[26px] p-5"
            style={{ background: v.soft }}
          >
            <Swatch
              color={v.paint}
              shape={1}
              className="-right-6 -top-8 size-28 opacity-50"
            />
            <p
              className={cx(
                "relative text-[11.5px] font-extrabold uppercase tracking-[.14em]",
                v.text,
              )}
            >
              Purchase check
            </p>
            <h3 className="relative mt-1 font-display text-[26px] font-semibold leading-tight text-ink">
              {v.title}
            </h3>
            <p className="relative mt-1 text-[14px] text-ink-soft">{v.line}</p>
            <dl className="relative mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <div className="rounded-2xl bg-white/70 p-3">
                <dt className="text-ink-soft">Balance after</dt>
                <dd
                  className={cx(
                    "font-display text-[18px] font-semibold tabular-nums",
                    result.newBalance < 0 ? "text-clay" : "text-ink",
                  )}
                >
                  {peso(result.newBalance)}
                </dd>
              </div>
              <div className="rounded-2xl bg-white/70 p-3">
                <dt className="text-ink-soft">
                  Per{" "}
                  {b.profile.daysMode === "schoolDays"
                    ? "school "
                    : "calendar "}
                  day after
                </dt>
                <dd className="font-display text-[18px] font-semibold tabular-nums text-ink">
                  {peso(Math.max(0, result.newRate))}
                </dd>
              </div>
            </dl>
            <div className="relative mt-4">
              <div className="mb-1.5 flex justify-between text-[12.5px] font-bold text-ink-soft">
                <span>
                  {b.profile.daysMode === "schoolDays"
                    ? "School-day"
                    : "Calendar-day"}{" "}
                  budget
                </span>
                <span className="tabular-nums">
                  {peso(result.currentRate)} →{" "}
                  {peso(Math.max(0, result.newRate))}
                </span>
              </div>
              <PaintBar
                label="Daily budget left after this purchase"
                value={Math.max(0, result.newRate)}
                max={Math.max(result.currentRate, 1)}
                color={v.paint}
                track="rgba(255,255,255,.75)"
                height={12}
              />
              <p className="mt-2 text-[12.5px] text-ink-soft">
                Spread over {result.days} {dayWord} until your refill.
              </p>
            </div>
            <div className="relative mt-4 rounded-2xl bg-white/70 p-3 text-[12.5px] leading-relaxed text-ink-soft">
              <p className="font-extrabold text-ink">
                Compared with your recorded needs
              </p>
              <p className="mt-1">
                {fmtDate(result.needsHistory.baselineStart)} –{" "}
                {fmtDate(result.needsHistory.baselineEnd)}:{" "}
                {peso(result.needsHistory.total)} marked as needs on{" "}
                {result.needsHistory.loggedDays} different dates. Savings
                deposits are excluded.
              </p>
              {result.needsHistory.dailyAverage !== null ? (
                <>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <dt>Recent needs / calendar day</dt>
                      <dd className="mt-1 font-display text-[18px] font-semibold text-ink">
                        {peso(result.needsHistory.dailyAverage)}
                      </dd>
                    </div>
                    <div>
                      <dt>After purchase / calendar day</dt>
                      <dd className="mt-1 font-display text-[18px] font-semibold text-ink">
                        {peso(Math.max(0, result.calendarRateAfter))}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-2">
                    Both amounts use calendar days: seven completed days for the
                    recorded average and {result.calendarDays} calendar day
                    {result.calendarDays === 1 ? "" : "s"} until refill for the
                    balance after purchase. This is an estimate based on logged
                    needs, not guaranteed affordability.
                  </p>
                </>
              ) : (
                <p className="mt-2">
                  For a useful comparison, keep records reaching at least seven
                  days back and log needs on at least three dates in that
                  baseline.
                </p>
              )}
            </div>
          </section>
        ) : (
          <p className="rounded-[22px] border-2 border-dashed border-ink/10 px-5 py-6 text-center text-[13.5px] text-ink-soft">
            Type a price to see how it changes your{" "}
            <strong className="text-ink">{peso(b.dailySafe)}</strong> daily
            budget.
          </p>
        )}
      </div>
    </Sheet>
  )
}
