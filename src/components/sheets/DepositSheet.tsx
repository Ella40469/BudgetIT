import { useRef, useState, type FormEvent } from "react"
import piggy from "../../assets/piggy-cut.webp"
import { TINTS } from "../../lib/meta"
import { parseAmount, peso, validateAmount } from "../../lib/format"
import { useBudget } from "../../state/budget"
import { useToast } from "../../state/toast"
import Button from "../ui/Button"
import { ChipRadios, Field, MoneyInput } from "../ui/Field"
import { Art, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

interface Props {
  open: boolean
  onClose: () => void
  goalId?: string
  amount?: number
}

export default function DepositSheet({
  open,
  onClose,
  goalId,
  amount: presetAmount,
}: Props) {
  const b = useBudget()
  const { show, attempt } = useToast()
  const openGoals = b.goals.filter((g) => g.saved < g.target)
  const [goal, setGoal] = useState(goalId ?? openGoals[0]?.id ?? "")
  const [amount, setAmount] = useState(
    presetAmount ? String(Math.round(presetAmount * 100) / 100) : "",
  )
  const [tried, setTried] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setGoal(goalId ?? b.goals.find((g) => g.saved < g.target)?.id ?? "")
      setAmount(
        presetAmount ? String(Math.round(presetAmount * 100) / 100) : "",
      )
      setTried(false)
    }
  }

  const g = b.goals.find((x) => x.id === goal)
  const room = g ? g.target - g.saved : 0
  const n = parseAmount(amount)
  const amountError =
    validateAmount(amount) ??
    (n > b.balance
      ? `You only have ${peso(Math.max(0, b.balance))} available.`
      : g && n > room
        ? `Only ${peso(room)} left to reach this goal.`
        : undefined)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!g) return
    if (amountError) return amountRef.current?.focus()
    attempt(() => {
      const d = b.deposit(g.id, n, presetAmount !== undefined)
      if (!d) return
      const total = g.saved + d.amount
      show({
        message:
          total >= g.target
            ? `${g.name} is fully funded!`
            : `Saved ${peso(d.amount)} to ${g.name}`,
        detail: `${peso(total)} of ${peso(g.target)}`,
        onUndo: () => b.removeExpense(d.id),
      })
      onClose()
    })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Save to a goal"
      description={`Moves money from your ${peso(b.balance)} balance into savings.`}
      tint="#efe9fb"
      art={
        <>
          <Swatch color="#f4d5da" shape={2} className="inset-1" />
          <Art src={piggy} className="relative size-full" />
        </>
      }
      footer={
        <Button
          type="submit"
          form="dep-form"
          size="lg"
          className="w-full"
          disabled={!g}
        >
          Save to goal
        </Button>
      }
    >
      {openGoals.length === 0 ? (
        <p className="rounded-[22px] border-2 border-dashed border-ink/10 px-5 py-6 text-center text-[14px] text-ink-soft">
          Every goal is fully funded. Create a new goal first.
        </p>
      ) : (
        <form id="dep-form" noValidate onSubmit={submit} className="space-y-5">
          <ChipRadios
            name="dep-goal"
            legend="Which goal?"
            value={goal}
            onChange={setGoal}
            options={openGoals.map((x) => ({
              value: x.id,
              label: x.name,
              swatch: TINTS[x.tint].paint,
            }))}
          />
          <Field
            id="dep-amount"
            label="Amount"
            error={tried ? amountError : undefined}
            hint={g ? `${peso(room)} to go for ${g.name}.` : undefined}
          >
            <MoneyInput
              id="dep-amount"
              ref={amountRef}
              data-autofocus
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              invalid={tried && !!amountError}
              describedBy={
                tried && amountError ? "dep-amount-error" : "dep-amount-hint"
              }
            />
          </Field>
        </form>
      )}
    </Sheet>
  )
}
