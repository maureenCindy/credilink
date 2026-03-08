import { formatCurrency } from '@/lib/currency'
import { formatRelative } from '@/lib/date'
import { StatusBadge } from '@/components/common/StatusBadge'

export interface LoanSummary {
  id: string
  loanCode: string
  investorName: string
  principalAmount: number
  currency: string
  status: string
  createdAt: string
}

interface RecentActivityFeedProps {
  recentLoans: LoanSummary[]
}

export function RecentActivityFeed({ recentLoans }: RecentActivityFeedProps) {
  return (
    <div className="rounded-lg border bg-card">
      <div className="border-b px-6 py-4">
        <h3 className="text-sm font-medium">Recent Loans</h3>
      </div>
      {recentLoans.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-muted-foreground">
          No recent loan activity
        </div>
      ) : (
        <ul className="divide-y">
          {recentLoans.map((loan) => (
            <li key={loan.id} className="flex items-center justify-between px-6 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{loan.loanCode}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {loan.investorName}
                </p>
              </div>
              <div className="ml-4 flex flex-col items-end gap-1">
                <span className="text-sm font-medium">
                  {formatCurrency(loan.principalAmount, loan.currency)}
                </span>
                <div className="flex items-center gap-2">
                  <StatusBadge status={loan.status} variant="loan" />
                  <span className="text-xs text-muted-foreground">
                    {formatRelative(loan.createdAt)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
