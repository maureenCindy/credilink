import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { formatCurrency } from '@/lib/currency'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { PortfolioSummaryCard } from '@/components/dashboard/PortfolioSummaryCard'
import { OverdueLoansWidget } from '@/components/dashboard/OverdueLoansWidget'
import { UpcomingRepaymentsWidget } from '@/components/dashboard/UpcomingRepaymentsWidget'
import { RecentActivityFeed } from '@/components/dashboard/RecentActivityFeed'
import { CollectionRateChart } from '@/components/dashboard/CollectionRateChart'

export default function AdminDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const { data: dashboard, isLoading, isError } = useAdminDashboard()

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
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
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
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {user?.firstName}. Here's your {tenant?.name} overview.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Total Investors</p>
          <p className="mt-2 text-2xl font-bold">{dashboard.totalInvestors}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Active Loans</p>
          <p className="mt-2 text-2xl font-bold">{dashboard.totalActiveLoans}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Portfolio Value</p>
          <p className="mt-2 text-2xl font-bold">
            {formatCurrency(dashboard.totalPortfolioValue ?? 0)}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Collection Rate</p>
          <p className="mt-2 text-2xl font-bold">
            {(dashboard.collectionRate ?? 0).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Portfolio & Charts row */}
      <div className="grid gap-4 md:grid-cols-2">
        <PortfolioSummaryCard
          totalPortfolioValue={dashboard.totalPortfolioValue ?? 0}
          totalActiveLoans={dashboard.totalActiveLoans}
        />
        <CollectionRateChart collectionRate={dashboard.collectionRate ?? 0} />
      </div>

      {/* Overdue & Upcoming row */}
      <div className="grid gap-4 md:grid-cols-2">
        <OverdueLoansWidget overdueCount={dashboard.overdueLoans} />
        <UpcomingRepaymentsWidget pendingCount={dashboard.totalRepaymentsDue} />
      </div>

      {/* Recent loans */}
      <RecentActivityFeed recentLoans={recentLoans} />
    </div>
  )
}
