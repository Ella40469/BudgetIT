import { ArrowDownRight, CalendarDays, Target } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"
import { fmtDate, parseAmount, peso, validateAmount } from "../lib/format"
import { CATEGORIES } from "../lib/meta"
import {
  habitLimitError,
  habitProgress,
  habitStatus,
  liveHabitPlan,
  recommendSpending,
  practicalHabitAction,
} from "../lib/analytics/spending-coach"
import type { HabitAction, HabitPlan, HabitReview } from "../lib/types"
import { useBudget } from "../state/budget"
import { useToast } from "../state/toast"
import Button from "./ui/Button"
import ConfirmDialog from "./ui/ConfirmDialog"
import { Field, MoneyInput } from "./ui/Field"
import { PaintBar } from "./ui/Paint"

const dates = (start: string, end: string) =>
  `${fmtDate(start, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDate(end, { month: "short", day: "numeric", year: "numeric" })}`
const changeLine = (actual: number, baseline: number) => {
  const change = Math.round((actual - baseline) * 100) / 100
  return change === 0
    ? "the same as the baseline"
    : `${peso(Math.abs(change))} ${
        change < 0 ? "less" : "more"
      } than the baseline`
}

export default function SpendingCoach({
  compact = false,
}: {
  compact?: boolean
}) {
  const b = useBudget()
  const plans = b.habitPlans ?? []
  const live = liveHabitPlan(plans, b.today)
  const recommendation = recommendSpending(b.expenses, b.today, plans)
  const history = plans
    .filter((p) => ["completed", "stopped"].includes(habitStatus(p, b.today)))
    .sort(
      (a, z) =>
        z.startDate.localeCompare(a.startDate) ||
        z.createdAt.localeCompare(a.createdAt),
    )
  const latestCompletedId = history.find((p) => !p.stoppedOn)?.id
  if (compact) return live ? <PlanCard plan={live} /> : null
  return (
    <div className="space-y-4">
      {live ? (
        <PlanCard plan={live} />
      ) : recommendation.kind === "ready" ? (
        <Recommendation
          key={JSON.stringify([
            b.today,
            recommendation.category,
            recommendation.baselineAmount,
            recommendation.baselineTotal,
            recommendation.baselineCount,
            recommendation.suggestedReductionPercent,
            recommendation.basedOnPlanId,
            recommendation.patterns,
          ])}
          recommendation={recommendation}
        />
      ) : (
        <section
          aria-label="Your next spending step"
          className="grain rounded-[28px] bg-periwinkle/45 p-5 ring-1 ring-plum/10"
        >
          <CoachHeading />
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            {recommendation.kind === "history"
              ? "Keep logging to find a useful pattern. We need a spending record from at least seven days ago and purchases on at least three different dates in the previous seven completed days."
              : "There is no repeated wants category to suggest adjusting yet. A suggestion needs at least two purchases marked as wants in the same category over the previous seven completed days. Keep logging and choose needs or wants as accurately as you can."}
          </p>
          <p className="mt-2 text-[12px] text-ink-soft">
            We only suggest adjustments to purchases you mark as wants.
          </p>
        </section>
      )}
      {history.length > 0 && (
        <section aria-label="Previous spending targets" className="space-y-3">
          <h2 className="px-1 font-display text-[19px] font-semibold text-ink">
            Your spending reviews
          </h2>
          {history.map((plan) => (
            <PlanHistoryItem
              key={plan.id}
              plan={plan}
              initiallyOpen={
                plan.id === latestCompletedId &&
                (!plan.completeness || !plan.difficulty)
              }
            />
          ))}
        </section>
      )}
    </div>
  )
}

function PlanHistoryItem({
  plan,
  initiallyOpen,
}: {
  plan: HabitPlan
  initiallyOpen: boolean
}) {
  const [expanded, setExpanded] = useState(initiallyOpen)
  return (
    <details
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
      className="rounded-[28px] bg-white/70 ring-1 ring-ink/8"
    >
      <summary className="cursor-pointer rounded-[28px] p-4 text-[13px] font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum">
        {CATEGORIES[plan.category].label} wants ·{" "}
        {plan.stoppedOn ? "Stopped" : "Completed"}
        <span className="mt-1 block pl-4 text-[11px] font-medium text-ink-soft">
          {dates(plan.startDate, plan.endDate)}
        </span>
      </summary>
      <PlanCard plan={plan} embedded />
    </details>
  )
}

function CoachHeading() {
  return (
    <>
      <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[.12em] text-plum">
        <Target aria-hidden className="size-3.5" /> One small change
      </p>
      <h2 className="mt-1 font-display text-[22px] font-semibold leading-tight text-ink">
        Your next spending step
      </h2>
    </>
  )
}

