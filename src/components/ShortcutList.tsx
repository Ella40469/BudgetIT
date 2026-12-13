import { SHORTCUTS } from "../lib/meta"

export default function ShortcutList({ dense }: { dense?: boolean }) {
  return (
    <ul className={dense ? "space-y-2" : "divide-y divide-ink/6"}>
      {SHORTCUTS.map((s) => (
        <li
          key={s.label}
          className={`flex items-center justify-between gap-3 ${
            dense ? "" : "py-2.5"
          }`}
        >
          <span className="text-[14px] font-semibold text-ink">{s.label}</span>
          <span className="flex gap-1">
            {s.keys.map((k) => (
              <kbd
                key={k}
                className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-white px-2 text-[12px] font-extrabold text-ink-soft shadow-[0_2px_0_rgba(53,44,75,.12)] ring-1 ring-ink/10"
              >
                {k}
              </kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
  )
}
