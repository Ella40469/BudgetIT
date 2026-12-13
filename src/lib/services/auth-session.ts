export interface AccountUser { uid: string; name: string; email: string; photoURL?: string; course?: string }
export interface AuthState { user: AccountUser | null; loading: boolean; busy: boolean; error: string | null; generation: number }
export interface AuthAdapter {
  observe: (next: (user: AccountUser | null) => void, error: (error: unknown) => void) => () => void
  redirectResult: () => Promise<unknown>
  signIn: () => Promise<void>
  signOut: () => Promise<void>
}
export function authError(error: unknown) {
  const code = (error as { code?: string })?.code
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null
  if (code === 'auth/popup-blocked') return 'Your browser blocked the sign-in window. Allow popups for this site and try again.'
  if (code === 'auth/unauthorized-domain') return 'Sign-in is not configured for this website address. Contact the app owner.'
  if (code === 'auth/network-request-failed') return 'Sign-in could not reach Google. Check your connection and try again.'
  return `Sign-in could not complete${code ? ` (${code})` : ''}. Please try again.`
}

/** Only the observer can establish an identity, including after popup/redirect sign-in. */
export class AuthSession {
  private state: AuthState = { user: null, loading: true, busy: false, error: null, generation: 0 }
  private adapter: AuthAdapter
  private epoch = 0
  private unsubscribe: (() => void) | undefined
  private listeners = new Set<() => void>()
  constructor(adapter: AuthAdapter) { this.adapter = adapter }
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private update(patch: Partial<AuthState>) { this.state = { ...this.state, ...patch }; for (const listener of this.listeners) listener() }
  start = () => {
    const epoch = ++this.epoch
    let observed = false
    let redirectDone = false
    const settle = () => { if (epoch === this.epoch && observed && redirectDone) this.update({ loading: false }) }
    this.unsubscribe = this.adapter.observe((user) => {
      if (epoch !== this.epoch) return
      observed = true
      const changed = user?.uid !== this.state.user?.uid
      this.update({ user, generation: this.state.generation + (changed ? 1 : 0) })
      settle()
    }, () => {
      observed = false
      if (epoch === this.epoch) this.update({ user: null, loading: true, error: 'Your account session could not be restored. Reload the page to try again.', generation: this.state.generation + 1 })
    })
    void this.adapter.redirectResult().catch((error) => {
      if (epoch === this.epoch) this.update({ error: authError(error) })
    }).finally(() => { redirectDone = true; settle() })
  }
  stop = () => { this.epoch++; this.unsubscribe?.(); this.unsubscribe = undefined }
  signInWithGoogle = async () => {
    if (this.state.busy) return
    const epoch = this.epoch
    this.update({ busy: true, error: null })
    try { await this.adapter.signIn() }
    catch (error) { if (epoch === this.epoch) this.update({ error: authError(error) }) }
    finally { if (epoch === this.epoch) this.update({ busy: false }) }
  }
  signOut = async () => {
    if (this.state.busy) return false
    const epoch = this.epoch
    this.update({ busy: true, error: null })
    try { await this.adapter.signOut(); return true }
    catch { if (epoch === this.epoch) this.update({ error: 'Sign-out could not complete. Your current account is still active; please try again.' }); return false }
    finally { if (epoch === this.epoch) this.update({ busy: false }) }
  }
}
