import { useState } from 'react'
import { useBudget } from '../state/budget'
import { useAccount } from '../state/account'
import { browserStorage, budgetKey, preserveAndResetCache } from '../lib/services/device-storage'
import { downloadRecovery } from '../lib/download'
import Button from './ui/Button'
import ConfirmDialog from './ui/ConfirmDialog'

export default function BudgetNotice({ full = false }: { full?: boolean }) {
  const budget = useBudget()
  const account = useAccount()
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const owner = account.user?.uid ?? null
  const download = () => {
    try {
      const latest = JSON.stringify({ profile: budget.profile, expenses: budget.expenses, allowances: budget.allowances, goals: budget.goals, habitPlans: budget.habitPlans, demo: budget.demo }, null, 2)
      downloadRecovery('budgetit-device-recovery.json', budget.blocked && !budget.storageError ? browserStorage.getItem(budgetKey(owner)) ?? latest : latest)
    }
    catch { setError('The recovery copy could not be downloaded. Keep this page open.') }
  }
  const reset = () => {
    try { preserveAndResetCache(browserStorage, owner); window.location.reload() }
    catch { setConfirm(false); setError('The original could not be backed up. It was left unchanged.') }
  }
  const labels = { loading: 'Loading account budget…', local: 'Guest budget · Saved on this device', saving: 'Saving to your account…', saved: 'Saved to your account', error: 'Your budget needs attention' }
  const notices = [...new Set([budget.syncError, budget.storageError, account.error, error].filter(Boolean))]
  const needsAttention = budget.syncStatus === 'error' || notices.length > 0
  if (!full && !needsAttention) return null
  return (
    <>
    <div className={full ? 'mx-auto max-w-md space-y-4 rounded-[28px] bg-paper p-6 text-center text-ink' : 'relative z-20 shrink-0 space-y-2 border-b border-clay/15 bg-paper px-4 py-2 text-[12px] text-ink-soft sm:pt-10'}>
      <p role="status" className="font-bold">{needsAttention ? labels.error : labels[budget.syncStatus]}</p>
      {full && budget.syncStatus === 'loading' && <Button size="sm" variant="secondary" onClick={budget.retrySync}>Retry connection</Button>}
      {!account.user && <p>Guest records stay on this device. Sign in to save a private account budget.</p>}
      {notices.map((notice) => <p key={notice} role="alert" className="text-clay">{notice}</p>)}
      {(budget.syncStatus === 'error' || budget.storageError) && <div className="flex flex-wrap justify-center gap-2">
        {!budget.blocked && <Button size="sm" variant="secondary" onClick={budget.retrySync}>Retry</Button>}
        <Button size="sm" variant="secondary" onClick={download}>Download device copy</Button>
        {budget.blocked && <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>Keep backup and reload</Button>}
      </div>}
    </div>
    <ConfirmDialog open={confirm} title="Keep a recovery copy?" body="Your current device copy will be archived locally before a fresh load. The original legacy backup and cloud records will stay unchanged. Download a copy first for an extra backup." confirmLabel="Back up and reload" onCancel={() => setConfirm(false)} onConfirm={reset} />
    </>
  )
}
