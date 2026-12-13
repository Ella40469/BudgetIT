import { useRef, useState, type FormEvent } from "react"
import notebook from "../../assets/notebook-cut.webp"
import { TINTS } from "../../lib/meta"
import {
  parseAmount,
  pesoShort,
  todayStr,
  validateAmount,
} from "../../lib/format"
import type { Tint } from "../../lib/types"
import { useBudget } from "../../state/budget"
import { useToast } from "../../state/toast"
import Button from "../ui/Button"
import { ChipRadios, Field, MoneyInput, TextInput } from "../ui/Field"
import { Art, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

export default function GoalSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const b = useBudget()
  const { show, attempt } = useToast()
  const [name, setName] = useState("")
  const [target, setTarget] = useState("")
  const [date, setDate] = useState("")
  const [tint, setTint] = useState<Tint>("lilac")
  const [tried, setTried] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const targetRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName("")
      setTarget("")
      setDate("")
      setTint("lilac")
      setTried(false)
    }
  }

  const nameError = !name.trim()
    ? "Give your goal a name."
    : name.trim().length > 40
      ? "Keep the name under 40 characters."
      : b.goals.some((g) => g.name.toLowerCase() === name.trim().toLowerCase())
        ? "You already have a goal with this name."
        : undefined
  const targetError = validateAmount(target)
  const dateError =
    date && date <= todayStr() ? "Pick a date after today." : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (nameError) return nameRef.current?.focus()
    if (targetError) return targetRef.current?.focus()
    if (dateError) return dateRef.current?.focus()
    attempt(() => {
      const g = b.addGoal({
        name: name.trim(),
        target: parseAmount(target),
        targetDate: date || undefined,
        tint,
      })
      show({
        message: `New goal: ${g.name}`,
        detail: `Target ${pesoShort(g.target)}`,
        onUndo: () => b.removeGoal(g.id),
      })
      onClose()
    })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New savings goal"
      description="Write it down, then fill it little by little."
      tint="#fcebe1"
      art={
        <>
          <Swatch color="#f6d3c2" className="inset-1" />
          <Art src={notebook} className="relative size-full" />
        </>
      }
      footer={
        <Button type="submit" form="goal-form" size="lg" className="w-full">
          Create goal
        </Button>
      }
    >
      <form id="goal-form" noValidate onSubmit={submit} className="space-y-5">
        <Field
          id="gl-name"
          label="Goal name"
          error={tried ? nameError : undefined}
        >
          <TextInput
            id="gl-name"
            ref={nameRef}
            data-autofocus
            placeholder="e.g. Graduation shoes"
            value={name}
            onChange={(e) => setName(e.target.value)}
            invalid={tried && !!nameError}
            describedBy={tried && nameError ? "gl-name-error" : undefined}
          />
        </Field>
        <Field
          id="gl-target"
          label="Target amount"
          error={tried ? targetError : undefined}
        >
          <MoneyInput
            id="gl-target"
            ref={targetRef}
            placeholder="0.00"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            invalid={tried && !!targetError}
            describedBy={tried && targetError ? "gl-target-error" : undefined}
          />
        </Field>
        <Field
          id="gl-date"
          label="Target date"
          optional
          error={tried ? dateError : undefined}
          hint="We'll work out how much to save each week."
        >
          <TextInput
            id="gl-date"
            ref={dateRef}
            type="date"
            min={todayStr()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            invalid={tried && !!dateError}
            describedBy={tried && dateError ? "gl-date-error" : "gl-date-hint"}
          />
        </Field>
        <ChipRadios
          name="gl-tint"
          legend="Paint color"
          value={tint}
          onChange={setTint}
          grid
          options={(Object.keys(TINTS) as Tint[]).map((t) => ({
            value: t,
            label: TINTS[t].label,
            swatch: TINTS[t].paint,
          }))}
        />
      </form>
    </Sheet>
  )
}
