import { useRef, useState, type FormEvent } from "react"
import piggy from "../../assets/piggy-cut.webp"
import { SOURCES } from "../../lib/meta"
import { parseAmount, peso, todayStr, validateAmount } from "../../lib/format"
import type { Source } from "../../lib/types"
import { useBudget } from "../../state/budget"
import { useToast } from "../../state/toast"
import Button from "../ui/Button"
import { ChipRadios, Field, MoneyInput, TextInput } from "../ui/Field"
import { Art, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

const PRESETS = [500, 1000, 1500, 2000]

export default function AllowanceSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const b = useBudget()
  const { show, attempt } = useToast()
  const [amount, setAmount] = useState("")
  const [source, setSource] = useState<Source>("Parents")
  const [date, setDate] = useState(todayStr())
  const [note, setNote] = useState("")
  const [tried, setTried] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLInputElement>(null)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setAmount("")
      setSource("Parents")
      setDate(todayStr())
      setNote("")
      setTried(false)
    }
  }

  const n = parseAmount(amount)
  const amountError = validateAmount(amount)
  const dateError = !date
    ? "Pick a date."
    : date > todayStr()
      ? "Dates in the future aren't allowed."
      : undefined
  const noteError =
    note.trim().length > 60 ? "Keep the note under 60 characters." : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (amountError) return amountRef.current?.focus()
    if (dateError) return dateRef.current?.focus()
    if (noteError) return noteRef.current?.focus()
    attempt(() => {
      const created = b.addAllowance({
        amount: n,
        source,
        date,
        note: note.trim() || undefined,
      })
      show({
        message: `Added ${peso(n)} allowance`,
        detail: `New balance ${peso(b.balance + n)}`,
        onUndo: () => b.removeAllowance(created.id),
      })
      onClose()
    })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add allowance"
      description={`Current balance ${peso(b.balance)}`}
      tint="#efe9fb"
      art={
        <>
          <Swatch color="#f4d5da" shape={2} className="inset-1" />
          <Art src={piggy} className="relative size-full" />
        </>
      }
      footer={
        <Button type="submit" form="allow-form" size="lg" className="w-full">
          Add to balance
        </Button>
      }
    >
      <form id="allow-form" noValidate onSubmit={submit} className="space-y-5">
        <Field
          id="al-amount"
          label="Amount received"
          error={tried ? amountError : undefined}
        >
          <MoneyInput
            id="al-amount"
            ref={amountRef}
            data-autofocus
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            invalid={tried && !!amountError}
            describedBy={tried && amountError ? "al-amount-error" : undefined}
          />
          <div className="mt-2 flex gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(String(p))}
                className="h-8 flex-1 rounded-full bg-paper-2 text-[12.5px] font-extrabold text-ink-soft ring-1 ring-ink/10 transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
              >
                ₱{p.toLocaleString()}
              </button>
            ))}
          </div>
        </Field>
        <ChipRadios
          name="al-source"
          legend="From"
          value={source}
          onChange={setSource}
          options={(Object.keys(SOURCES) as Source[]).map((s) => ({
            value: s,
            label: SOURCES[s].label,
            icon: SOURCES[s].icon,
          }))}
        />
        <Field
          id="al-date"
          label="Date received"
          error={tried ? dateError : undefined}
        >
          <TextInput
            id="al-date"
            ref={dateRef}
            type="date"
            max={todayStr()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            invalid={tried && !!dateError}
            describedBy={tried && dateError ? "al-date-error" : undefined}
          />
        </Field>
        <Field
          id="al-note"
          label="Note"
          optional
          error={tried ? noteError : undefined}
        >
          <TextInput
            id="al-note"
            ref={noteRef}
            placeholder="e.g. Weekly baon"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            invalid={tried && !!noteError}
            describedBy={tried && noteError ? "al-note-error" : undefined}
          />
        </Field>
      </form>
    </Sheet>
  )
}
