import type { ReactNode } from 'react'
import { Swatch } from './Paint'

const initials = (name: string) => {
  const words = name.replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?'
}

/** A painted blob with the person's photo, initials or an icon */
export default function Avatar({
  name,
  src,
  size = 36,
  tone = '#cdbdff',
  shape = 0,
  icon,
}: {
  name: string
  src?: string
  size?: number
  tone?: string
  shape?: number
  icon?: ReactNode
}) {
  return (
    <span aria-hidden className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <Swatch color={tone} shape={shape} className="inset-0" />
      {src ? (
        <img src={src} alt="" className="relative size-[86%] rounded-full object-cover" />
      ) : (
        icon ?? (
          <span className="relative font-display font-semibold leading-none text-ink" style={{ fontSize: Math.round(size * 0.4) }}>
            {initials(name)}
          </span>
        )
      )}
    </span>
  )
}
