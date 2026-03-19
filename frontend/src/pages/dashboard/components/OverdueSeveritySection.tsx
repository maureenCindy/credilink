import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import { INTEREST_MODEL_LABELS } from './dashboard-constants'
import type { OverdueLoan } from '@/types/dashboard.types'

interface OverdueSeveritySectionProps {
  overdueSeverity: OverdueLoan[]
  currency: string
}

export function OverdueSeveritySection({ overdueSeverity, currency }: OverdueSeveritySectionProps) {
  return (
    <div>
      <SectionHeader label="Overdue severity" />
      <div className="rounded-lg border bg-card p-5">
        <h3 className="mb-3 text-sm font-medium">Days since oldest unpaid repayment</h3>
        {overdueSeverity.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No overdue loans</p>
        ) : (
          overdueSeverity.map((loan) => (
            <div key={loan.loanCode} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
              <span className="min-w-25 font-mono text-xs text-muted-foreground">{loan.loanCode}</span>
              <span className="flex-1 text-muted-foreground text-xs">
                {INTEREST_MODEL_LABELS[loan.interestModel] || loan.interestModel}
              </span>
              <span className="min-w-20 text-right font-mono text-xs font-medium">
                {formatCurrency(loan.maturityAmount, currency)}
              </span>
              <span className="min-w-14 text-right font-mono text-xs text-red-600 dark:text-red-400">
                {loan.daysOverdue}d
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                loan.severity === 'ESCALATE'
                  ? 'bg-red-200 text-red-900 dark:bg-red-900/50 dark:text-red-200'
                  : loan.severity === 'DANGER'
                    ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
              }`}>
                {loan.severity === 'ESCALATE' ? 'Escalate' : loan.severity === 'DANGER' ? 'Danger' : 'Warning'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
