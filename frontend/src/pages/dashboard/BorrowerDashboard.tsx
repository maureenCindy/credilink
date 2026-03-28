import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { DollarSign, Clock, AlertTriangle, Landmark, Plus, CreditCard, Users } from 'lucide-react'
import apiClient from '@/api/client'
import { SampleDataBanner } from '@/components/portfolio/SampleDataBanner'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { format } from 'date-fns'

interface DashboardSummary {
  totalOwed: number
  dueThisMonth: number
  overdueAmount: number
  overdueCount: number
  activeLoans: number
  totalLenders: number
}

interface UpcomingPayment {
  id: string
  loanCode: string
  lenderName: string
  amount: number
  currency: string
  dueDate: string
  status: string
}

interface LenderSummary {
  id: string
  name: string
  activeLoans: number
  totalOutstanding: number
  currency: string
}

interface BorrowerDashboard {
  summary: DashboardSummary
  upcomingPayments: UpcomingPayment[]
  lenders: LenderSummary[]
  userName: string
}

function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount)
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    OVERDUE: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    PARTIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] || styles.PENDING}`}>
      {status}
    </span>
  )
}

export default function BorrowerDashboardPage() {
  const navigate = useNavigate()

  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['borrower-dashboard'],
    queryFn: async () => {
      const { data } = await apiClient.get('/dashboard/borrower')
      return data.data as BorrowerDashboard
    },
    staleTime: 2 * 60 * 1000,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !dashboard) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard. Please try again.
        </div>
      </div>
    )
  }

  const { summary, upcomingPayments, lenders, userName } = dashboard

  return (
    <div className="space-y-6 p-6">
      {/* Sample banner */}
      <SampleDataBanner />

      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome, {userName}
        </h1>
        <p className="text-sm text-muted-foreground">
          Here&apos;s your repayment overview.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Owed"
          value={formatCurrency(summary.totalOwed)}
          icon={<DollarSign className="h-4 w-4" />}
          color="blue"
        />
        <KpiCard
          label="Due This Month"
          value={formatCurrency(summary.dueThisMonth)}
          icon={<Clock className="h-4 w-4" />}
          color="amber"
        />
        <KpiCard
          label="Overdue"
          value={formatCurrency(summary.overdueAmount)}
          subtitle={summary.overdueCount > 0 ? `${summary.overdueCount} payment${summary.overdueCount > 1 ? 's' : ''}` : undefined}
          icon={<AlertTriangle className="h-4 w-4" />}
          color={summary.overdueCount > 0 ? 'red' : 'green'}
        />
        <KpiCard
          label="Active Loans"
          value={String(summary.activeLoans)}
          subtitle={`${summary.totalLenders} lender${summary.totalLenders !== 1 ? 's' : ''}`}
          icon={<Landmark className="h-4 w-4" />}
          color="slate"
        />
      </div>

      {/* Upcoming Payments */}
      <div className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Upcoming Payments</h2>
          <button
            onClick={() => navigate('/loans')}
            className="text-xs text-primary hover:underline"
          >
            View all loans
          </button>
        </div>
        {upcomingPayments.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted-foreground">
            No upcoming payments. You&apos;re all caught up!
          </div>
        ) : (
          <div className="divide-y divide-border">
            {upcomingPayments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <StatusBadge status={payment.status} />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {formatCurrency(payment.amount, payment.currency)}
                      <span className="ml-1 text-muted-foreground font-normal">to {payment.lenderName}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {payment.loanCode} &middot; Due {format(new Date(payment.dueDate), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Lenders */}
      <div className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">My Lenders</h2>
          <button
            onClick={() => navigate('/lenders')}
            className="text-xs text-primary hover:underline"
          >
            View all
          </button>
        </div>
        {lenders.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted-foreground">
            No lenders yet. Add your first lender to get started.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {lenders.map((lender) => (
              <div key={lender.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                    {lender.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{lender.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {lender.activeLoans} active loan{lender.activeLoans !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {formatCurrency(lender.totalOutstanding, lender.currency)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <QuickAction icon={<CreditCard className="h-4 w-4" />} label="Record Payment" onClick={() => navigate('/loans')} />
          <QuickAction icon={<Users className="h-4 w-4" />} label="Add Lender" onClick={() => navigate('/lenders/new')} />
          <QuickAction icon={<Plus className="h-4 w-4" />} label="New Loan" onClick={() => navigate('/loans/new')} />
        </div>
      </div>
    </div>
  )
}

function KpiCard({ label, value, subtitle, icon, color }: {
  label: string
  value: string
  subtitle?: string
  icon: React.ReactNode
  color: string
}) {
  const colorStyles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    slate: 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div className={`rounded-md p-1.5 ${colorStyles[color] || colorStyles.slate}`}>
          {icon}
        </div>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent transition-colors"
    >
      {icon}
      {label}
    </button>
  )
}
