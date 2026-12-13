import { LogIn } from 'lucide-react'
import { firstName, useAccount } from '../state/account'
import { useApp } from '../state/app'
import Avatar from './ui/Avatar'
import Button from './ui/Button'

/** Header account control: "Login" when signed out, avatar + name (opens Profile) when signed in */
export default function AccountButton() {
  const { user } = useAccount()
  const { go, open } = useApp()

  if (!user)
    return (
      <Button size="sm" className="!rounded-full !px-4 shadow-[0_8px_16px_-10px_rgba(79,67,125,.9)]" onClick={() => open({ type: 'login' })}>
        <LogIn aria-hidden className="size-4" strokeWidth={2.5} />
        Login
      </Button>
    )

  return (
    <button
      type="button"
      onClick={() => go('profile')}
      aria-label={`Profile: ${user.name}`}
      title="Your profile"
      className="inline-flex h-10 max-w-[150px] items-center gap-2 rounded-full bg-paper/85 pl-1 pr-3.5 text-[13px] font-extrabold text-ink shadow-sm ring-1 ring-ink/8 backdrop-blur transition hover:bg-paper active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
    >
      <Avatar name={user.name} src={user.photoURL} size={32} tone="#cdbdff" />
      <span className="truncate">{firstName(user.name)}</span>
    </button>
  )
}
