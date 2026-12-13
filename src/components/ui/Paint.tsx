import type { CSSProperties } from 'react'
import { cx } from '../../lib/format'

/** SVG filters that give flat shapes a hand-painted gouache edge + dry-brush texture */
export function GouacheDefs() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        <filter id="gouache-edge" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="7" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="3" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.55 0 0 0 1.2" result="dry" />
          <feComposite in="shape" in2="dry" operator="in" />
        </filter>
        <filter id="gouache-soft" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="11" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  )
}

const SHAPES = [
  '58% 42% 55% 45% / 48% 55% 45% 52%',
  '42% 58% 46% 54% / 55% 45% 55% 45%',
  '50% 50% 38% 62% / 62% 40% 60% 38%',
  '62% 38% 52% 48% / 44% 58% 42% 56%',
]

/** An organic blob of paint, used behind illustrations and active states */
export function Swatch({ color, shape = 0, className, style }: { color: string; shape?: number; className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      className={cx('pointer-events-none absolute paint-edge', className)}
      style={{ background: color, borderRadius: SHAPES[shape % SHAPES.length], ...style }}
    />
  )
}

export function PaintBar({
  value,
  max,
  color,
  track = 'rgba(53,44,75,.09)',
  height = 10,
  label,
}: {
  value: number
  max: number
  color: string
  track?: string
  height?: number
  label: string
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(Math.min(Math.max(value, 0), max))}
      className="relative w-full"
      style={{ height }}
    >
      <span aria-hidden className="absolute inset-0 rounded-full paint-soft" style={{ background: track }} />
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-full paint-edge transition-[width] duration-700 ease-out"
        style={{ width: `${pct > 0 ? Math.max(pct, 4) : 0}%`, background: color }}
      />
    </div>
  )
}

/** Provided illustration rendered so its white paper melts into the tinted surface */
export function Art({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cx('pointer-events-none select-none object-contain mix-blend-multiply', className)}
      style={style}
    />
  )
}

export function BrushUnderline({ color = '#c8b6ff', className }: { color?: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 14" preserveAspectRatio="none" className={cx('pointer-events-none', className)}>
      <path d="M3 9 C 40 3, 80 12, 120 6 S 180 4, 197 8" stroke={color} strokeWidth="7" strokeLinecap="round" fill="none" className="paint-edge" />
    </svg>
  )
}
