import { formatCurrency } from '@/lib/currency'
import type { DashboardKpis, OverdueLoan } from '@/types/dashboard.types'

interface AlertBannerProps {
  kpis: DashboardKpis
  oldestOverdue: OverdueLoan | undefined
  currency: string
  onViewOverdue: () => void
}

export function AlertBanner({ kpis, oldestOverdue, currency, onViewOverdue }: AlertBannerProps) {
  if (kpis.overdueCount <= 0) return null

  return (
    <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900 dark:bg-red-950">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
      </span>
      <p className="flex-1 text-sm text-red-800 dark:text-red-200">
        <strong>{kpis.overdueCount} repayment{kpis.overdueCount > 1 ? 's are' : ' is'} overdue</strong>
        {' — '}
        {formatCurrency(kpis.overdueAmount, currency)} outstanding.
        {oldestOverdue && (
          <> Most severe: {oldestOverdue.daysOverdue} days ({oldestOverdue.loanCode}).</>
        )}
      </p>
      <button
        onClick={onViewOverdue}
        className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
      >
        View all overdue
      </button>
    </div>
  )
}
