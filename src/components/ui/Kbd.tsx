import { cx } from '../../lib/format'

/** Keyboard hint; hidden on touch-first devices where it would just be noise */
export default function Kbd({ children, tone = 'light', className }: { children: string; tone?: 'light' | 'dark'; className?: string }) {
  return (
    <kbd
      className={cx(
        'hidden fine:inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 font-sans text-[11px] font-extrabold leading-none',
        tone === 'dark' ? 'bg-white/20 text-white ring-1 ring-white/25' : 'bg-ink/[.06] text-ink-soft ring-1 ring-ink/10',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
