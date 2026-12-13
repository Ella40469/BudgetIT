import assert from "node:assert/strict"
import test from "node:test"
import {
  filterEntries,
  groupEntries,
  sortEntries,
  type HistoryFilter,
} from "../../src/lib/budget/history.ts"
import type { Allowance, Category, Expense, Source } from "../../src/lib/types.ts"

const categories: Record<Category, { label: string }> = {
  Food: { label: "Food" },
  Transport: { label: "Transport" },
  Load: { label: "Load & data" },
  Supplies: { label: "Supplies" },
  Ambag: { label: "Project ambag" },
  Leisure: { label: "Leisure" },
  Others: { label: "Others" },
}
const sources: Record<Source, { label: string }> = {
  Parents: { label: "Parents" },
  "Part-time": { label: "Part-time" },
  Scholarship: { label: "Scholarship" },
  Sideline: { label: "Sideline" },
  Relatives: { label: "Relatives" },
  Others: { label: "Others" },
}
const expenses: Expense[] = [
  {
    id: "food",
    amount: 85,
    category: "Food",
    description: "Lunch",
    date: "2026-11-18",
    isNeeds: true,
    createdAt: "2026-11-18T09:00:00.000Z",
  },
  {
    id: "saved",
    amount: 50,
    category: "Others",
    description: "Saved to books",
    date: "2026-11-18",
    isNeeds: true,
    goalId: "books",
    createdAt: "2026-11-18T10:00:00.000Z",
  },
  {
    id: "load",
    amount: 20,
    category: "Load",
    description: "GIGA20",
    date: "2026-11-17",
    isNeeds: true,
    createdAt: "2026-11-17T08:00:00.000Z",
  },
]
const allowances: Allowance[] = [
  {
    id: "income",
    amount: 1500,
    source: "Parents",
    note: "Weekly baon",
    date: "2026-11-18",
    createdAt: "2026-11-18T08:00:00.000Z",
  },
]

test("sorts by date then creation time without changing source arrays", () => {
  const before = structuredClone({ expenses, allowances })
  assert.deepStrictEqual(
    sortEntries(expenses, allowances).map((entry) => entry.item.id),
    ["saved", "food", "income", "load"],
  )
  assert.deepStrictEqual({ expenses, allowances }, before)
})

for (const [filter, ids] of Object.entries({
  all: ["saved", "food", "income", "load"],
  spent: ["food", "load"],
  allowance: ["income"],
  saved: ["saved"],
})) {
  test(`history filter ${filter} retains original meaning`, () => {
    assert.deepStrictEqual(
      filterEntries(
        sortEntries(expenses, allowances),
        filter as HistoryFilter,
        "",
        categories,
        sources,
      ).map((entry) => entry.item.id),
      ids,
    )
  })
}

for (const [query, expected] of [
  [" LUNCH ", ["food"]],
  ["data", ["load"]],
  ["parents", ["income"]],
  ["baon", ["income"]],
  ["allowance", ["income"]],
  ["books", ["saved"]],
  ["missing", []],
] as const) {
  test(`searches labels and descriptions: ${query}`, () => {
    assert.deepStrictEqual(
      filterEntries(
        sortEntries(expenses, allowances),
        "all",
        query,
        categories,
        sources,
      ).map((entry) => entry.item.id),
      expected,
    )
  })
}

test("groups preserve date and entry order, including many entries on one day", () => {
  const many = Array.from({ length: 10000 }, (_, i) => ({
    ...expenses[0],
    id: String(i),
  }))
  const entries = sortEntries(many, allowances)
  const before = [...entries]
  const groups = groupEntries(entries)
  assert.equal(groups.length, 1)
  assert.equal(groups[0][0], "2026-11-18")
  assert.deepStrictEqual(groups[0][1], entries)
  assert.deepStrictEqual(entries, before)
})

test("grouping empty entries returns no groups", () => {
  assert.deepStrictEqual(groupEntries([]), [])
})
