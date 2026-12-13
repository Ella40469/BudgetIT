import { useState } from 'react'
import { useAccount } from '../state/account'
import { useBudget } from '../state/budget'
import { useToast } from '../state/toast'
import { mergeBudgets, recordCounts } from '../lib/budget/budget-data'
import { browserStorage, readDeviceSource, LEGACY_KEY, type DeviceSource } from '../lib/services/device-storage'
import { downloadRecovery } from '../lib/download'
import Button from './ui/Button'
import Sheet from './ui/Sheet'

export default function DeviceBudgetPanel() {
  const { user } = useAccount()
  const budget = useBudget()
  const { show } = useToast()
  const [candidate, setCandidate] = useState<DeviceSource | null>(null)
  const [owned, setOwned] = useState(false)
  const [error, setError] = useState('')
  const [legacyError, setLegacyError] = useState(false)
  const preview = (kind: DeviceSource['kind']) => {
    setError(''); setOwned(false); setLegacyError(false)
    try {
      const source = readDeviceSource(browserStorage, kind)
      if (!source) { setError('No saved records were found for that device budget.'); return }
      setCandidate(source)
    } catch (e) { setLegacyError(kind === 'legacy'); setError(`${e instanceof Error ? e.message : 'The device budget could not be read.'} The original was kept.`) }
  }
  const confirm = async () => {
    if (!candidate || (candidate.kind === 'legacy' && !owned)) return
    const source = candidate
    setCandidate(null)
    try {
      if (user) {
        if (await budget.importBudget(source.data)) show({ message: 'Device budget imported', detail: 'The original device copy was kept.' })
      } else {
        const merged = mergeBudgets(budget, source.data)
        // The validated collections go through the existing reversible snapshot action.
        budget.restoreSnapshot({ expenses: merged.expenses, allowances: merged.allowances, goals: merged.goals, habitPlans: merged.habitPlans ?? [] })
        show({ message: 'Previous records recovered', detail: 'They remain on this device until you choose to import them.' })
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Import failed. The original records were kept.') }
  }
  return (
    <section aria-label="Device budget recovery" className="space-y-3 rounded-[24px] bg-paper-2 p-4 ring-1 ring-ink/8">
      <h2 className="font-display text-[19px] font-semibold">Device records</h2>
      <p className="text-[13px] text-ink-soft">{user ? 'Import records only if they belong to you. Account settings stay the same, and the device source is kept.' : 'Previous device records are kept separately until you confirm they belong to you.'}</p>
      {error && <p role="alert" className="text-[13px] text-clay">{error}</p>}
      {user && <Button size="sm" variant="secondary" disabled={!budget.canImport} onClick={() => preview('guest')}>Import device budget</Button>}
      <Button size="sm" variant="ghost" disabled={!!user && !budget.canImport} onClick={() => preview('legacy')}>Recover previous device budget</Button>
      {legacyError && <Button size="sm" variant="secondary" onClick={() => {
        try { const raw = browserStorage.getItem(LEGACY_KEY); if (raw) downloadRecovery('budgetit-legacy-recovery.json', raw) }
        catch { setError('The legacy backup could not be downloaded. It has not been changed.') }
      }}>Download original backup</Button>}
      {user && !budget.canImport && <p className="text-[12px] text-ink-soft">Import is available after this account finishes loading and saving.</p>}
      <Sheet open={candidate !== null} onClose={() => setCandidate(null)} variant="center" title={user ? 'Import device budget?' : 'Recover previous budget?'} description={candidate ? `${recordCounts(candidate.data)}. ${user ? `Destination: ${user.email || user.name}.` : 'Destination: your local guest budget.'}` : ''} footer={<div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setCandidate(null)} data-autofocus>Cancel</Button><Button disabled={(candidate?.kind === 'legacy' && !owned) || (!!user && !budget.canImport)} onClick={() => { void confirm() }}>{user ? 'Import records' : 'Recover records'}</Button></div>}>
        <p className="text-[13px] text-ink-soft">Matching records are skipped. If an ID has different contents, the whole import stops so neither version is overwritten.</p>
        {candidate?.kind === 'legacy' && <label className="mt-4 flex items-start gap-2 text-[13px] font-bold"><input type="checkbox" className="mt-1" checked={owned} onChange={(e) => setOwned(e.target.checked)} />I confirm these previous device records belong to me.</label>}
      </Sheet>
    </section>
  )
}
