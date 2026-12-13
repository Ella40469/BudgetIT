import { PiggyBank, Trash, type LucideIcon } from 'lucide-react'
import { CATEGORIES, SOURCES } from '../lib/meta'
import { cx, peso, relDay } from '../lib/format'
import type { Allowance, Expense } from '../lib/types'

export type Entry = { kind: 'expense'; item: Expense } | { kind: 'allowance'; item: Allowance }

function describe(entry: Entry): { Icon: LucideIcon; title: string; meta: string; amount: string; color: string; soft: string; amountCls: string } {
  if (entry.kind === 'allowance') {
    const a = entry.item
    const s = SOURCES[a.source]
    return { Icon: s.icon, title: a.note || `${s.label} allowance`, meta: `Allowance · ${s.label}`, amount: `+${peso(a.amount)}`, color: '#5f8a6e', soft: '#e3eee4', amountCls: 'text-sage' }
  }
  const e = entry.item
  if (e.goalId) {
    return { Icon: PiggyBank, title: e.description, meta: 'Saved to goal', amount: peso(e.amount), color: '#5e5190', soft: '#ece6fa', amountCls: 'text-plum' }
  }
  const c = CATEGORIES[e.category]
  return { Icon: c.icon, title: e.description, meta: `${c.label}${e.isNeeds ? '' : ' · Want'}`, amount: `−${peso(e.amount)}`, color: c.color, soft: c.soft, amountCls: 'text-ink' }
}

export default function EntryRow({ entry, onDelete, showDate = true }: { entry: Entry; onDelete?: () => void; showDate?: boolean }) {
  const { Icon, title, meta, amount, color, soft, amountCls } = describe(entry)
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="relative flex size-11 shrink-0 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-[14px] paint-edge" style={{ background: soft }} />
        <Icon aria-hidden className="relative size-[19px]" style={{ color }} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-bold text-ink">{title}</p>
        <p className="truncate text-[12.5px] text-ink-soft">
          {meta}
          {showDate && ` · ${relDay(entry.item.date)}`}
        </p>
      </div>
      <span className={cx('shrink-0 font-display text-[15px] font-semibold tabular-nums', amountCls)}>{amount}</span>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${title}`}
          title="Delete (you can undo)"
          className="-mr-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-clay-soft hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
        >
          <Trash aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}
