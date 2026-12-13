import type { Entry } from "../../components/EntryRow.tsx"
import type { Allowance, Category, Expense, Source } from "../types.ts"

export type HistoryFilter = "all" | "spent" | "allowance" | "saved"

export function sortEntries(
  expenses: Expense[],
  allowances: Allowance[],
): Entry[] {
  return [
    ...expenses.map((item) => ({ kind: "expense" as const, item })),
    ...allowances.map((item) => ({ kind: "allowance" as const, item })),
  ].sort(
    (a, b) =>
      b.item.date.localeCompare(a.item.date) ||
      b.item.createdAt.localeCompare(a.item.createdAt),
  )
}

export function filterEntries(
  entries: Entry[],
  filter: HistoryFilter,
  query: string,
  categories: Record<Category, { label: string }>,
  sources: Record<Source, { label: string }>,
) {
  const needle = query.trim().toLowerCase()
  return entries.filter((entry) => {
    if (filter === "spent" && (entry.kind !== "expense" || entry.item.goalId))
      return false
    if (filter === "allowance" && entry.kind !== "allowance") return false
    if (filter === "saved" && (entry.kind !== "expense" || !entry.item.goalId))
      return false
    if (!needle) return true
    const haystack =
      entry.kind === "expense"
        ? `${entry.item.description} ${categories[entry.item.category].label}`
        : `${entry.item.note ?? ""} ${sources[entry.item.source].label} allowance`
    return haystack.toLowerCase().includes(needle)
  })
}

export function groupEntries(entries: Entry[]): Array<[string, Entry[]]> {
  const groups = new Map<string, Entry[]>()
  for (const entry of entries) {
    const group = groups.get(entry.item.date)
    if (group) group.push(entry)
    else groups.set(entry.item.date, [entry])
  }
  return [...groups.entries()]
}
