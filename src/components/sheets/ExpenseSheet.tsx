import { useRef, useState, type FormEvent } from "react"
import notebook from "../../assets/notebook-cut.webp"
import { CATEGORIES } from "../../lib/meta"
import {
  cx,
  parseAmount,
  peso,
  todayStr,
  validateAmount,
} from "../../lib/format"
import type { Category } from "../../lib/types"
import { useBudget } from "../../state/budget"
import { useToast } from "../../state/toast"
import Button from "../ui/Button"
import { ChipRadios, Field, MoneyInput, TextInput } from "../ui/Field"
import { Art, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

const QUICK: Array<{
  label: string
  category: Category
  isNeeds: boolean
  amount: number
}> = [
  { label: "Jeepney fare", category: "Transport", isNeeds: true, amount: 26 },
  { label: "Cafeteria lunch", category: "Food", isNeeds: true, amount: 85 },
  { label: "Photocopy", category: "Supplies", isNeeds: true, amount: 20 },
  { label: "Milk tea", category: "Leisure", isNeeds: false, amount: 120 },
  { label: "Load promo", category: "Load", isNeeds: true, amount: 50 },
]

interface Props {
  open: boolean
  onClose: () => void
  preset?: { description: string; amount: number }
}

export default function ExpenseSheet({ open, onClose, preset }: Props) {
  const b = useBudget()
  const { show, attempt } = useToast()
  const [amount, setAmount] = useState(
    preset?.amount ? String(preset.amount) : "",
  )
  const [description, setDescription] = useState(preset?.description ?? "")
  const [category, setCategory] = useState<Category>("Food")
  const [isNeeds, setIsNeeds] = useState(true)
  const [date, setDate] = useState(todayStr())
  const [tried, setTried] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const descRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setAmount(preset?.amount ? String(preset.amount) : "")
      setDescription(preset?.description ?? "")
      setCategory("Food")
      setIsNeeds(true)
      setDate(todayStr())
      setTried(false)
    }
  }

  const n = parseAmount(amount)
  const amountError =
    validateAmount(amount) ??
    (n > b.balance
      ? `That's ${peso(n - b.balance)} more than your ${peso(Math.max(0, b.balance))} balance.`
      : undefined)
  const descError = !description.trim()
    ? 'Add a short description, like "Jeepney fare".'
    : description.trim().length > 60
      ? "Keep it under 60 characters."
      : undefined
  const dateError = !date
    ? "Pick a date."
    : date > todayStr()
      ? "Expenses can't be in the future."
      : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (amountError) return amountRef.current?.focus()
    if (descError) return descRef.current?.focus()
    if (dateError) return dateRef.current?.focus()
    attempt(() => {
      const created = b.addExpense({
        amount: n,
        description: description.trim(),
        category,
        isNeeds,
        date,
      })
      show({
        message: `Logged ${peso(n)}`,
        detail: `${description.trim()} · ${peso(b.balance - n)} left`,
        onUndo: () => b.removeExpense(created.id),
      })
      onClose()
    })
  }

  const after = b.balance - (validateAmount(amount) ? 0 : n)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log an expense"
      description="Jot it down while you remember."
      tint="#fcebe1"
      art={
        <>
          <Swatch color="#f6d3c2" className="inset-1" />
          <Art src={notebook} className="relative size-full" />
        </>
      }
      footer={
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-2xl bg-paper-2 px-4 py-2.5 text-[13px]">
            <span className="text-ink-soft">Balance after</span>
            <span
              className={cx(
                "font-display text-[16px] font-semibold tabular-nums",
                after < 0 ? "text-clay" : "text-ink",
              )}
            >
              {peso(after)}
              <span className="ml-1.5 font-sans text-[12px] font-bold text-ink-soft">
                · {peso(Math.max(0, after) / b.daysLeft)}/day
              </span>
            </span>
          </div>
          <Button
            type="submit"
            form="expense-form"
            size="lg"
            className="w-full"
          >
            Log expense
          </Button>
        </div>
      }
    >
      <form
        id="expense-form"
        noValidate
        onSubmit={submit}
        className="space-y-5"
      >
        <Field
          id="exp-amount"
          label="Amount"
          error={tried ? amountError : undefined}
        >
          <MoneyInput
            id="exp-amount"
            ref={amountRef}
            data-autofocus
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            invalid={tried && !!amountError}
            describedBy={tried && amountError ? "exp-amount-error" : undefined}
          />
        </Field>

        <Field
          id="exp-desc"
          label="What was it for?"
          error={tried ? descError : undefined}
        >
          <TextInput
            id="exp-desc"
            ref={descRef}
            placeholder="e.g. Jeepney to campus"
            maxLength={60}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            invalid={tried && !!descError}
            describedBy={tried && descError ? "exp-desc-error" : undefined}
          />
          <div className="scrollbar-none -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
            {QUICK.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setDescription(q.label)
                  setCategory(q.category)
                  setIsNeeds(q.isNeeds)
                  if (!amount) setAmount(String(q.amount))
                }}
                className="h-8 shrink-0 rounded-full bg-peach-soft px-3 text-[12.5px] font-bold text-ink-soft ring-1 ring-[#e8b9a3]/60 transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
              >
                {q.label}
              </button>
            ))}
          </div>
        </Field>

        <ChipRadios
          name="exp-category"
          legend="Category"
          value={category}
          onChange={setCategory}
          options={(Object.keys(CATEGORIES) as Category[]).map((c) => ({
            value: c,
            label: CATEGORIES[c].label,
            icon: CATEGORIES[c].icon,
          }))}
        />

        <ChipRadios
          name="exp-needs"
          legend="Was it a need or a want?"
          value={isNeeds ? "need" : "want"}
          onChange={(v) => setIsNeeds(v === "need")}
          grid
          options={[
            { value: "need", label: "Need", swatch: "#8fb39a" },
            { value: "want", label: "Want", swatch: "#d9909f" },
          ]}
        />

        <Field id="exp-date" label="Date" error={tried ? dateError : undefined}>
          <TextInput
            id="exp-date"
            ref={dateRef}
            type="date"
            max={todayStr()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            invalid={tried && !!dateError}
            describedBy={tried && dateError ? "exp-date-error" : undefined}
          />
        </Field>
      </form>
    </Sheet>
  )
}
