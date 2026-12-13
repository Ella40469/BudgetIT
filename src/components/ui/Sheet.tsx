import { X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useId, useRef, type ReactNode } from "react"
import { cx } from "../../lib/format"
import Kbd from "./Kbd"
import { isTopModal, popModal, pushModal } from "./modalStack"

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  art?: ReactNode
  tint?: string
  children?: ReactNode
  footer?: ReactNode
  variant?: "sheet" | "center"
  role?: "dialog" | "alertdialog"
}

export default function Sheet(props: SheetProps) {
  return (
    <AnimatePresence>{props.open && <SheetPanel {...props} />}</AnimatePresence>
  )
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

function SheetPanel({
  onClose,
  title,
  description,
  art,
  tint = "#efe9fb",
  children,
  footer,
  variant = "sheet",
  role = "dialog",
}: SheetProps) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    pushModal(id)
    const raf = requestAnimationFrame(() => {
      const el = panel.current
      if (!el) return
      const target =
        el.querySelector<HTMLElement>("[data-autofocus]") ??
        el.querySelector<HTMLElement>(FOCUSABLE) ??
        el
      target.focus({ preventScroll: true })
    })
    const onKey = (e: KeyboardEvent) => {
      if (!isTopModal(id)) return
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        onCloseRef.current()
      } else if (e.key === "Tab" && panel.current) {
        // Keep keyboard focus inside the dialog
        const items = [
          ...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE),
        ].filter((n) => n.offsetParent !== null)
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener("keydown", onKey)
      const wasTopModal = isTopModal(id)
      popModal(id)
      // An outgoing sheet must not steal focus from the dialog that replaced it.
      if (wasTopModal && previous && document.contains(previous))
        previous.focus({ preventScroll: true })
    }
  }, [id])

  const center = variant === "center"

  return (
    <motion.div
      className={cx(
        "absolute inset-0 z-50 flex justify-center",
        center ? "items-center p-6" : "items-end",
      )}
    >
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-[#2a2140]/45 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={() => onCloseRef.current()}
      />
      <motion.div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={description ? `${id}-desc` : undefined}
        tabIndex={-1}
        className={cx(
          "relative flex w-full flex-col overflow-hidden bg-paper shadow-[0_-20px_60px_-20px_rgba(42,33,64,.5)] focus:outline-none",
          center
            ? "max-w-[340px] rounded-[30px]"
            : "max-h-[92%] rounded-t-[32px]",
        )}
        initial={center ? { opacity: 0, scale: 0.94 } : { y: "100%" }}
        animate={center ? { opacity: 1, scale: 1 } : { y: 0 }}
        exit={center ? { opacity: 0, scale: 0.96 } : { y: "100%" }}
        transition={
          center
            ? { duration: 0.18 }
            : { type: "spring", damping: 32, stiffness: 340 }
        }
      >
        <header
          className="grain relative shrink-0 overflow-hidden px-5 pb-4 pt-3"
          style={{ background: tint }}
        >
          {!center && (
            <span
              aria-hidden
              className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-ink/15"
            />
          )}
          <div className="flex items-start gap-3">
            {art && (
              <div className="relative -my-1 size-[76px] shrink-0">{art}</div>
            )}
            <div className="min-w-0 flex-1 pt-1">
              <h2
                id={`${id}-title`}
                className="font-display text-[23px] font-semibold leading-tight text-ink"
              >
                {title}
              </h2>
              {description && (
                <p
                  id={`${id}-desc`}
                  className="mt-1 text-[13.5px] leading-snug text-ink-soft"
                >
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onCloseRef.current()}
              aria-label="Close (Esc)"
              title="Close (Esc)"
              className="-mr-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/70 px-2.5 text-ink-soft ring-1 ring-ink/10 transition hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
            >
              <Kbd className="!h-[18px] !bg-transparent !px-0 !ring-0">Esc</Kbd>
              <X aria-hidden className="size-4" />
            </button>
          </div>
        </header>
        {children && (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            {children}
          </div>
        )}
        {footer && (
          <div className="shrink-0 border-t border-ink/8 bg-paper px-5 pb-6 pt-3">
            {footer}
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
