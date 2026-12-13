import { Plus, Settings2, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp } from '../state/app'
import Kbd from './ui/Kbd'

/** Floating action dock resting on the scene, like Bujji's: two quiet actions and one big "+" */
export default function Dock() {
  const { open } = useApp()
  return (
    <nav aria-label="Quick actions" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-5 pb-[max(env(safe-area-inset-bottom),14px)] sm:pb-6">
      <div className="grain pointer-events-auto relative mx-auto flex h-[66px] max-w-[360px] items-center justify-between rounded-full bg-[#fbf6ee]/95 px-7 shadow-[0_14px_30px_-14px_rgba(42,33,64,.6)] ring-1 ring-[#e7dccb] backdrop-blur">
        <DockItem label="Allowance" kbd="A" onClick={() => open({ type: 'allowance' })}>
          <Wallet aria-hidden className="size-[21px]" />
        </DockItem>

        <button
          type="button"
          onClick={() => open({ type: 'expense' })}
          aria-label="Log an expense (E)"
          title="Log an expense (E)"
          className="group absolute left-1/2 top-0 flex size-[68px] -translate-x-1/2 -translate-y-[38%] items-center justify-center rounded-full focus-visible:outline-none"
        >
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-plum shadow-[0_10px_20px_-8px_rgba(79,67,125,.85)] ring-4 ring-[#fbf6ee] paint-edge transition group-hover:bg-plum-deep group-active:scale-95"
          />
          <span aria-hidden className="absolute -inset-1.5 rounded-full ring-2 ring-transparent transition group-focus-visible:ring-plum" />
          <Plus aria-hidden className="relative size-8 text-white" strokeWidth={2.8} />
        </button>

        <DockItem label="Settings" onClick={() => open({ type: 'settings' })}>
          <Settings2 aria-hidden className="size-[21px]" />
        </DockItem>
      </div>
    </nav>
  )
}

function DockItem({ label, kbd, onClick, children }: { label: string; kbd?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={kbd ? `${label} (${kbd})` : label}
      className="flex min-w-16 flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-[12px] font-extrabold text-ink-soft transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
    >
      {children}
      <span className="flex items-center gap-1">
        {label}
        {kbd && <Kbd className="!h-4 !min-w-4 !px-1 !text-[10px]">{kbd}</Kbd>}
      </span>
    </button>
  )
}
