import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import apiClient from '@/api/client'
import { portfoliosApi } from '@/api/portfolios.api'
import { useActivePortfolio, usePortfolioStore } from '@/stores/portfolio.store'
import { cn } from '@/lib/utils'

/**
 * Live approver-pool query — drives both the per-role member badges and the save-time validation.
 * 30s stale time so toggling roles fast feels instant; the data is small (one row per role).
 */
function useApproverPool(portfolioId: string) {
  return useQuery({
    queryKey: ['portfolio-approver-pool', portfolioId],
    queryFn: () => portfoliosApi.getApproverPool(portfolioId).then((r) => r.data.data),
    staleTime: 30_000,
    enabled: !!portfolioId,
  })
}

export function ApprovalsTab({ portfolioId }: { portfolioId: string }) {
  const portfolio = useActivePortfolio()
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const { data: pool, isLoading: poolLoading } = useApproverPool(portfolioId)
  const [required, setRequired] = useState(0)
  const [makerChecker, setMakerChecker] = useState(true)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!portfolio) return
    setRequired(portfolio.requiredApprovers ?? 0)
    setMakerChecker(portfolio.enforceMakerChecker ?? true)
    setSelectedRoles(portfolio.eligibleApproverRoles ?? [])
  }, [portfolio])

  const enabled = required > 0
  const dirty = portfolio
    ? required !== portfolio.requiredApprovers
      || makerChecker !== portfolio.enforceMakerChecker
      || JSON.stringify([...selectedRoles].sort()) !== JSON.stringify([...(portfolio.eligibleApproverRoles ?? [])].sort())
    : false

  const toggleRole = (r: string) => {
    setSelectedRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))
  }

  // Effective pool size from selection. Mirrors the backend computation so the UI matches what
  // save-time validation will see. Owner is always +1 (they can approve via god-mode bypass).
  const poolStats = useMemo(() => {
    if (!pool) return { fromRoles: 0, ownerCount: 0, total: 0, byRole: {} as Record<string, number> }
    const byRole = Object.fromEntries(pool.roles.map((r) => [r.name, r.memberCount]))
    const fromRoles = selectedRoles.reduce((sum, name) => sum + (byRole[name] ?? 0), 0)
    const ownerCount = pool.ownerEligible ? 1 : 0
    return { fromRoles, ownerCount, total: fromRoles + ownerCount, byRole }
  }, [pool, selectedRoles])

  // Validation state — kept local so we can show inline messages instead of just blocking save.
  const validation = useMemo(() => {
    if (!enabled) return { ok: true, error: null as string | null, warning: null as string | null }
    if (selectedRoles.length === 0 && !pool?.ownerEligible) {
      return { ok: false, error: 'Pick at least one eligible role.', warning: null }
    }
    if (poolStats.total < required) {
      return {
        ok: false,
        error: `Pool of ${poolStats.total} can't satisfy ${required} required approver${required === 1 ? '' : 's'}. Add more roles or invite members.`,
        warning: null,
      }
    }
    if (makerChecker && poolStats.total === required) {
      return {
        ok: true,
        error: null,
        warning: 'With maker-checker on and the pool exactly matching the requirement, activation will stall when the loan creator is in the pool. Consider adding a buffer.',
      }
    }
    return { ok: true, error: null, warning: null }
  }, [enabled, selectedRoles.length, poolStats.total, required, makerChecker, pool?.ownerEligible])

  const save = async () => {
    if (enabled && !validation.ok) {
      toast.error(validation.error ?? 'Configuration not valid')
      return
    }
    setSaving(true)
    try {
      await apiClient.put(`/portfolios/${portfolioId}`, {
        requiredApprovers: required,
        enforceMakerChecker: makerChecker,
        eligibleApproverRoles: selectedRoles,
      })
      await fetchPortfolios({ force: true })
      toast.success('Approval workflow updated')
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Required approvers */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Required approvers</label>
        <p className="text-xs text-muted-foreground">
          Number of distinct approvers needed before a loan moves from DRAFT to ACTIVE. Set to 0 to disable approvals.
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

      {/* Eligible roles + live pool snapshot */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Eligible approver roles</label>
        <p className="text-xs text-muted-foreground">
          Tap to toggle. The pool below updates as you select roles.
        </p>

        {poolLoading ? (
          <p className="text-xs text-muted-foreground pt-1">Loading roles…</p>
        ) : !pool || pool.roles.length === 0 ? (
          <p className="text-xs text-muted-foreground pt-1">
            No roles defined yet. Create roles under <span className="font-medium">Roles</span> first.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {pool.roles.map((r) => {
              const active = selectedRoles.includes(r.name)
              const empty = r.memberCount === 0
              return (
                <button
                  key={r.name}
                  type="button"
                  disabled={!enabled}
                  onClick={() => toggleRole(r.name)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-accent',
                    !enabled && 'opacity-50 cursor-not-allowed',
                  )}
                  title={empty ? 'No members in this role' : `${r.memberCount} member${r.memberCount === 1 ? '' : 's'}`}
                >
                  {r.name}
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                      active
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : empty
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                          : 'bg-background text-foreground'
                    )}
                  >
                    {r.memberCount}
                  </span>
                </button>
              )
            })}
          </div>
        )}

      </div>

      {/* Live pool panel */}
      {enabled && pool && (
        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className={cn('h-4 w-4', validation.ok ? 'text-emerald-600' : 'text-red-600')} />
              <p className="text-sm font-medium">
                Approver pool: <span className="text-base">{poolStats.total}</span>{' '}
                <span className="text-xs text-muted-foreground font-normal">
                  user{poolStats.total === 1 ? '' : 's'}
                </span>
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {required} required
            </p>
          </div>

          <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
            {selectedRoles.length > 0 && (
              <li>
                {poolStats.fromRoles} from selected role{selectedRoles.length === 1 ? '' : 's'}
                {selectedRoles.map((r) => poolStats.byRole[r] !== undefined ? ` (${r}: ${poolStats.byRole[r]})` : '').filter(Boolean).join(',')}
              </li>
            )}
            {pool.ownerEligible && (
              <li>+ 1 tenant Owner (always eligible — god-mode)</li>
            )}
          </ul>

          {validation.error && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
              <ShieldAlert className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
              <span>{validation.error}</span>
            </div>
          )}

          {validation.warning && !validation.error && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
              <span>{validation.warning}</span>
            </div>
          )}

          <p className="mt-3 text-[11px] text-muted-foreground">
            <span className="font-medium">Override path:</span> the tenant Owner can always approve regardless of role
            selection, or lower the required count if the workflow gets stuck. There is no separate emergency-bypass.
          </p>
        </div>
      )}

      <div className="flex justify-end pt-2 border-t">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving || (enabled && !validation.ok)}
          className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}
