import { useRef, useState, type FormEvent } from "react"
import frame from "../../assets/frame-cut.webp"
import {
  fmtDate,
  parseAmount,
  todayStr,
  validateAmount,
} from "../../lib/format"
import type { Cycle, DaysMode } from "../../lib/types"
import { useBudget } from "../../state/budget"
import { useToast } from "../../state/toast"
import Button from "../ui/Button"
import DeviceBudgetPanel from "../DeviceBudgetPanel"
import { ChipRadios, Field, MoneyInput, TextInput } from "../ui/Field"
import { Art } from "../ui/Paint"
import Sheet from "../ui/Sheet"

export default function SettingsSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const b = useBudget()
  const { show, attempt } = useToast()
  const [name, setName] = useState(b.profile.name)
  const [budget, setBudget] = useState(String(b.profile.weeklyBudget))
  const [refill, setRefill] = useState(b.refill)
  const [cycle, setCycle] = useState<Cycle>(b.profile.cycle)
  const [mode, setMode] = useState<DaysMode>(b.profile.daysMode)
  const [tried, setTried] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const budgetRef = useRef<HTMLInputElement>(null)
  const refillRef = useRef<HTMLInputElement>(null)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName(b.profile.name)
      setBudget(String(b.profile.weeklyBudget))
      setRefill(b.refill)
      setCycle(b.profile.cycle)
      setMode(b.profile.daysMode)
      setTried(false)
    }
  }

  const nameError = !name.trim()
    ? "Enter your first name."
    : name.trim().length > 24
      ? "Keep it under 24 characters."
      : undefined
  const budgetError = validateAmount(budget, { allowZero: true })
  const refillError = !refill
    ? "Pick your next refill date."
    : refill <= todayStr()
      ? "Pick a date after today."
      : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (nameError) return nameRef.current?.focus()
    if (budgetError) return budgetRef.current?.focus()
    if (refillError) return refillRef.current?.focus()
    attempt(() => {
      const prev = b.updateProfile({
        name: name.trim(),
        weeklyBudget: parseAmount(budget),
        nextRefillDate: refill,
        cycle,
        daysMode: mode,
      })
      show({
        message: "Budget settings saved",
        detail: `Next refill ${fmtDate(refill, { weekday: "short", month: "short", day: "numeric" })}`,
        onUndo: () => b.updateProfile(prev),
      })
      onClose()
    })
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Budget settings"
        description="How your allowance and daily pace are worked out."
        tint="#f4e8da"
        art={<Art src={frame} className="size-full" />}
        footer={
          <Button
            type="submit"
            form="settings-form"
            size="lg"
            className="w-full"
          >
            Save settings
          </Button>
        }
      >
        <form
          id="settings-form"
          noValidate
          onSubmit={submit}
          className="space-y-5"
        >
          <Field
            id="st-name"
            label="Your name"
            error={tried ? nameError : undefined}
          >
            <TextInput
              id="st-name"
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              invalid={tried && !!nameError}
              describedBy={tried && nameError ? "st-name-error" : undefined}
            />
          </Field>
          <Field
            id="st-budget"
            label="Weekly spending budget"
            error={tried ? budgetError : undefined}
            hint="Used by the This Week screen."
          >
            <MoneyInput
              id="st-budget"
              ref={budgetRef}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              invalid={tried && !!budgetError}
              describedBy={
                tried && budgetError ? "st-budget-error" : "st-budget-hint"
              }
            />
          </Field>
          <Field
            id="st-refill"
            label="Next allowance refill"
            error={tried ? refillError : undefined}
          >
            <TextInput
              id="st-refill"
              ref={refillRef}
              type="date"
              min={todayStr()}
              value={refill}
              onChange={(e) => setRefill(e.target.value)}
              invalid={tried && !!refillError}
              describedBy={tried && refillError ? "st-refill-error" : undefined}
            />
          </Field>
          <ChipRadios
            name="st-cycle"
            legend="Refill cycle"
            value={cycle}
            onChange={setCycle}
            options={[
              { value: "weekly", label: "Weekly" },
              { value: "biweekly", label: "Every 2 weeks" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
          <ChipRadios
            name="st-mode"
            legend="Count days as"
            value={mode}
            onChange={setMode}
            grid
            options={[
              { value: "schoolDays", label: "School days" },
              { value: "allDays", label: "Every day" },
            ]}
          />
          <DeviceBudgetPanel />
        </form>
      </Sheet>
    </>
  )
}
