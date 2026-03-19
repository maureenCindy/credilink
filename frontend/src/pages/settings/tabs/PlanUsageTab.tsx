import { usePlanUsage } from '@/hooks/useTenant'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Section } from '../settings-components'

export function PlanUsageTab() {
  const { data: usage, isLoading, isError } = usePlanUsage()

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  if (isError || !usage) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        Failed to load usage data.
      </div>
    )
  }

  const UNLIMITED_THRESHOLD = 100_000
  const isUnlimited = (max: number) => max >= UNLIMITED_THRESHOLD

  const resources = [
    { label: 'Investors', current: usage.currentInvestors, max: usage.maxInvestors },
    { label: 'Loans', current: usage.currentLoans, max: usage.maxLoans },
    { label: 'Staff', current: usage.currentUsers, max: usage.maxUsers },
  ]

  return (
    <div className="space-y-6">
      <Section title="Resource Usage">
        <div className="space-y-5">
          {resources.map((r) => {
            const unlimited = isUnlimited(r.max)
            const pct = unlimited ? 0 : r.max > 0 ? Math.min((r.current / r.max) * 100, 100) : 0
            const atLimit = !unlimited && r.current >= r.max
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{r.label}</span>
                  <span className={cn('text-muted-foreground', atLimit && 'font-medium text-red-600 dark:text-red-400')}>
                    {r.current}{unlimited ? ' / Unlimited' : ` / ${r.max}`}
                  </span>
                </div>
                {unlimited ? (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full w-full rounded-full bg-emerald-500/30" />
                    </div>
                    <span className="w-10 text-right text-xs text-emerald-600 dark:text-emerald-400">
                      ∞
                    </span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          atLimit ? 'bg-red-500' : pct >= 80 ? 'bg-yellow-500' : 'bg-blue-500'
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs text-muted-foreground">
                      {Math.round(pct)}%
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {resources.some((r) => !isUnlimited(r.max) && r.current >= r.max) && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-900 dark:bg-yellow-950">
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            You've reached one or more plan limits. Upgrade to continue growing.
          </p>
        </div>
      )}
    </div>
  )
}
