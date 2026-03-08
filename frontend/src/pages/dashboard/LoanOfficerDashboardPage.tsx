import { useAuthStore } from '@/stores/auth.store'
import { useLoanOfficerDashboard } from '@/hooks/useDashboard'
import { formatCurrency } from '@/lib/currency'
import { formatRelative } from '@/lib/date'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { StatusBadge } from '@/components/common/StatusBadge'

export default function LoanOfficerDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: dashboard, isLoading, isError } = useLoanOfficerDashboard()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back, {user?.firstName}.
          </p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  const recentLoans = (dashboard.recentLoans ?? []).map((loan) => ({
    id: loan.id,
    loanCode: loan.loanCode,
    investorName: loan.investorName,
    principalAmount: typeof loan.principalAmount === 'string' ? parseFloat(loan.principalAmount) : loan.principalAmount,
    currency: loan.currency,
    status: loan.status,
    createdAt: loan.createdAt,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {user?.firstName}. Here's your loan portfolio overview.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">My Active Loans</p>
          <p className="mt-2 text-2xl font-bold">{dashboard.myActiveLoans}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">My Total Loans</p>
          <p className="mt-2 text-2xl font-bold">{dashboard.myTotalLoans}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">My Overdue Loans</p>
          <p className="mt-2 text-2xl font-bold">{dashboard.myOverdueLoans}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">My Collection Rate</p>
          <p className="mt-2 text-2xl font-bold">
            {(dashboard.myCollectionRate ?? 0).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Recent loans */}
      {recentLoans.length > 0 && (
        <div className="rounded-lg border bg-card">
          <div className="border-b px-6 py-4">
            <h3 className="text-sm font-medium">My Recent Loans</h3>
          </div>
          <ul className="divide-y">
            {recentLoans.map((loan) => (
              <li
                key={loan.id}
                className="flex items-center justify-between px-6 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {loan.loanCode}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {loan.investorName}
                  </p>
                </div>
                <div className="ml-4 flex flex-col items-end gap-1">
                  <span className="text-sm font-medium">
                    {formatCurrency(loan.principalAmount, loan.currency)}
                  </span>
                  <StatusBadge status={loan.status} />
                  <span className="text-xs text-muted-foreground">
                    {formatRelative(loan.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recentLoans.length === 0 && (
        <div className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
          No loans assigned to you yet.
        </div>
      )}
    </div>
  )
}
