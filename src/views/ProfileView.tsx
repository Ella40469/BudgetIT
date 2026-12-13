import { ChevronRight, GraduationCap, LogIn, LogOut, Mail, Settings2, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import ViewHeader from '../components/ViewHeader'
import Avatar from '../components/ui/Avatar'
import Button from '../components/ui/Button'
import { useAccount } from '../state/account'
import { useApp } from '../state/app'
import DeviceBudgetPanel from '../components/DeviceBudgetPanel'

export default function ProfileView() {
  const { user, signOut, busy } = useAccount()
  const { go, open } = useApp()

  const handleLogout = async () => { if (await signOut()) go('home') }

  if (!user)
    return (
      <div className="pb-8">
        <ViewHeader eyebrow="Your account" title="Profile" tint="#efe9fb" blob="#dcd0fb" aside={<Avatar name="?" size={104} tone="#e4dcf6" />}>
          <p className="mt-2 text-[13.5px] text-ink-soft">You're not signed in.</p>
        </ViewHeader>
        <div className="px-4 pt-5">
          <Button className="w-full" onClick={() => open({ type: 'login' })}>
            <LogIn aria-hidden className="size-[18px]" strokeWidth={2.5} /> Login
          </Button>
        </div>
      </div>
    )


  return (
    <div className="pb-8">
      <ViewHeader
        eyebrow="Student profile"
        title={user.name}
        tint="#efe9fb"
        blob="#dcd0fb"
        aside={<Avatar name={user.name} src={user.photoURL} size={104} shape={2} tone="#cdbdff" />}
      >
      </ViewHeader>

      <div className="space-y-3 px-4 pt-5">
        <dl className="grain overflow-hidden rounded-[26px] bg-white/80 ring-1 ring-ink/5">
          <Row icon={<Mail aria-hidden className="size-[18px]" />} label="Email" value={user.email} />
          <Row icon={<GraduationCap aria-hidden className="size-[18px]" />} label="School / course" value={user.course ?? 'Not set'} />
          <Row icon={<ShieldCheck aria-hidden className="size-[18px]" />} label="Role" value="Student" />
        </dl>

        <button
          type="button"
          onClick={() => open({ type: 'settings' })}
          className="grain flex w-full items-center gap-3 rounded-[26px] bg-white/80 p-4 text-left ring-1 ring-ink/5 transition hover:bg-white active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
        >
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-wood-soft text-ink-soft">
            <Settings2 aria-hidden className="size-[19px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-extrabold text-ink">Allowance settings</span>
            <span className="block text-[12.5px] text-ink-soft">Weekly budget, refill day and cycle</span>
          </span>
          <ChevronRight aria-hidden className="size-5 text-ink-faint" />
        </button>

        <DeviceBudgetPanel />
        <Button variant="secondary" className="mt-2 w-full !text-clay hover:!bg-clay-soft/70 hover:!ring-clay/25" disabled={busy} onClick={() => { void handleLogout() }}>
          <LogOut aria-hidden className="size-[18px]" strokeWidth={2.4} /> Log out
        </Button>
      </div>
    </div>
  )
}

function Row({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-ink/6 px-4 py-3.5 last:border-b-0">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-plum">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-[11.5px] font-extrabold uppercase tracking-[.12em] text-ink-faint">{label}</dt>
        <dd className="truncate text-[14.5px] font-semibold text-ink">{value}</dd>
      </div>
    </div>
  )
}