type RecommendationData = Extract<ReturnType<typeof recommendSpending>, {
  kind: "ready"
}>

function Recommendation({
  recommendation: r,
}: {
  recommendation: RecommendationData
}) {
  const b = useBudget()
  const { show } = useToast()
  const id = useId()
  const amountRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)
  const [amount, setAmount] = useState(r.limit.toFixed(2))
  const [confirmed, setConfirmed] = useState(false)
  const [tried, setTried] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [error, setError] = useState("")
  const amountError =
    validateAmount(amount, { allowZero: true, max: Infinity }) ||
    habitLimitError(parseAmount(amount), r.baselineAmount)
  const previewLimit = amountError ? r.limit : parseAmount(amount)
  const action = practicalHabitAction(
    r.patterns,
    r.baselineAmount,
    previewLimit,
  )
  const previous = b.habitPlans?.find((p) => p.id === r.basedOnPlanId)
  const explanation =
    r.reason === "gentler"
      ? previous?.difficulty === "difficult"
        ? "Your last adjustment felt too difficult, so this suggestion is gentler."
        : "Your last recorded spending exceeded the target, so this suggestion is gentler."
      : r.reason === "harder"
        ? "You met your last target and marked it easy. This suggests a slightly bigger adjustment."
        : r.reason === "same"
          ? "You met your last target and marked it manageable. This keeps the same percentage adjustment."
          : r.reason === "bounded"
            ? "Your last complete review informed this suggestion, within our 5–30% trial range."
            : "A 20% trial to start with. You can adjust it to suit your week."
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    setError("")
    if (amountError) {
      amountRef.current?.focus()
      return
    }
    if (!confirmed) {
      confirmRef.current?.focus()
      return
    }
    try {
      b.acceptHabitPlan(parseAmount(amount), confirmed)
      show({
        message: "Your spending target is set",
        detail: `Starts tomorrow · ${dates(r.startDate, r.endDate)}`,
      })
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Your target could not be saved.",
      )
    }
  }
  return (
    <section
      aria-label="Your next spending step"
      className="grain rounded-[28px] bg-[#ece6fa] p-5 ring-1 ring-plum/10"
    >
      <CoachHeading />
      {skipped ? (
        <div className="mt-3 space-y-3">
          <p role="status" className="text-[13px] text-ink-soft">
            Suggestion skipped for now. You can revisit it whenever you feel
            ready.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSkipped(false)}
          >
            Show suggestion
          </Button>
        </div>
      ) : (
        <>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            You logged{" "}
            <strong className="text-ink">{peso(r.baselineAmount)}</strong>{" "}
            across {r.baselineCount} {CATEGORIES[r.category].label} purchases
            marked as <strong className="text-ink">wants</strong>.
          </p>
          <p className="mt-1 text-[11.5px] text-ink-soft">
            Baseline: {dates(r.baselineStart, r.baselineEnd)}
          </p>
          <div className="mt-4 rounded-[20px] bg-white/70 p-4">
            <p className="text-[12px] font-bold text-plum">
              {previewLimit === r.limit
                ? `Try ${r.suggestedReductionPercent}% less over your next seven days`
                : "Your adjusted seven-day limit"}
            </p>
            <p className="mt-1 font-display text-[28px] font-semibold tabular-nums text-ink">
              {peso(previewLimit)}{" "}
              <span className="text-[14px] font-medium text-ink-soft">
                limit
              </span>
            </p>
            <p className="mt-1 flex items-center gap-1 text-[12px] text-ink-soft">
              <ArrowDownRight aria-hidden className="size-3.5 shrink-0" />
              {peso(Math.round((r.baselineAmount - previewLimit) * 100) / 100)}{" "}
              less than your baseline
            </p>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
            {explanation}
            {previous &&
              ` Based on your review ending ${fmtDate(previous.endDate)}.`}
          </p>
          <PracticalStep
            action={action}
            category={CATEGORIES[r.category].label}
          />
          <p className="mt-3 flex items-start gap-1.5 text-[12px] font-bold text-ink-soft">
            <CalendarDays aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            Starts tomorrow · {dates(r.startDate, r.endDate)}
          </p>
          <form onSubmit={submit} noValidate className="mt-4 space-y-3">
            <Field
              id={`${id}-limit`}
              label="Your seven-day limit"
              error={tried ? amountError : undefined}
              hint={`Adjust this trial target to suit you. Zero is allowed; choose less than ${peso(r.baselineAmount)}.`}
            >
              <MoneyInput
                id={`${id}-limit`}
                ref={amountRef}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                invalid={tried && !!amountError}
                describedBy={`${id}-limit-${
                  tried && amountError ? "error" : "hint"
                }`}
              />
            </Field>
            <label className="flex cursor-pointer items-start gap-2 rounded-xl py-1 text-[12.5px] leading-relaxed text-ink">
              <input
                ref={confirmRef}
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                aria-invalid={(tried && !confirmed) || undefined}
                aria-describedby={
                  tried && !confirmed ? `${id}-confirm-error` : undefined
                }
                className="mt-1 size-4 shrink-0 accent-plum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              />
              These baseline records reflect a usual week for me.
            </label>
            {tried && !confirmed && (
              <p
                id={`${id}-confirm-error`}
                role="alert"
                className="text-[12px] font-bold text-clay"
              >
                Confirm your baseline before starting a target.
              </p>
            )}
            {error && (
              <p role="alert" className="text-[13px] text-clay">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                Start my target
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSkipped(true)}
              >
                Skip for now
              </Button>
            </div>
          </form>
          <p className="mt-4 text-[11.5px] leading-relaxed text-ink-soft">
            An adjustable trial based on your records. This covers wants in this
            category, so essential purchases stay outside the target.
          </p>
        </>
      )}
    </section>
  )
}

