import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import { DonutChart } from './DonutChart'
import { STATUS_COLORS } from './dashboard-constants'
import type { StatusSegment } from '@/types/dashboard.types'

interface StatusBreakdownProps {
  statusBreakdown: StatusSegment[]
  currency: string
  hasOverdue: boolean
  onViewOverdue: () => void
}

export function StatusBreakdown({ statusBreakdown, currency, hasOverdue, onViewOverdue }: StatusBreakdownProps) {
  return (
    <div>
      <SectionHeader label="Loan status breakdown" />
      <div className="rounded-lg border bg-card p-5">
        <div className="mb-3 flex flex-wrap gap-3">
          {statusBreakdown.map((s) => (
            <span key={s.status} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLORS[s.status] || '#94a3b8' }} />
              {s.status} — {s.loanCount} loan{s.loanCount !== 1 ? 's' : ''} — {formatCurrency(s.principalTotal, currency)} ({s.percentage}%)
            </span>
          ))}
        </div>
        <div className="flex justify-center py-2">
          <DonutChart
            segments={statusBreakdown.map((s) => ({ amount: s.principalTotal, color: STATUS_COLORS[s.status] || '#94a3b8' }))}
            size={160}
          />
        </div>
        {hasOverdue && (
          <button
            onClick={onViewOverdue}
            className="mt-3 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
          >
            View overdue detail
          </button>
        )}
      </div>
    </div>
  )
}
