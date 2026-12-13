import { CircleAlert, CircleCheck, Info, Undo2, X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useRef } from "react"
import { undoKeyLabel } from "../lib/format"
import { useToast } from "../state/toast"
import Kbd from "./ui/Kbd"

export default function ToastViewport() {
  const { toast, paused, dismiss, undo, setPaused } = useToast()
  const viewport = useRef<HTMLDivElement>(null)
  const toastId = toast?.id
  useEffect(() => {
    if (toastId === undefined) return
    setPaused("hover", viewport.current?.matches(":hover") ?? false)
    setPaused(
      "focus",
      viewport.current?.contains(document.activeElement) ?? false,
    )
  }, [toastId, setPaused])
  const Icon =
    toast?.tone === "error"
      ? CircleAlert
      : toast?.tone === "info"
        ? Info
        : CircleCheck
  const iconColor =
    toast?.tone === "error"
      ? "text-[#f3a7b5]"
      : toast?.tone === "info"
        ? "text-periwinkle"
        : "text-[#a9d3b4]"

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none absolute inset-x-3 bottom-[116px] z-[60] flex justify-center sm:bottom-[126px]"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key="toast"
            ref={viewport}
            role={toast.tone === "error" ? "alert" : "status"}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onMouseEnter={() => setPaused("hover", true)}
            onMouseLeave={() => setPaused("hover", false)}
            onFocus={() => setPaused("focus", true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setPaused("focus", false)
            }}
            className="pointer-events-auto relative flex w-full items-center gap-3 overflow-hidden rounded-[22px] bg-ink py-3 pl-4 pr-2 text-paper shadow-[0_18px_40px_-14px_rgba(42,33,64,.7)]"
          >
            <Icon aria-hidden className={`size-5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-extrabold">
                {toast.message}
              </p>
              {toast.detail && (
                <p className="truncate text-[12.5px] text-paper/70">
                  {toast.detail}
                </p>
              )}
            </div>
            {toast.onUndo && (
              <button
                type="button"
                onClick={undo}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-periwinkle px-3 text-[13.5px] font-extrabold text-ink transition hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <Undo2 aria-hidden className="size-4" />
                Undo
                <Kbd className="!bg-ink/10 !text-ink !ring-ink/15">
                  {undoKeyLabel}
                </Kbd>
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-paper/70 transition hover:bg-white/10 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              <X aria-hidden className="size-4" />
            </button>
            <span
              aria-hidden
              key={toast.id}
              className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-periwinkle/80"
              style={{
                animation: `toast-progress ${toast.duration}ms linear forwards`,
                animationPlayState: paused ? "paused" : "running",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
