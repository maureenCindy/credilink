import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ShieldCheck } from 'lucide-react'
import apiClient from '@/api/client'
import { useActivePortfolio, usePortfolioStore } from '@/stores/portfolio.store'
import { cn } from '@/lib/utils'

const KNOWN_ROLES = ['Admin', 'Finance', 'Loan Officer'] as const

export function ApprovalsTab({ portfolioId }: { portfolioId: string }) {
  const portfolio = useActivePortfolio()
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const [required, setRequired] = useState(0)
  const [makerChecker, setMakerChecker] = useState(true)
  const [roles, setRoles] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!portfolio) return
    setRequired(portfolio.requiredApprovers ?? 0)
    setMakerChecker(portfolio.enforceMakerChecker ?? true)
    setRoles(portfolio.eligibleApproverRoles ?? ['Admin'])
  }, [portfolio])

  const enabled = required > 0
  const dirty = portfolio
    ? required !== portfolio.requiredApprovers
      || makerChecker !== portfolio.enforceMakerChecker
      || JSON.stringify([...roles].sort()) !== JSON.stringify([...(portfolio.eligibleApproverRoles ?? [])].sort())
    : false

  const toggleRole = (r: string) => {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))
  }

  const save = async () => {
    if (enabled && roles.length === 0) {
      toast.error('Pick at least one eligible role')
      return
    }
    setSaving(true)
    try {
      await apiClient.put(`/portfolios/${portfolioId}`, {
        requiredApprovers: required,
        enforceMakerChecker: makerChecker,
        eligibleApproverRoles: roles,
      })
      await fetchPortfolios()
      toast.success('Approval workflow updated')
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-primary" />
          Loan Approval Workflow
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Gate loan activation behind approver decisions. Set required approver count to 0 to disable.
        </p>
      </div>

      <div className="rounded-xl border bg-card p-5 space-y-5">
        {/* Required approvers */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Required approvers</label>
          <p className="text-xs text-muted-foreground">
            Number of distinct approvers needed before a loan can move from DRAFT to ACTIVE.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              max={5}
              value={required}
              onChange={(e) => setRequired(Math.max(0, Math.min(5, parseInt(e.target.value) || 0)))}
              className="w-24 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="text-xs text-muted-foreground">{required === 0 ? 'Workflow disabled' : `${required} approver${required === 1 ? '' : 's'} required`}</span>
          </div>
        </div>

        {/* Maker-checker */}
        <div className="space-y-2">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={makerChecker}
              onChange={(e) => setMakerChecker(e.target.checked)}
              disabled={!enabled}
              className="mt-1 h-4 w-4 rounded border-input"
            />
            <div>
              <p className="text-sm font-medium">Enforce maker-checker</p>
              <p className="text-xs text-muted-foreground">
                Prevents the loan creator from approving their own loan. Recommended.
              </p>
            </div>
          </label>
        </div>

        {/* Eligible roles */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Eligible approver roles</label>
          <p className="text-xs text-muted-foreground">
            Only users in these roles can record approval decisions.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {KNOWN_ROLES.map((r) => {
              const active = roles.includes(r)
              return (
                <button
                  key={r}
                  type="button"
                  disabled={!enabled}
                  onClick={() => toggleRole(r)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-all',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-accent',
                    !enabled && 'opacity-50 cursor-not-allowed',
                  )}
                >
                  {r}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  )
}