function PlanCard({
  plan,
  embedded = false,
}: {
  plan: HabitPlan
  embedded?: boolean
}) {
  const b = useBudget()
  const { show } = useToast()
  const [confirmStop, setConfirmStop] = useState(false)
  const [error, setError] = useState("")
  const progress = habitProgress(plan, b.expenses, b.today)
  const finished = progress.status === "completed"
  const stopped = progress.status === "stopped"
  const review = (patch: HabitReview) => {
    setError("")
    try {
      b.reviewHabitPlan(plan.id, patch)
      show({ message: "Spending review updated" })
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Your review could not be saved.",
      )
    }
  }
  return (
    <section
      aria-label={`${CATEGORIES[plan.category].label} wants spending target`}
      className={
        embedded
          ? "space-y-3 px-4 pb-5"
          : "grain space-y-3 rounded-[28px] bg-[#ece6fa] p-5 ring-1 ring-plum/10"
      }
    >
      {!embedded && <CoachHeading />}
      <div>
        <p className="text-[12px] font-extrabold text-plum">
          {stopped
            ? "Stopped target"
            : finished
              ? "Seven-day review"
              : progress.status === "pending"
                ? "Target set · Starts tomorrow"
                : "Your target is in progress"}
        </p>
        <h3 className="mt-1 font-display text-[20px] font-semibold text-ink">
          {CATEGORIES[plan.category].label} wants · {peso(plan.limit)} limit
        </h3>
        <p className="mt-1 text-[11.5px] text-ink-soft">
          {dates(plan.startDate, plan.endDate)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-[12px]">
        <Metric
          label={finished || stopped ? "Logged spending" : "Logged so far"}
          value={peso(progress.spent)}
        />
        <Metric
          label={progress.remaining < 0 ? "Over target" : "Remaining limit"}
          value={peso(Math.abs(progress.remaining))}
        />
      </dl>
      {plan.action && (
        <PracticalStep
          action={plan.action}
          category={CATEGORIES[plan.category].label}
          accepted
        />
      )}
      {!stopped && (
        <PaintBar
          label="Wants spending against your chosen limit"
          value={progress.spent}
          max={Math.max(plan.limit, 0.01)}
          color={progress.remaining < 0 ? "#c46a7e" : "#887caf"}
          height={9}
        />
      )}
      {stopped ? (
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Stopped on {fmtDate(plan.stoppedOn!)}. This target has no success
          verdict. You can try a different adjustment when you are ready.
        </p>
      ) : finished ? (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Your logged {CATEGORIES[plan.category].label} wants spending was{" "}
            <strong className="text-ink">
              {changeLine(progress.spent, plan.baselineAmount)}
            </strong>{" "}
            of {peso(plan.baselineAmount)}.
          </p>
          <div className="rounded-[20px] bg-paper-2 p-3">
            <p className="text-[12px] font-extrabold text-ink">
              Check the whole picture
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
              <Metric
                label="All spending · Baseline"
                value={peso(plan.baselineTotal)}
              />
              <Metric
                label="All spending · Target week"
                value={peso(progress.total)}
              />
            </dl>
            <p className="mt-2 text-[12px] text-ink-soft">
              Overall logged spending was{" "}
              {changeLine(progress.total, plan.baselineTotal)}. Savings deposits
              are excluded.
            </p>
          </div>
          <fieldset>
            <legend className="text-[13px] font-bold text-ink">
              Have you logged all spending for this target period?
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {([
                ["complete", "Yes, all logged"],
                ["incomplete", "Some is missing"],
                ["unsure", "Not sure"],
              ] as const).map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant={
                    plan.completeness === value ? "primary" : "secondary"
                  }
                  aria-pressed={plan.completeness === value}
                  onClick={() => review({ completeness: value })}
                >
                  {label}
                </Button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-[13px] font-bold text-ink">
              How manageable was this adjustment?
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {([
                ["easy", "Easy"],
                ["manageable", "Manageable"],
                ["difficult", "Too difficult"],
              ] as const).map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant={plan.difficulty === value ? "primary" : "secondary"}
                  aria-pressed={plan.difficulty === value}
                  onClick={() => review({ difficulty: value })}
                >
                  {label}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft">
              Optional. Complete spending records and this feedback help shape
              your next suggestion in this category. You choose whether to
              start or adjust a new target.
            </p>
          </fieldset>
          <p
            role="status"
            className="rounded-2xl bg-white/80 p-3 text-[13px] leading-relaxed text-ink-soft"
          >
            {plan.completeness === "complete"
              ? progress.remaining >= 0
                ? "Your logged spending met your chosen target. Consider whether this adjustment felt manageable before trying it again."
                : "Your logged spending exceeded the target. That is useful feedback: consider a smaller adjustment next time and check which purchases mattered to you."
              : plan.completeness === "incomplete"
                ? "Incomplete records: add the missing spending before drawing conclusions. These amounts will update as you log it."
                : plan.completeness === "unsure"
                  ? "Logging completeness is uncertain. These recorded amounts may not reflect the full week."
                  : "Review pending: confirm whether all spending is logged before assessing the result."}
          </p>
          <p className="text-[11.5px] leading-relaxed text-ink-soft">
            These are changes in logged spending, not verified savings or proof
            that this target caused the change. Your accepted baseline stays
            fixed; changes to target-period records update this review.
          </p>
        </>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">
            {progress.status === "pending"
              ? "Your seven full days start tomorrow. "
              : ""}
            {progress.remaining < 0
              ? "You have passed the target. Review your next optional purchase and consider what matters most to you."
              : `Before another optional ${CATEGORIES[plan.category].label} purchase, check your ${peso(progress.remaining)} remaining limit.`}
          </p>
          <p className="text-[11.5px] leading-relaxed text-ink-soft">
            Only purchases in this category marked as wants count. Your baseline
            was {peso(plan.baselineAmount)} across {plan.baselineCount}{" "}
            purchases ({dates(plan.baselineStart, plan.baselineEnd)}).
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmStop(true)}
          >
            Stop this target
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-clay">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={confirmStop}
        title="Stop this spending target?"
        body="Your progress will stay in Analytics without a success verdict. You can choose a new target afterward."
        confirmLabel="Stop target"
        onCancel={() => setConfirmStop(false)}
        onConfirm={() => {
          try {
            b.stopHabitPlan(plan.id)
            setConfirmStop(false)
            show({
              message: "Spending target stopped",
              detail: "Your record remains in Analytics.",
            })
          } catch (e) {
            setConfirmStop(false)
            setError(
              e instanceof Error
                ? e.message
                : "Your target could not be stopped.",
            )
          }
        }}
      />
    </section>
  )
}

function PracticalStep({
  action,
  category,
  accepted = false,
}: {
  action?: HabitAction
  category: string
  accepted?: boolean
}) {
  return (
    <div className="mt-3 break-words rounded-[20px] bg-white/70 p-3.5 text-[12.5px] leading-relaxed text-ink-soft">
      <p className="font-extrabold text-plum">
        {accepted ? "Step you chose" : "One practical step"}
      </p>
      {action ? (
        <>
          <p className="mt-1">
            You logged {action.baselineCount} “{action.description}” purchases
            totaling{" "}
            <strong className="text-ink">{peso(action.baselineAmount)}</strong>.
          </p>
          <p className="mt-2 font-bold text-ink">
            Aim for {action.skipCount} fewer “{action.description}” purchase
            {action.skipCount === 1 ? "" : "s"} during the seven-day target.
          </p>
          <p className="mt-1">
            At your recorded average of{" "}
            {peso(action.baselineAmount / action.baselineCount)} each, that
            could mean {peso(action.estimatedReduction)} less spending. Actual
            prices and choices can differ.
          </p>
        </>
      ) : (
        <p className="mt-1">
          Before an optional {category} purchase, check your chosen limit and
          consider a cheaper option or buying less often. There is no clear
          repeated description to suggest a more specific change.
        </p>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/70 p-3">
      <dt className="text-[11px] text-ink-soft">{label}</dt>
      <dd className="mt-0.5 break-words font-display text-[18px] font-semibold tabular-nums text-ink">
        {value}
      </dd>
    </div>
  )
}
