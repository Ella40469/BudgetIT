import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp } from '../state/app'
import AccountButton from './AccountButton'
import { Art, Swatch } from './ui/Paint'

interface Props {
  eyebrow: string
  title: string
  image?: string
  /** Replaces the illustration on the right, e.g. a profile avatar */
  aside?: ReactNode
  tint: string
  blob: string
  children?: ReactNode
}

export default function ViewHeader({ eyebrow, title, image, aside, tint, blob, children }: Props) {
  const { go, tab } = useApp()
  return (
    <header className="grain relative overflow-hidden rounded-b-[36px] px-5 pb-6 pt-5 sm:pt-12" style={{ background: tint }}>
      <Swatch color={blob} shape={1} className="-right-8 top-10 h-40 w-44 opacity-80" />
      <div className="relative mb-1 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => go('home')}
          title="Back to the room (1)"
          className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-[13px] font-extrabold text-ink-soft transition hover:bg-white/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
        >
          <ArrowLeft aria-hidden className="size-4" /> Room
        </button>
        {tab !== 'profile' && <AccountButton />}
      </div>
      <div className="relative flex items-end gap-2">
        <div className="min-w-0 flex-1 pb-1">
          <p className="text-[11.5px] font-extrabold uppercase tracking-[.16em] text-ink-soft">{eyebrow}</p>
          <h1 className="mt-1 font-display text-[32px] font-semibold leading-[1.02] text-ink">{title}</h1>
          {children}
        </div>
        {aside ? <div className="shrink-0 pb-1">{aside}</div> : image && <Art src={image} className="-mb-3 -mr-3 size-[136px] shrink-0" />}
      </div>
    </header>
  )
}
