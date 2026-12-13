import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { auth, googleProvider } from '../lib/services/firebase'
import { AuthSession, type AccountUser } from '../lib/services/auth-session'
export type { AccountUser } from '../lib/services/auth-session'
let redirect: ReturnType<typeof getRedirectResult> | undefined
export default function AccountProvider({ children }: { children: ReactNode }) {
  const [session] = useState(() => new AuthSession({
    observe: (next, error) => onAuthStateChanged(auth, (user) => next(user ? { uid: user.uid, name: user.displayName || user.email || 'Student', email: user.email || '', photoURL: user.photoURL || undefined } : null), error),
    redirectResult: () => redirect ??= getRedirectResult(auth),
    signIn: async () => {
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) await signInWithRedirect(auth, googleProvider)
      else await signInWithPopup(auth, googleProvider)
    },
    signOut: () => signOut(auth),
  }))
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot)
  useEffect(() => { session.start(); return session.stop }, [session])
  const api = useMemo(() => ({ ...state, signInWithGoogle: session.signInWithGoogle, signOut: session.signOut }), [state, session])
  return <AccountCtx.Provider value={api}>{children}</AccountCtx.Provider>
}
interface AccountApi {
  user: AccountUser | null
  loading: boolean
  busy: boolean
  error: string | null
  generation: number
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<boolean>
}
const AccountCtx = createContext<AccountApi | null>(null)
export function useAccount() {
  const ctx = useContext(AccountCtx)
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider')
  return ctx
}
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'Student'
