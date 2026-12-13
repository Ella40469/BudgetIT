export interface ToastInput {
  message: string
  detail?: string
  tone?: "success" | "info" | "error"
  onUndo?: () => void
}

export interface ToastItem extends ToastInput {
  id: number
  duration: number
}

export type PauseReason = "hover" | "focus"

interface Clock {
  now: () => number
  schedule: (callback: () => void, delay: number) => () => void
}

const browserClock: Clock = {
  now: () => Date.now(),
  schedule(callback, delay) {
    const timer = setTimeout(callback, delay)
    return () => clearTimeout(timer)
  },
}

const DURATION = 6000

/** Notification timing and action feedback, independent of React rendering. */
export class ToastStore {
  private state: { toast: ToastItem | null; paused: boolean } = {
    toast: null,
    paused: false,
  }
  private listeners = new Set<() => void>()
  private reasons = new Set<PauseReason>()
  private cancel?: () => void
  private remaining = DURATION
  private startedAt = 0
  private counter = 0
  private readonly clock: Clock

  constructor(clock: Clock = browserClock) {
    this.clock = clock
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.state

  private publish(toast: ToastItem | null, paused = this.reasons.size > 0) {
    this.state = { toast, paused }
    this.listeners.forEach((listener) => listener())
  }

  private arm() {
    this.startedAt = this.clock.now()
    this.cancel = this.clock.schedule(this.dismiss, this.remaining)
  }

  dismiss = () => {
    this.cancel?.()
    this.cancel = undefined
    this.reasons.clear()
    this.publish(null, false)
  }

  show = (input: ToastInput) => {
    this.cancel?.()
    this.cancel = undefined
    this.remaining = DURATION
    this.publish({
      tone: "success",
      ...input,
      id: ++this.counter,
      duration: DURATION,
    })
    if (!this.state.paused) this.arm()
  }

  setPaused = (reason: PauseReason, active: boolean) => {
    if (!this.state.toast) return
    const wasPaused = this.reasons.size > 0
    if (active) this.reasons.add(reason)
    else this.reasons.delete(reason)
    const paused = this.reasons.size > 0
    if (paused === wasPaused) return
    if (paused) {
      this.cancel?.()
      this.cancel = undefined
      this.remaining = Math.max(
        0,
        this.remaining - (this.clock.now() - this.startedAt),
      )
    } else this.arm()
    this.publish(this.state.toast, paused)
  }

  attempt = (action: () => void, message = "Change could not be saved") => {
    try {
      action()
      return true
    } catch (error) {
      this.show({
        message,
        detail: error instanceof Error ? error.message : "Please try again.",
        tone: "error",
      })
      return false
    }
  }

  undo = () => {
    const action = this.state.toast?.onUndo
    if (!action) return false
    if (this.attempt(action, "Could not undo change")) {
      this.show({
        message: "Undone",
        detail: "Everything is back the way it was.",
        tone: "info",
      })
    }
    // A failed Undo still consumes the keyboard shortcut.
    return true
  }

  stop = () => {
    this.cancel?.()
    this.cancel = undefined
  }
}
