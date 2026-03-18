import { Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useStaffDashboard } from '@/hooks/useDashboard'
import { formatCurrency } from '@/lib/currency'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { cn } from '@/lib/utils'
import {
  ListTodo, FileText, CreditCard, Users,
  AlertTriangle, Clock, ArrowRight,
} from 'lucide-react'
import type { StaffDashboard, StaffTaskItem } from '@/types/dashboard.types'

const PRIORITY_DOT: Record<string, string> = {
  HIGH: 'bg-red-500',
  URGENT: 'bg-red-600',
  MEDIUM: 'bg-amber-500',
  LOW: 'bg-blue-400',
}

export default function LoanOfficerDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: dashboard, isLoading, isError } = useStaffDashboard()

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
        <Header name={user?.firstName} />
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  const hasSections = dashboard.tasks || dashboard.loans || dashboard.repayments || dashboard.investors

  return (
    <div className="space-y-6">
      <Header name={user?.firstName} />

      {!hasSections && (
        <div className="rounded-lg border bg-card p-8 text-center">
          <p className="text-muted-foreground">Your dashboard will appear here once your group permissions are configured.</p>
        </div>
      )}

      {/* ── Tasks Section ── */}
      {dashboard.tasks && <TasksSection data={dashboard.tasks} />}

      {/* ── Loans Section ── */}
      {dashboard.loans && <LoansSection data={dashboard.loans} />}

      {/* ── Repayments + Investors row ── */}
      {(dashboard.repayments || dashboard.investors) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {dashboard.repayments && <RepaymentsSection data={dashboard.repayments} />}
          {dashboard.investors && <InvestorsSection data={dashboard.investors} />}
        </div>
      )}
    </div>
  )
}

/* ─── Header ─── */

function Header({ name }: { name?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">My Dashboard</h1>
      <p className="text-muted-foreground">
        Welcome back{name ? `, ${name}` : ''}. Here's your overview.
      </p>
    </div>
  )
}

/* ─── Tasks Section ─── */

