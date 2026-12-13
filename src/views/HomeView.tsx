import { Keyboard, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import catCut from '../assets/cat-cut.webp'
import frameCut from '../assets/frame-cut.webp'
import laptopCut from '../assets/laptop-cut.webp'
import notebookCut from '../assets/notebook-cut.webp'
import piggyCut from '../assets/piggy-cut.webp'
import room from '../assets/room.webp'
import AccountButton from '../components/AccountButton'
import Kbd from '../components/ui/Kbd'
import { BrushUnderline } from '../components/ui/Paint'
import { cx, fmtDate, peso, pesoShort } from '../lib/format'
import { useApp } from '../state/app'
import { useBudget } from '../state/budget'

const HINT_KEY = 'budgetit.roomHintSeen'
// Native size of the room painting; object boxes are percentages of it
const SCENE_W = 1240
const SCENE_H = 2677

/**
 * Positions are in % of the room painting (1240×2677), so each cutout sits exactly
 * on top of the matching object drawn in the scene.
 *   cx = horizontal centre, by = bottom edge, w = width.
 * `clip` trims the clickable area to the object's silhouette where its box has empty corners.
 */
interface SceneObject {
  id: string
  src: string
  label: string
  description: string
  kbd: string
  cx: number
  by: number
  w: number
  /** Height as % of scene height; when set, the art is fitted to the exact w × h box */
  h?: number
  clip?: string
  /** Degrees, pivoting on the bottom edge so the object stays seated on its surface */
  rotate?: number
  /** Grows the tap target beyond the art for small objects (CSS inset value) */
  hitInset?: string
  tag: { x: number; y: number; anchor: 'above' | 'below'; align?: 'left' | 'center'; tilt: number }
  onSelect: () => void
}

export default function HomeView() {
  const b = useBudget()
  const { go, open } = useApp()
  const [hint, setHint] = useState(() => {
    try {
      return localStorage.getItem(HINT_KEY) !== '1'
    } catch {
      return true
    }
  })
  const seen = () => {
    setHint(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      /* storage unavailable */
    }
  }

  const goalPct = b.goalsTarget > 0 ? Math.round((b.goalsSaved / b.goalsTarget) * 100) : 0
  const dayWord = `${b.profile.daysMode === 'schoolDays' ? 'school ' : ''}day${b.daysLeft === 1 ? '' : 's'}`

  // Paint order matters: later objects sit in front (the notepad rests over the laptop's edge)
  const objects: SceneObject[] = [
    {
      id: 'frame',
      src: frameCut,
      label: 'History',
      description: `History: ${b.expenses.length + b.allowances.length} entries`,
      kbd: '5',
      // Base rests on the top shelf board's top edge. The board rises ~6deg to the right and the
      // art's own base slopes ~4deg the other way, hence the -10deg tilt.
      cx: 85.5,
      by: 26,
      w: 13.2,
      rotate: -10,
      tag: { x: 85.5, y: 27, anchor: 'below', tilt: -5 },
      onSelect: () => go('history'),
    },
    {
      id: 'laptop',
      src: laptopCut,
      label: 'Analytics',
      description: 'Analytics: where your money went',
      kbd: '4',
      // Fitted to the painted laptop's exact footprint so it replaces it 1:1
      cx: 24.25,
      by: 61.7,
      w: 25.3,
      h: 9.5,
      clip: 'polygon(0% 0%, 64% 0%, 68% 55%, 100% 70%, 100% 100%, 0% 100%)',
      tag: { x: 21.5, y: 52.6, anchor: 'above', tilt: -3 },
      onSelect: () => go('analytics'),
    },
    {
      id: 'piggy',
      src: piggyCut,
      label: 'This week',
      description: `This week: ${pesoShort(b.week.savedSoFar)} saved so far`,
      kbd: '2',
      cx: 6.9,
      by: 61.2,
      w: 11.5,
      tag: { x: 1.2, y: 56.3, anchor: 'above', align: 'left', tilt: -2 },
      onSelect: () => go('week'),
    },
    {
      id: 'cat',
      src: catCut,
      label: 'Can I afford?',
      description: 'Can I afford it? Check a purchase before you buy',
      kbd: 'C',
      cx: 85.5,
      by: 65.3,
      w: 21.5,
      tag: { x: 84, y: 59.4, anchor: 'above', tilt: 2 },
      onSelect: () => open({ type: 'afford' }),
    },
    {
      id: 'notebook',
      src: notebookCut,
      label: 'Goals',
      description: `Goals: ${b.goals.length} goals, ${goalPct}% funded`,
      kbd: '3',
      // The small notepad + pen beside the mug (not the spiral notebook under the headphones)
      cx: 34.3,
      by: 63.3,
      w: 13.5,
      hitInset: '-2px -8px -10px -8px',
      tag: { x: 35, y: 63.7, anchor: 'below', tilt: -3 },
      onSelect: () => go('goals'),
    },
  ]

  const select = (o: SceneObject) => {
    seen()
    o.onSelect()
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e9def0] [container-type:size]">
      {/* The painting covers the screen; objects are positioned inside it so they stay locked to it */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: `max(100cqw, calc(100cqh * ${SCENE_W} / ${SCENE_H}))`, aspectRatio: `${SCENE_W} / ${SCENE_H}` }}
      >
        <img src={room} alt="Painted lilac study room at dusk" draggable={false} className="absolute inset-0 size-full select-none" />

        {objects.map((o) => (
          <div
            key={o.id}
            className="absolute"
            style={{
              left: `${o.cx - o.w / 2}%`,
              width: `${o.w}%`,
              top: `${o.by}%`,
              transform: `translateY(-100%) rotate(${o.rotate ?? 0}deg)`,
              transformOrigin: '50% 100%',
            }}
          >
            <button
              type="button"
              onClick={() => select(o)}
              aria-label={o.description}
              title={`${o.label} (${o.kbd})`}
              className="peer absolute inset-0 z-10 cursor-pointer focus:outline-none"
              style={{ clipPath: o.clip, inset: o.hitInset }}
            />
            <img
              src={o.src}
              alt=""
              draggable={false}
              className="scene-obj pointer-events-none block w-full select-none"
              style={o.h ? { aspectRatio: `${o.w * SCENE_W} / ${o.h * SCENE_H}`, objectFit: 'fill' } : undefined}
            />
          </div>
        ))}

        {objects.map((o) => (
          <button
            key={`${o.id}-tag`}
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => select(o)}
            className="scene-tag absolute z-20 flex items-center gap-1 whitespace-nowrap rounded-[5px] bg-[#fffaf1]/90 px-1.5 py-[2px] shadow-[0_2px_5px_-2px_rgba(53,44,75,.35)] ring-1 ring-[#e7dccb]/80"
            style={{
              left: `${o.tag.x}%`,
              top: `${o.tag.y}%`,
              transform: `translate(${o.tag.align === 'left' ? '0' : '-50%'}, ${o.tag.anchor === 'above' ? '-100%' : '0'}) rotate(${o.tag.tilt}deg)`,
            }}
          >
            <span aria-hidden className="absolute -top-[3px] left-1/2 h-[6px] w-[14px] -translate-x-1/2 rotate-[-4deg] rounded-[1px] bg-[#cdbdff]/60" />
            <span className="font-hand text-[13px] font-bold leading-none text-ink">{o.label}</span>
            <Kbd className="!h-3 !min-w-3 !rounded-[3px] !px-[3px] !text-[8px]">{o.kbd}</Kbd>
          </button>
        ))}
      </div>

      {/* Balance, written on the ceiling */}
      <section aria-labelledby="balance-amount" className="pointer-events-none absolute inset-x-0 top-0 px-6 pt-[max(env(safe-area-inset-top),22px)] sm:pt-12">
        <p className="relative inline-block font-display text-[18px] italic text-ink-soft">
{fmtDate(b.today, { weekday: 'long', month: 'long', day: 'numeric' })}
          <BrushUnderline color="#a596d3" className="absolute -bottom-1.5 left-0 h-2.5 w-full opacity-80" />
        </p>
        <p id="balance-amount" className={cx('mt-2 font-display text-[52px] font-semibold leading-none tracking-tight tabular-nums', b.balance < 0 ? 'text-clay' : 'text-ink')}>
          {pesoShort(b.balance)}
          <span className="sr-only"> available balance, exactly {peso(b.balance)}</span>
        </p>
        <p className="mt-1.5 text-[14.5px] font-semibold text-ink-soft">left until refill on {fmtDate(b.refill, { weekday: 'long' })}</p>

        <div className="pointer-events-auto mt-3 flex gap-2.5">
          <PaperNote tilt={-4} label="Spent today" value={pesoShort(b.todaySpent)} onClick={() => go('history')} hint="Open history" />
          <PaperNote
            tilt={2}
            label={`${b.daysLeft} ${dayWord}`}
            value={`${pesoShort(b.dailySafe)}/day`}
            onClick={() => open({ type: 'settings' })}
            hint="Change refill settings"
            tone={b.dailySafe < 75 ? 'warn' : 'calm'}
          />
          <PaperNote tilt={-1.5} label="In goals" value={pesoShort(b.goalsSaved)} onClick={() => go('goals')} hint="Open goals" />
        </div>
      </section>

      <div className="absolute right-4 top-[max(env(safe-area-inset-top),22px)] z-30 flex items-center gap-2 sm:top-12">
        <button
          type="button"
          onClick={() => open({ type: 'shortcuts' })}
          aria-label="Keyboard shortcuts (?)"
          title="Keyboard shortcuts (?)"
          className="hidden size-10 items-center justify-center rounded-full bg-paper/80 text-ink-soft shadow-sm ring-1 ring-ink/5 backdrop-blur transition hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum fine:flex"
        >
          <Keyboard aria-hidden className="size-[18px]" />
        </button>
        <AccountButton />
      </div>

      {hint && (
        <div className="absolute inset-x-0 bottom-[116px] z-20 flex justify-center px-6 sm:bottom-[126px]">
          <p className="flex items-center gap-2 rounded-full bg-ink/85 py-1.5 pl-3.5 pr-1.5 text-[13px] font-bold text-paper shadow-lg backdrop-blur">
            <Sparkles aria-hidden className="size-4 text-periwinkle" />
            Tap things in the room to explore
            <button
              type="button"
              onClick={seen}
              aria-label="Dismiss tip"
              className="inline-flex size-7 items-center justify-center rounded-full text-paper/70 transition hover:bg-white/10 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </p>
        </div>
      )}
    </div>
  )
}

function PaperNote({
  label,
  value,
  tilt,
  hint,
  tone = 'calm',
  onClick,
}: {
  label: string
  value: string
  tilt: number
  hint: string
  tone?: 'calm' | 'warn'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={hint}
      aria-label={`${label}: ${value}. ${hint}`}
      className="relative min-w-[78px] rounded-[4px] bg-[#f4ead8] px-2.5 pb-2 pt-3 text-left shadow-[0_6px_12px_-6px_rgba(53,44,75,.55)] transition hover:brightness-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <span aria-hidden className="absolute left-1/2 top-1 size-2 -translate-x-1/2 rounded-full bg-[#a8455b] shadow-[0_1px_1px_rgba(0,0,0,.3)]" />
      <span className="block font-hand text-[15px] font-semibold leading-none text-ink-soft">{label}</span>
      <span className={cx('mt-0.5 block font-display text-[16px] font-semibold leading-tight tabular-nums', tone === 'warn' ? 'text-clay' : 'text-ink')}>{value}</span>
    </button>
  )
}
