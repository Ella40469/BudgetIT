export const cx = (...c: Array<string | false | null | undefined>) =>
  c.filter(Boolean).join(" ")

export const peso = (n: number) =>
  (n < 0 ? "−" : "") +
  "₱" +
  Math.abs(n).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export const pesoShort = (n: number) =>
  (n < 0 ? "−" : "") + "₱" + Math.round(Math.abs(n)).toLocaleString("en-PH")

export const toStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export const todayStr = () => toStr(new Date())

export const fromStr = (s: string) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export const addDays = (s: string, n: number) => {
  const d = fromStr(s)
  d.setDate(d.getDate() + n)
  return toStr(d)
}

export const diffDays = (from: string, to: string) =>
  Math.round((fromStr(to).getTime() - fromStr(from).getTime()) / 86400000)

/** Monday of the week containing `s` */
export const mondayOf = (s: string) =>
  addDays(s, -((fromStr(s).getDay() + 6) % 7))

export const fmtDate = (
  s: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => fromStr(s).toLocaleDateString("en-US", opts)

export const relDay = (s: string) => {
  const t = todayStr()
  if (s === t) return "Today"
  if (s === addDays(t, -1)) return "Yesterday"
  return fmtDate(s, { weekday: "short", month: "short", day: "numeric" })
}

export const uid = (p: string) =>
  `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const parseAmount = (raw: string) => Number(raw.replace(/[,₱\s]/g, ""))

/** Returns a short, specific error message, or undefined when the amount is valid */
export const validateAmount = (raw: string, options: { allowZero?: boolean; max?: number } = {}): string | undefined => {
  const v = raw.trim().replace(/[₱\s]/g, "")
  if (!v) return "Enter an amount."
  // "85,50" is a decimal comma, not 8,550
  if (/^\d+,\d{1,2}$/.test(v)) return "Use a period for decimals, like 85.50."
  // digits only, or commas used as proper thousands separators (1,234 or 1,234,567.50)
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(v)) {
    return /\.\d{3,}/.test(v)
      ? "Use up to 2 decimal places."
      : "Use numbers only, like 120 or 85.50."
  }
  const n = parseAmount(v)
  if (!Number.isFinite(n)) return "Enter a valid amount."
  if (n < 0 || (!options.allowZero && n === 0)) return "Amount must be more than ₱0."
  if (n > (options.max ?? 1_000_000)) return "Keep it under ₱1,000,000."
  return undefined
}

export const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
export const undoKeyLabel = isMac ? "⌘Z" : "Ctrl Z"
