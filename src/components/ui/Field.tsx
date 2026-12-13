import { CircleAlert, type LucideIcon } from "lucide-react"
import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react"
import { cx } from "../../lib/format"

const labelCls = "mb-1.5 block text-[13px] font-extrabold text-ink"

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-[13px] font-bold leading-snug text-clay"
    >
      <CircleAlert aria-hidden className="mt-px size-4 shrink-0" />
      {children}
    </p>
  )
}

interface FieldProps {
  id: string
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  children: ReactNode
}

export function Field({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
        {optional && (
          <span className="ml-1 font-semibold text-ink-faint">(optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] text-ink-soft">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

const inputCls = (invalid?: boolean) =>
  cx(
    "h-12 w-full rounded-2xl bg-white px-4 text-[15px] font-semibold text-ink placeholder:font-medium placeholder:text-ink-faint ring-1 transition focus:outline-none focus:ring-2",
    invalid ? "ring-clay/70 focus:ring-clay" : "ring-ink/12 focus:ring-plum",
  )

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean
  describedBy?: string
}

export const TextInput = forwardRef<HTMLInputElement, InputProps>(
  function TextInput({ invalid, describedBy, className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cx(inputCls(invalid), className)}
        {...rest}
      />
    )
  },
)

export const MoneyInput = forwardRef<HTMLInputElement, InputProps>(
  function MoneyInput({ invalid, describedBy, className, ...rest }, ref) {
    return (
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-xl font-semibold text-ink-faint"
        >
          ₱
        </span>
        <input
          ref={ref}
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx(
            inputCls(invalid),
            "h-14 pl-10 font-display text-2xl font-semibold tabular-nums",
            className,
          )}
          {...rest}
        />
      </div>
    )
  },
)

export interface ChipOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  swatch?: string
}

export function ChipRadios<T extends string>({
  name,
  legend,
  value,
  onChange,
  options,
  grid,
}: {
  name: string
  legend: string
  value: T
  onChange: (v: T) => void
  options: ChipOption<T>[]
  grid?: boolean
}) {
  return (
    <fieldset>
      <legend className={labelCls}>{legend}</legend>
      <div className={grid ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
        {options.map((o) => {
          const Icon = o.icon
          return (
            <label key={o.value} className="relative cursor-pointer">
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
                className="peer sr-only"
              />
              <span
                className={cx(
                  "flex h-10 items-center gap-2 rounded-full bg-white px-3.5 text-[13.5px] font-bold text-ink-soft ring-1 ring-ink/12 transition",
                  "hover:ring-ink/25 peer-checked:bg-ink peer-checked:text-paper peer-checked:ring-ink",
                  "peer-focus-visible:ring-2 peer-focus-visible:ring-plum peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-paper",
                  grid && "w-full",
                )}
              >
                {o.swatch && (
                  <span
                    aria-hidden
                    className="size-4 rounded-full paint-edge"
                    style={{ background: o.swatch }}
                  />
                )}
                {Icon && <Icon aria-hidden className="size-4" />}
                {o.label}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
