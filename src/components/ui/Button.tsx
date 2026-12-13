import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "../../lib/format"
import Kbd from "./Kbd"

type Variant = "primary" | "secondary" | "ghost" | "danger"

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: "sm" | "md" | "lg"
  kbd?: string
  children: ReactNode
}

const base =
  "group relative inline-flex select-none items-center justify-center gap-2 font-extrabold transition active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"

const sizes = {
  sm: "h-9 rounded-xl px-3.5 text-[13px]",
  md: "h-12 rounded-2xl px-4 text-[15px]",
  lg: "h-14 rounded-2xl px-5 text-base",
}

const variants: Record<Variant, string> = {
  primary: "text-white",
  danger: "text-white",
  secondary: "bg-white/80 text-ink ring-1 ring-ink/12 hover:bg-white",
  ghost: "text-plum hover:bg-plum/8",
}

export default function Button({
  variant = "primary",
  size = "md",
  kbd,
  className,
  children,
  type = "button",
  ...rest
}: Props) {
  const painted = variant === "primary" || variant === "danger"
  return (
    <button
      type={type}
      className={cx(base, sizes[size], variants[variant], className)}
      {...rest}
    >
      {painted && (
        <span
          aria-hidden
          className={cx(
            "absolute inset-0 rounded-[inherit] paint-edge transition-colors",
            variant === "primary"
              ? "bg-plum group-hover:bg-plum-deep"
              : "bg-clay group-hover:bg-[#93394d]",
          )}
        />
      )}
      <span className="relative inline-flex items-center gap-2">
        {children}
        {kbd && <Kbd tone={painted ? "dark" : "light"}>{kbd}</Kbd>}
      </span>
    </button>
  )
}