function TasksSection({ data }: { data: StaffDashboard['tasks'] }) {
  if (!data) return null

  return (
    <div className="space-y-4">
      <SectionHeader icon={ListTodo} title="Tasks" href="/tasks" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open" value={data.myOpen} />
        <StatCard label="In Progress" value={data.myInProgress} accent="blue" />
        <StatCard
          label="Overdue"
          value={data.myOverdue}
          accent={data.myOverdue > 0 ? 'red' : undefined}
        />
        <StatCard
          label="Due This Week"
          value={data.dueSoon}
          accent={data.dueSoon > 0 ? 'amber' : undefined}
        />
      </div>

      {data.upcomingTasks.length > 0 && (
        <div className="rounded-lg border bg-card">
          <div className="border-b px-5 py-3">
            <h4 className="text-sm font-medium">Upcoming Tasks</h4>
          </div>
          <ul className="divide-y">
            {data.upcomingTasks.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function TaskRow({ task }: { task: StaffTaskItem }) {
  return (
    <li>
      <Link
        to={`/tasks/${task.id}`}
        className="flex items-center gap-3 px-5 py-3 hover:bg-muted/30 transition-colors"
      >
        <div className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_DOT[task.priority] ?? 'bg-muted-foreground')} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{task.title}</p>
          <div className="mt-0.5 flex items-center gap-3 text-[11px] text-muted-foreground">
            {task.category && <span className="uppercase">{task.category}</span>}
            {task.dueDate && (
              <span className={cn(
                new Date(task.dueDate) < new Date() && 'text-red-600 font-medium',
              )}>
                {task.dueDate && (() => {
                  const d = new Date(task.dueDate)
                  const now = new Date()
                  const diff = Math.ceil((d.getTime() - now.getTime()) / 86400000)
                  if (diff < 0) return `${Math.abs(diff)}d overdue`
                  if (diff === 0) return 'Due today'
                  if (diff === 1) return 'Due tomorrow'
                  return `Due in ${diff}d`
                })()}
              </span>
            )}
          </div>
        </div>
        <span className={cn(
          'rounded-full px-2 py-0.5 text-[10px] font-medium',
          task.status === 'OPEN' && 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
          task.status === 'IN_PROGRESS' && 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
          task.status === 'COMPLETED' && 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
          task.status === 'CANCELLED' && 'bg-muted text-muted-foreground',
        )}>
          {task.status.replace('_', ' ')}
        </span>
      </Link>
    </li>
  )
}

/* ─── Loans Section ─── */

function LoansSection({ data }: { data: StaffDashboard['loans'] }) {
  if (!data) return null

  const recentLoans = (data.recentLoans ?? []).map((loan) => ({
    id: loan.id,
    loanCode: loan.loanCode,
    investorName: loan.investorName,
    investorInitials: loan.investorInitials,
    principalAmount: typeof loan.principalAmount === 'string' ? parseFloat(loan.principalAmount) : loan.principalAmount,
    currency: loan.currency,
    status: loan.status,
    createdAt: loan.createdAt,
  }))

  return (
    <div className="space-y-4">
      <SectionHeader icon={FileText} title="Loans" href="/loans" />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Active Loans" value={data.myActiveLoans} accent="blue" />
        <StatCard label="Total Loans" value={data.myTotalLoans} />
      </div>

      {recentLoans.length > 0 && (
        <div className="rounded-lg border bg-card">
          <div className="border-b px-5 py-3">
            <h4 className="text-sm font-medium">Recent Loans</h4>
          </div>
          <ul className="divide-y">
            {recentLoans.map((loan) => (
              <li key={loan.id}>
                <Link
                  to={`/loans/${loan.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                      {loan.investorInitials || loan.investorName?.split(' ').map((n: string) => n.charAt(0)).join('').slice(0, 2) || '??'}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium font-mono">{loan.loanCode}</p>
                      {loan.investorName && loan.investorName !== '****' && (
                        <p className="truncate text-xs text-muted-foreground">{loan.investorName}</p>
                      )}
                    </div>
                  </div>
                  <div className="ml-4 flex items-center gap-3">
                    <span className="text-sm font-medium tabular-nums">
                      {formatCurrency(loan.principalAmount, loan.currency)}
                    </span>
                    <StatusBadge status={loan.status} variant="loan" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ─── Repayments Section ─── */

function RepaymentsSection({ data }: { data: StaffDashboard['repayments'] }) {
  if (!data) return null

  return (
    <div className="space-y-4">
      <SectionHeader icon={CreditCard} title="Repayments" />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            Overdue
          </div>
          <p className={cn('mt-1 text-2xl font-bold tabular-nums', data.overdueCount > 0 ? 'text-red-600' : '')}>
            {data.overdueCount}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Amount: {data.overdueAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4 text-amber-500" />
            Due This Week
          </div>
          <p className={cn('mt-1 text-2xl font-bold tabular-nums', data.dueThisWeek > 0 ? 'text-amber-600' : '')}>
            {data.dueThisWeek}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Amount: {data.dueThisWeekAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>
    </div>
  )
}

/* ─── Investors Section ─── */

function InvestorsSection({ data }: { data: StaffDashboard['investors'] }) {
  if (!data) return null

  return (
    <div className="space-y-4">
      <SectionHeader icon={Users} title="Investors" href="/investors" />
      <div className="rounded-lg border bg-card p-5">
        <p className="text-sm text-muted-foreground">Total Investors</p>
        <p className="mt-1 text-2xl font-bold">{data.totalInvestors}</p>
      </div>
    </div>
  )
}

/* ─── Shared Components ─── */

function SectionHeader({ icon: Icon, title, href }: { icon: typeof ListTodo; title: string; href?: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {href && (
        <Link to={href} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: 'red' | 'amber' | 'blue' }) {
  const valueColor = accent === 'red' ? 'text-red-600' : accent === 'amber' ? 'text-amber-600' : accent === 'blue' ? 'text-blue-600' : ''
  return (
    <div className="rounded-lg border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', valueColor)}>{value}</p>
    </div>
  )
}
