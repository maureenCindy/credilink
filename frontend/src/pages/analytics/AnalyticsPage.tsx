import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  DollarSign, Clock, AlertTriangle, TrendingUp, ArrowRight,
  CheckCircle2, BarChart3, Flame, Snowflake,
  Calendar, Zap, Info, Wallet, CheckSquare,
} from 'lucide-react'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { cn } from '@/lib/utils'
import apiClient from '@/api/client'
import { useActivePortfolio, usePortfolioCurrency } from '@/stores/portfolio.store'
import { formatCurrency } from '@/lib/format'
import { MoneyValue } from '@/components/common/MoneyValue'

// ── Types ──

interface AnalyticsData {
  overview: OverviewTab
  costExposure: CostExposureTab
  performance: PerformanceTab
}

interface OverviewTab {
  atAGlance: {
    totalObligations: number; activeExposure: number; thisPeriodDue: number; paidThisPeriod: number
    collectionGap: number; overdue: number; overdueCount: number; nextPeriodDue: number
    maturingInRange: number; maturingInRangeCount: number
    onTrackRate: number; periodLabel: string; nextPeriodLabel: string; rangeStart: string; rangeEnd: string
  }
  periodTrend: { label: string; due: number; paid: number }[]
  obligationsByLender: { lenderName: string; lenderCode: string; outstanding: number; currency: string; activeLoans: number; percentage: number }[]
  maturityTimeline: { loanCode: string; lenderName: string; maturityDate: string; maturityAmount: number | null; currency: string; daysRemaining: number }[]
  next14DaysDue: { date: string; amount: number; count: number; currency: string }[]
  repaymentReminderOffsets: number[]
  overdueAgeing: {
    under7Days: { count: number; amount: number }
    days7to30: { count: number; amount: number }
    over30Days: { count: number; amount: number }
  }
  priorityActions: { severity: string; title: string; message: string; amount?: number; currency?: string; loanCode?: string; lenderName?: string; dueDate?: string }[]
  nextPayment?: { loanCode: string; lenderName: string; dueDate: string; amount: number; currency: string; daysUntilDue: number } | null
}

interface CostExposureTab {
  summary: { totalInterestCost: number; avgEffectiveRate: number; mostExpensiveLoan: string | null; mostExpensiveRate: number | null; cheapestLoan: string | null; cheapestRate: number | null }
  loanCosts: { loanCode: string; lenderName: string; currency: string; principal: number; interestRate: number; totalInterest: number; monthlyRepayment: number | null; totalCost: number; remainingPeriods: number; interestModel: string | null }[]
  lenderExposure: { lenderName: string; lenderCode: string; currency: string; totalPrincipal: number; totalInterest: number; avgRate: number; loanCount: number; exposurePercent: number; avgRemainingMonths: number }[]
}

interface PerformanceTab {
  onTrackRate: number; onTimeStreak: number; bestStreak: number; avgDaysToPay: number | null
  totalScheduled: number; totalPaidOnTime: number; totalOverdue: number
  current3MonthsOnTimeRate: number | null
  prior3MonthsOnTimeRate: number | null
  periodScorecard: { label: string; due: number; paidOnTime: number; overdue: number; rating: string }[]
  lenderPerformance: { lenderName: string; lenderCode: string; totalScheduled: number; paidOnTime: number; onTimeRate: number; avgDaysToPay: number | null }[]
  loanPerformance: { loanCode: string; lenderName: string; totalScheduled: number; paidOnTime: number; onTimeRate: number; avgDaysToPay: number | null }[]
}

interface TaskAnalytics {
  periodLabel: string
  periodStart: string
  periodEnd: string
  onTimeCompletionRate: number | null
  onTimeCompletedCount: number
  totalCompletedInPeriod: number
  currentlyOverdue: { total: number; under7Days: number; days7to30: number; over30Days: number }
  previousOverdueCount: number
  throughput: { periodLabel: string; created: number; completed: number }[]
  assigneeLeaderboard: { userId: string; name: string; completedCount: number }[]
  medianTurnaroundDays: number | null
  completionMix: { auto: number; manual: number }
  tasksByCategory: {
    open: { repayment: number; document: number; custom: number }
    completed: { repayment: number; document: number; custom: number }
  }
  mostOverdueTasks: { id: string; title: string; loanCode: string | null; daysOverdue: number; priority: string; category: string | null; assigneeName: string | null }[]
}

// ── Helpers ──

const fmt = (n: number, currency: string) => formatCurrency(n, currency, 0)

const TIMEFRAMES = [
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'NEXT_30_DAYS', label: 'Next 30 Days' },
  { value: 'THIS_QUARTER', label: 'This Quarter' },
  { value: 'YEAR_TO_DATE', label: 'Year to Date' },
  { value: 'LAST_12_MONTHS', label: 'Last 12 Months' },
  { value: 'CUSTOM', label: 'Custom Range' },
] as const

const GROUP_BY = [
  { value: 'WEEK', label: 'Week' },
  { value: 'MONTH', label: 'Month' },
  { value: 'QUARTER', label: 'Quarter' },
  { value: 'YEAR', label: 'Year' },
]

const TABS = [
  { key: 'overview', label: 'Overview', icon: BarChart3 },
  { key: 'cost', label: 'Cost & Exposure', icon: DollarSign },
  { key: 'performance', label: 'Performance', icon: TrendingUp },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare },
] as const

type TabKey = typeof TABS[number]['key']

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function selectedRange(timeframe: string, customFrom: string, customTo: string) {
  const today = new Date()
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3
  const startOfQuarter = new Date(today.getFullYear(), quarterStartMonth, 1)
  const endOfQuarter = new Date(today.getFullYear(), quarterStartMonth + 3, 0)

  switch (timeframe) {
    case 'NEXT_30_DAYS':
      return { from: isoDate(today), to: isoDate(addDays(today, 30)) }
    case 'THIS_QUARTER':
      return { from: isoDate(startOfQuarter), to: isoDate(endOfQuarter) }
    case 'YEAR_TO_DATE':
      return { from: isoDate(new Date(today.getFullYear(), 0, 1)), to: isoDate(today) }
    case 'LAST_12_MONTHS':
      return { from: isoDate(addDays(new Date(today.getFullYear(), today.getMonth() - 12, today.getDate()), 1)), to: isoDate(today) }
    case 'CUSTOM':
      return customTo < customFrom ? { from: customTo, to: customFrom } : { from: customFrom, to: customTo }
    case 'THIS_MONTH':
    default:
      return { from: isoDate(startOfMonth), to: isoDate(endOfMonth) }
  }
}

function formatDateShort(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

// ── Shared Components ──

type CardProps = {
  label: string
  sub?: string
  icon: React.ReactNode
  color: string
  info?: string
} & (
  | { value: string; amount?: never; currency?: never; decimals?: never }
  | { amount: number; currency: string; decimals?: number; value?: never }
)

function Card({ label, sub, icon, color, info, ...rest }: CardProps) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
  }
  const isMoney = 'amount' in rest && rest.amount !== undefined
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 text-xs font-medium text-muted-foreground">
          <span className="truncate">{label}</span>
          {info && (
            <span className="group relative shrink-0">
              <Info className="h-3 w-3 cursor-help text-muted-foreground/50 hover:text-muted-foreground" />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-normal rounded-lg border bg-popover px-3 py-2 text-xs font-normal text-popover-foreground shadow-md opacity-0 transition-opacity group-hover:opacity-100 w-52">
                {info}
              </span>
            </span>
          )}
        </span>
        <div className={`shrink-0 rounded-md p-1.5 ${colors[color] || colors.slate}`}>{icon}</div>
      </div>
      {isMoney ? (
        <div className="mt-2 text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
          <MoneyValue amount={rest.amount!} currency={rest.currency!} decimals={rest.decimals ?? 0} />
        </div>
      ) : (
        <p
          className="mt-2 break-words text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl"
          title={rest.value}
        >
          {rest.value}
        </p>
      )}
      {sub && <p className="truncate text-xs text-muted-foreground" title={sub}>{sub}</p>}
    </div>
  )
}

function Section({ title, sub, info, children }: { title: string; sub?: string; info?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          {title}
          {info && (
            <span className="group relative">
              <Info className="h-3 w-3 cursor-help text-muted-foreground/50 hover:text-muted-foreground" />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 whitespace-normal rounded-lg border bg-popover px-3 py-2 text-xs font-normal text-popover-foreground shadow-md opacity-0 transition-opacity group-hover:opacity-100">
                {info}
              </span>
            </span>
          )}
        </h3>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 1: Overview
// ══════════════════════════════════════════

/**
 * Tiny status banner: shows the user when they'll be reminded before each repayment due date,
 * or warns when no repayment reminders are configured (an easy way to miss a due date).
 *
 * Offsets come from active REPAYMENT_DUE_SOON subscriptions. "0" means "on the due day"; we
 * group it separately from pre-due offsets so the sentence reads naturally — "0d before due"
 * is awkward English and obscures that the alert lands the morning of, not the day prior.
 */
function ReminderChip({ offsets }: { offsets: number[] }) {
  if (offsets.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 px-4 py-2.5 flex items-center gap-2 text-xs">
        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
        <span className="text-amber-900 dark:text-amber-200">
          <strong>Loan Repayment Reminders not set.</strong> Open Portfolio Settings → Notifications to subscribe so you don't miss a due date.
        </span>
      </div>
    )
  }
  const preDue = offsets.filter((o) => o > 0).sort((a, b) => b - a)
  const onDue = offsets.includes(0)
  const preDueLabel = preDue.length > 0
    ? `${preDue.map((o) => `${o}d`).join(', ')} before each due date`
    : null
  const summary = preDueLabel && onDue
    ? `${preDueLabel}, plus on the due day`
    : preDueLabel ?? 'on the due day'
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30 px-4 py-2.5 flex items-center gap-2 text-xs">
      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
      <span className="text-emerald-900 dark:text-emerald-200">
        <strong>Loan Repayment Reminders:</strong> {summary}.
      </span>
    </div>
  )
}

/**
 * Bar chart of due amounts for the next 14 days. Bars are scaled to the max non-zero day so
 * shape is preserved even when the largest day is small. Today's bar is highlighted in primary
 * colour; future days in muted blue. Empty days render as a thin baseline so the cadence is
 * visible (the user can see "next 5 days have nothing, then a heavy Tuesday").
 */
function Next14DaysChart({ entries, currency }: { entries: { date: string; amount: number; count: number; currency: string }[]; currency: string }) {
  const maxAmount = Math.max(...entries.map((e) => e.amount), 0)
  const todayIso = new Date().toISOString().slice(0, 10)
  const total = entries.reduce((s, e) => s + e.amount, 0)
  if (total === 0) {
    return <p className="text-sm text-muted-foreground text-center py-6">No repayments scheduled in the next 14 days.</p>
  }
  return (
    <div role="group" aria-label="Repayments due in next 14 days">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-xs text-muted-foreground">Total over 14 days</p>
        <p className="text-sm font-semibold tabular-nums">{fmt(total, currency)}</p>
      </div>
      <div className="flex items-end gap-1.5 h-32">
        {entries.map((e) => {
          const heightPct = maxAmount > 0 ? Math.max(2, (e.amount / maxAmount) * 100) : 2
          const isToday = e.date === todayIso
          const day = new Date(e.date).toLocaleDateString('en-US', { weekday: 'narrow' })
          const dayNum = new Date(e.date).getDate()
          const ariaLabel = `${e.date}: ${fmt(e.amount, e.currency)}, ${e.count} payment${e.count === 1 ? '' : 's'}${isToday ? ' (today)' : ''}`
          return (
            <div
              key={e.date}
              className="flex-1 flex flex-col items-center gap-1 group"
              title={ariaLabel}
              role="img"
              aria-label={ariaLabel}
            >
              <div className="w-full flex-1 flex items-end">
                <div
                  className={cn(
                    'w-full rounded-t transition-all',
                    e.amount === 0
                      ? 'bg-muted'
                      : isToday
                        ? 'bg-primary'
                        : 'bg-blue-400 dark:bg-blue-500 group-hover:bg-blue-500 dark:group-hover:bg-blue-400'
                  )}
                  style={{ height: `${heightPct}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="text-[9px] text-muted-foreground leading-tight text-center" aria-hidden="true">
                <div>{day}</div>
                <div className={cn('tabular-nums', isToday && 'font-semibold text-primary')}>{dayNum}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Extracted so the same row markup is used both in the top-5 preview on the overview card
// and in the "View all" modal — keeps the visual exactly identical.
function LenderRow({ l }: { l: OverviewTab['obligationsByLender'][number] }) {
  return (
    <div className="px-5 py-3">
      <div className="flex items-center justify-between mb-1.5">
        <div><span className="text-sm font-medium">{l.lenderName}</span><span className="ml-2 text-xs text-muted-foreground">{l.activeLoans} loan(s)</span></div>
        <div className="text-right"><span className="text-sm font-semibold tabular-nums">{fmt(l.outstanding, l.currency)}</span><span className="ml-2 text-xs text-muted-foreground">{l.percentage}%</span></div>
      </div>
      <div className="h-2 w-full rounded-full bg-muted"><div className="h-2 rounded-full bg-blue-500 dark:bg-blue-400 transition-all" style={{ width: `${l.percentage}%` }} /></div>
    </div>
  )
}

function MaturityRow({ e }: { e: OverviewTab['maturityTimeline'][number] }) {
  const c = e.daysRemaining <= 30
    ? 'border-red-400 bg-red-50 dark:bg-red-950'
    : e.daysRemaining <= 90
      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950'
      : 'border-blue-400 bg-blue-50 dark:bg-blue-950'
  return (
    <div className="flex items-start gap-3 pl-7 relative">
      <div className={`absolute left-1.5 top-2 h-3 w-3 rounded-full border-2 ${c}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{e.loanCode}</span>
          {e.maturityAmount != null && <span className="text-sm font-semibold tabular-nums">{fmt(e.maturityAmount, e.currency)}</span>}
        </div>
        <p className="text-xs text-muted-foreground">{e.lenderName} &middot; {new Date(e.maturityDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} &middot; {e.daysRemaining}d</p>
      </div>
    </div>
  )
}

// Lightweight inline modal — same styling as the existing portfolio-settings modals so we
// stay consistent without pulling in a new dialog primitive. Click-outside + Esc close.
function ListModal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="mt-12 w-full max-w-2xl rounded-2xl border bg-card shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" /></svg>
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

function OverviewView({ data, currency, affordability }: { data: OverviewTab; currency: string; affordability?: any }) {
  const m = data.atAGlance
  // Top-5 + drill-down: the overview cards stay scannable and any larger list opens in a modal.
  // 5 is the most aggressive pruning that still shows enough concentration signal for risk.
  const TOP_N = 5
  const [openListModal, setOpenListModal] = useState<'lenders' | 'maturity' | null>(null)
  const lendersTop = data.obligationsByLender.slice(0, TOP_N)
  const lendersExtra = Math.max(0, data.obligationsByLender.length - TOP_N)
  const maturityTop = data.maturityTimeline.slice(0, TOP_N)
  const maturityExtra = Math.max(0, data.maturityTimeline.length - TOP_N)
  return (
    <div className="space-y-6">
      {/* At a Glance */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Card label="Outstanding" amount={m.activeExposure} currency={currency} icon={<DollarSign className="h-4 w-4" />} color="blue" info="Estimated remaining repayment exposure across active loans. Paid and waived schedules are excluded when repayment schedules exist." />
        <Card label="Due in Range" amount={m.thisPeriodDue} currency={currency} sub={m.periodLabel} icon={<Clock className="h-4 w-4" />} color="amber" info="Repayments scheduled inside the selected timeframe." />
        <Card label="Paid in Range" amount={m.paidThisPeriod} currency={currency} sub="verified payments" icon={<CheckCircle2 className="h-4 w-4" />} color="green" info="Verified repayments recorded inside the selected timeframe." />
        <Card label="Still to Pay" amount={m.collectionGap} currency={currency} sub="due minus paid" icon={<Wallet className="h-4 w-4" />} color={m.collectionGap > 0 ? 'amber' : 'green'} info="The gap between what is due in the selected range and verified payments recorded in that range." />
        <Card label="Overdue Now" amount={m.overdue} currency={currency} sub={m.overdueCount > 0 ? `${m.overdueCount} payment(s)` : 'none'} icon={<AlertTriangle className="h-4 w-4" />} color={m.overdueCount > 0 ? 'red' : 'green'} info="Repayments that are already past due and not fully paid or waived. Clear these first." />
        <Card label="Next Payment" amount={data.nextPayment?.amount ?? 0} currency={data.nextPayment?.currency ?? currency} sub={data.nextPayment ? `${data.nextPayment.loanCode} · ${data.nextPayment.daysUntilDue}d` : 'none scheduled'} icon={<ArrowRight className="h-4 w-4" />} color="purple" info="The next unpaid repayment due from today." />
      </div>

      {/* Reminder chip — confirmation that the system will alert the user before the next due date.
          Sourced from active REPAYMENT_DUE_SOON subscriptions. Empty list = silent system. */}
      {data.nextPayment && <ReminderChip offsets={data.repaymentReminderOffsets} />}

      {/* Forward-looking daily breakdown for the next 14 days — turns the "Due in Range"
          summary into a planning view. Heavy days stand out and gaps signal breathing room. */}
      <Section
        title="Next 14 Days"
        sub="Daily repayment breakdown for cash-flow planning"
        info="Each bar shows the total scheduled for that day. Tall bars are heavy days; tap a bar to see which loans are due."
      >
        <div className="p-5">
          <Next14DaysChart entries={data.next14DaysDue} currency={currency} />
        </div>
      </Section>

      {data.priorityActions.length > 0 && (
        <Section
          title="Priority Actions"
          sub="What to handle first to avoid or clear overdue repayments"
          info="Overdue repayments are prioritised first, then upcoming repayments and maturity pressure inside the selected range."
        >
          <div className="divide-y divide-border">
            {data.priorityActions.map((action, index) => (
              <div key={`${action.title}-${action.loanCode}-${index}`} className="flex items-start justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                      action.severity === 'URGENT' || action.severity === 'HIGH' ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                        : action.severity === 'MEDIUM' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    )}>
                      {action.severity}
                    </span>
                    <p className="truncate text-sm font-semibold">{action.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {action.loanCode} · {action.lenderName} · {action.message}
                    {action.dueDate ? ` · ${new Date(action.dueDate).toLocaleDateString()}` : ''}
                  </p>
                </div>
                {action.amount != null && (
                  <div className="shrink-0 text-right text-sm font-semibold tabular-nums">
                    <MoneyValue amount={action.amount} currency={action.currency ?? currency} decimals={0} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Period Trend */}
      {data.periodTrend.length > 0 && (
        <Section
          title="Period Trend"
          sub="Due vs paid inside the selected timeframe"
          info="Side-by-side bars per period. The blue bar is what was scheduled; the green bar is what you actually paid. When green tracks blue, you're keeping up; large gaps mean falling behind."
        >
          <div className="p-5">
            <TrendBars entries={data.periodTrend} currency={currency} />
          </div>
        </Section>
      )}

      {m.overdueCount > 0 && (
        <Section
          title="Overdue Ageing"
          sub="How long missed repayments have been outstanding"
          info="Older overdue repayments carry more operational risk. Prioritise the 30+ day bucket first, then 7-30 days."
        >
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            <AgeingBucket label="1-6 days" bucket={data.overdueAgeing.under7Days} currency={currency} tone="amber" />
            <AgeingBucket label="7-30 days" bucket={data.overdueAgeing.days7to30} currency={currency} tone="orange" />
            <AgeingBucket label="30+ days" bucket={data.overdueAgeing.over30Days} currency={currency} tone="red" />
          </div>
        </Section>
      )}

      {/* Two-column: Lenders + Maturity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {data.obligationsByLender.length > 0 && (
          <Section
            title="Obligations by Lender"
            sub={`Top ${Math.min(TOP_N, data.obligationsByLender.length)} of ${data.obligationsByLender.length} by outstanding balance`}
            info="Where your debt sits today, broken down by who you owe. Concentration with one lender is a refinance risk — diversifying is healthier."
          >
            <div className="divide-y divide-border">
              {lendersTop.map((l) => <LenderRow key={l.lenderCode} l={l} />)}
            </div>
            {lendersExtra > 0 && (
              <button
                onClick={() => setOpenListModal('lenders')}
                className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
              >
                View all {data.obligationsByLender.length} lenders
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </Section>
        )}

        {data.maturityTimeline.length > 0 && (
          <Section
            title="Maturity Timeline"
            sub={`Next ${Math.min(TOP_N, data.maturityTimeline.length)} of ${data.maturityTimeline.length} maturities`}
            info="Loans listed by maturity date. Useful for cash-flow planning — large amounts maturing close together can create a payment cliff."
          >
            <div className="p-5">
              <div className="relative space-y-3">
                <div className="absolute left-3 top-0 bottom-0 w-px bg-border" />
                {maturityTop.map((e) => <MaturityRow key={e.loanCode} e={e} />)}
              </div>
            </div>
            {maturityExtra > 0 && (
              <button
                onClick={() => setOpenListModal('maturity')}
                className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
              >
                View all {data.maturityTimeline.length} maturities
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </Section>
        )}
      </div>

      {openListModal === 'lenders' && (
        <ListModal
          title="Obligations by Lender"
          subtitle="Outstanding balance per lender"
          onClose={() => setOpenListModal(null)}
        >
          <div className="divide-y divide-border">
            {data.obligationsByLender.map((l) => <LenderRow key={l.lenderCode} l={l} />)}
          </div>
        </ListModal>
      )}

      {openListModal === 'maturity' && (
        <ListModal
          title="Maturity Timeline"
          subtitle={`${data.maturityTimeline.length} loans by maturity date`}
          onClose={() => setOpenListModal(null)}
        >
          <div className="p-5">
            <div className="relative space-y-3">
              <div className="absolute left-3 top-0 bottom-0 w-px bg-border" />
              {data.maturityTimeline.map((e) => <MaturityRow key={e.loanCode} e={e} />)}
            </div>
          </div>
        </ListModal>
      )}

      {/* Repayment Capacity */}
      <div>
        <Section
          title="Repayment Capacity"
          sub="Based on your financial profile and this portfolio's budget allocation"
          info="Your repayment headroom after applying this portfolio's income and expense allocation ratios from Portfolio Settings → Budget Allocation."
        >
          {affordability?.isProfileConfigured ? (() => {
            const allocIncome = parseFloat(affordability.allocatedIncome ?? '0')
            const existing = parseFloat(affordability.existingMonthlyRepayments ?? '0')
            const maxSafe = parseFloat(affordability.maxSafeInstalment ?? '0')
            const remaining = parseFloat(affordability.remainingCapacity ?? '0')
            const dti = allocIncome > 0 ? (existing / allocIncome) * 100 : 0
            const capacityUsed = maxSafe > 0 ? (existing / maxSafe) * 100 : 0
            return (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">Allocated Income</p>
                    <p className="mt-1 text-lg font-semibold">{fmt(allocIncome, currency)}</p>
                    <p className="text-[10px] text-muted-foreground">{((parseFloat(affordability.incomeAllocationRatio ?? '1')) * 100).toFixed(0)}% budget share</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Current Repayments</p>
                    <p className="mt-1 text-lg font-semibold">{fmt(existing, currency)}</p>
                    <p className={cn('text-[10px] font-medium', dti <= 30 ? 'text-emerald-600' : dti <= 50 ? 'text-amber-600' : 'text-red-600')}>
                      DTI: {dti.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Remaining Capacity</p>
                    <p className={cn('mt-1 text-lg font-semibold', remaining > 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {fmt(remaining, currency)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{(100 - capacityUsed).toFixed(0)}% of safe limit available</p>
                  </div>
                </div>
                {/* Capacity bar */}
                <div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>Capacity used</span>
                    <span className={cn('font-medium', capacityUsed <= 60 ? 'text-emerald-600' : capacityUsed <= 85 ? 'text-amber-600' : 'text-red-600')}>{capacityUsed.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div className={cn('h-2 rounded-full transition-all', capacityUsed <= 60 ? 'bg-emerald-500' : capacityUsed <= 85 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${Math.min(100, capacityUsed)}%` }} />
                  </div>
                </div>
              </div>
            )
          })() : (
            <div className="flex items-start gap-3 p-5">
              <Wallet className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">Financial profile not configured</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Set your income and expenses in <a href="/settings" className="text-primary hover:underline">Settings → Financial Profile</a>, then use Portfolio Settings → Budget Allocation to decide how much of that capacity belongs to this portfolio.</p>
              </div>
            </div>
          )}
        </Section>
      </div>
    </div>
  )
}

function AgeingBucket({ label, bucket, currency, tone }: { label: string; bucket: { count: number; amount: number }; currency: string; tone: 'amber' | 'orange' | 'red' }) {
  const toneClass = tone === 'red'
    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300'
    : tone === 'orange'
      ? 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/30 dark:text-orange-300'
      : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300'
  return (
    <div className={cn('rounded-lg border px-4 py-3', toneClass)}>
      <p className="text-xs font-medium">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums"><MoneyValue amount={bucket.amount} currency={currency} decimals={0} /></p>
      <p className="text-xs opacity-80">{bucket.count} repayment(s)</p>
    </div>
  )
}

function TrendBars({ entries, currency }: { entries: { label: string; due: number; paid: number }[]; currency: string }) {
  const maxVal = Math.max(...entries.flatMap(e => [e.due, e.paid]), 1)
  return (
    <>
      <div className="flex items-end gap-3" style={{ height: 200 }}>
        {entries.map((e, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full items-end justify-center gap-1" style={{ height: 180 }}>
              <div className="w-5 rounded-t bg-blue-200 dark:bg-blue-900 transition-all" style={{ height: Math.max((e.due / maxVal) * 180, 2) }} title={`Due: ${fmt(e.due, currency)}`} />
              <div className="w-5 rounded-t bg-green-400 dark:bg-green-600 transition-all" style={{ height: Math.max((e.paid / maxVal) * 180, 2) }} title={`Paid: ${fmt(e.paid, currency)}`} />
            </div>
            <span className="text-[10px] text-muted-foreground text-center leading-tight">{e.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-6 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-blue-200 dark:bg-blue-900" />Due</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-green-400 dark:bg-green-600" />Paid</span>
      </div>
    </>
  )
}

// ══════════════════════════════════════════
// Tab 2: Cost & Exposure
// ══════════════════════════════════════════

// Refinance threshold: a loan is a candidate if the rate exceeds the benchmark AND there are
// enough remaining periods that refinancing costs (legal, time) are worth amortising. 6 months
// is a conservative cutoff — anything shorter and the savings rarely justify the friction.
const REFINANCE_MIN_PERIODS = 6
// A single lender holding > 40% of total principal is the diversification line in the sand —
// matches the same threshold used on the loan-detail concentration check.
const CONCENTRATION_THRESHOLD = 40

function CostExposureView({ data, currency, benchmarkRate }: { data: CostExposureTab; currency: string; benchmarkRate?: string }) {
  const s = data.summary
  const bench = benchmarkRate ? parseFloat(benchmarkRate) : null
  const TOP_N = 10
  const [openModal, setOpenModal] = useState<'loans' | 'lenders' | null>(null)
  const loanCostsTop = data.loanCosts.slice(0, TOP_N)
  const loanCostsExtra = Math.max(0, data.loanCosts.length - TOP_N)
  const lenderExposureTop = data.lenderExposure.slice(0, TOP_N)
  const lenderExposureExtra = Math.max(0, data.lenderExposure.length - TOP_N)

  // Refinance candidates — loans materially above benchmark with enough runway to make a
  // refinance worthwhile. Sorted by total interest desc (the candidates with the most savings
  // potential rise to the top). Empty unless a benchmark is configured.
  const refinanceCandidates = bench == null ? [] : data.loanCosts
    .filter((l) => l.interestRate > bench && l.remainingPeriods >= REFINANCE_MIN_PERIODS)
    .sort((a, b) => b.totalInterest - a.totalInterest)
    .slice(0, 3)

  // Concentration warning — flag if the top lender holds > 40% of total principal. The
  // exposure rows are already sorted desc by principal so [0] is the most concentrated.
  const topLender = data.lenderExposure[0]
  const concentrationWarning = topLender && topLender.exposurePercent > CONCENTRATION_THRESHOLD
    ? topLender
    : null

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card label="Total Interest Cost" amount={s.totalInterestCost} currency={currency} sub="across all loans" icon={<DollarSign className="h-4 w-4" />} color="red" info="The total amount of interest you'll pay across all your loans. This is the price of borrowing — lower is better." />
        <Card label="Avg Effective Rate" value={`${s.avgEffectiveRate}%`} sub="weighted by principal" icon={<TrendingUp className="h-4 w-4" />} color="amber" info="Your average interest rate across all loans, weighted by how much you borrowed from each. Bigger loans count more." />
        <Card
          label="Most Expensive"
          value={s.mostExpensiveLoan ?? '—'}
          sub={s.mostExpensiveRate != null ? `${s.mostExpensiveRate}% rate` : undefined}
          icon={<Flame className="h-4 w-4" />}
          color="red"
          info="The loan with the highest interest rate. Consider paying this one off first or refinancing to save money."
        />
        <Card
          label="Cheapest Loan"
          value={s.cheapestLoan ?? '—'}
          sub={s.cheapestRate != null ? `${s.cheapestRate}% rate` : undefined}
          icon={<Snowflake className="h-4 w-4" />}
          color="green"
          info="The loan with the lowest interest rate. This is your best deal — no rush to pay this off early."
        />
      </div>

      <Section
        title="Benchmark Rate"
        sub="Compare your borrowing cost against the portfolio benchmark"
        info="The benchmark rate comes from Portfolio Settings → Budget Allocation and helps identify expensive loans."
      >
        <div className="p-5">
          {bench != null ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Benchmark: <span className="font-semibold">{bench}% PA</span></p>
                <p className="text-xs text-muted-foreground">Average effective rate is {s.avgEffectiveRate}%.</p>
              </div>
              <span className={cn(
                'rounded px-2 py-1 text-xs font-semibold',
                s.avgEffectiveRate <= bench ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              )}>
                {s.avgEffectiveRate <= bench ? 'Below benchmark' : 'Above benchmark'}
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">No benchmark configured</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Set one in Portfolio Settings → Budget Allocation to compare loan pricing.</p>
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Refinance Candidates — only renders when there's something actionable. */}
      {refinanceCandidates.length > 0 && bench != null && (
        <RefinanceCandidatesCard candidates={refinanceCandidates} benchmark={bench} />
      )}

      {/* Loan Cost Breakdown */}
      {data.loanCosts.length > 0 && (
        <Section
          title="Loan Cost Breakdown"
          sub={loanCostsExtra > 0
            ? `Top ${TOP_N} of ${data.loanCosts.length} loans by total interest`
            : "Each loan's true cost, sorted by total interest"
          }
          info="Total interest you'll pay over each loan's lifetime, biggest first. A useful prioritisation if you're considering early repayment — paying down the loan with the highest total interest cost saves the most."
        >
          <LoanCostTable rows={loanCostsTop} benchmark={bench} />
          {loanCostsExtra > 0 && (
            <button
              onClick={() => setOpenModal('loans')}
              className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
            >
              View all {data.loanCosts.length} loans
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </Section>
      )}

      {/* Concentration warning — surfaces when one lender holds more than 40% of principal. */}
      {concentrationWarning && (
        <ConcentrationChip lender={concentrationWarning} benchmark={bench} />
      )}

      {/* Lender Exposure */}
      {data.lenderExposure.length > 0 && (
        <Section
          title="Lender Exposure"
          sub={lenderExposureExtra > 0
            ? `Top ${TOP_N} of ${data.lenderExposure.length} lenders by principal`
            : "Concentration, rates, and remaining tenure per lender"
          }
          info="Per-lender view: how much principal sits with each, the average rate they charge you, and how long until you've paid them off. High exposure with one lender at a high rate is a refinance candidate."
        >
          <LenderExposureTable rows={lenderExposureTop} />
          {lenderExposureExtra > 0 && (
            <button
              onClick={() => setOpenModal('lenders')}
              className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
            >
              View all {data.lenderExposure.length} lenders
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </Section>
      )}

      {openModal === 'loans' && (
        <ListModal
          title="Loan Cost Breakdown"
          subtitle={`${data.loanCosts.length} loans by total interest`}
          onClose={() => setOpenModal(null)}
        >
          <LoanCostTable rows={data.loanCosts} benchmark={bench} />
        </ListModal>
      )}

      {openModal === 'lenders' && (
        <ListModal
          title="Lender Exposure"
          subtitle={`${data.lenderExposure.length} lenders by principal`}
          onClose={() => setOpenModal(null)}
        >
          <LenderExposureTable rows={data.lenderExposure} />
        </ListModal>
      )}
    </div>
  )
}

// Extracted so the same table markup is used both in the card and in the View-all modal.
// Benchmark coloring: rate cell is red when above benchmark, green when ≤, neutral otherwise.
function LoanCostTable({ rows, benchmark }: { rows: CostExposureTab['loanCosts']; benchmark: number | null }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead><tr className="border-b bg-muted/50">
          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Loan</th>
          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Lender</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Principal</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Rate</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Interest</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Monthly</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Total Cost</th>
          <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Remaining</th>
        </tr></thead>
        <tbody>
          {rows.map((l) => {
            const aboveBench = benchmark != null && l.interestRate > benchmark
            const belowBench = benchmark != null && l.interestRate <= benchmark
            return (
              <tr key={l.loanCode} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-2.5 font-medium font-mono">{l.loanCode}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{l.lenderName}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{fmt(l.principal, l.currency)}</td>
                <td className={cn(
                  'px-4 py-2.5 text-right tabular-nums font-medium',
                  aboveBench && 'text-red-600 dark:text-red-400',
                  belowBench && 'text-emerald-600 dark:text-emerald-400',
                )}>{l.interestRate}%</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-red-600 dark:text-red-400">{fmt(l.totalInterest, l.currency)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{l.monthlyRepayment ? fmt(l.monthlyRepayment, l.currency) : '—'}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{fmt(l.totalCost, l.currency)}</td>
                <td className="px-4 py-2.5 text-center text-muted-foreground">{l.remainingPeriods} mo</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function LenderExposureTable({ rows }: { rows: CostExposureTab['lenderExposure'] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead><tr className="border-b bg-muted/50">
          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Lender</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Principal</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Interest</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Avg Rate</th>
          <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Loans</th>
          <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Exposure</th>
          <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Avg Remaining</th>
        </tr></thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.lenderCode} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-4 py-2.5 font-medium">{l.lenderName}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{fmt(l.totalPrincipal, l.currency)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-red-600 dark:text-red-400">{fmt(l.totalInterest, l.currency)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{l.avgRate}%</td>
              <td className="px-4 py-2.5 text-center">{l.loanCount}</td>
              <td className="px-4 py-2.5 text-right">
                <div className="flex items-center justify-end gap-2">
                  <div className="h-2 w-16 rounded-full bg-muted"><div className="h-2 rounded-full bg-amber-500" style={{ width: `${l.exposurePercent}%` }} /></div>
                  <span className="text-xs tabular-nums">{l.exposurePercent}%</span>
                </div>
              </td>
              <td className="px-4 py-2.5 text-center text-muted-foreground">{l.avgRemainingMonths} mo</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Highlights the top 3 loans where rate exceeds benchmark and there's enough runway left to
 * make refinancing worthwhile. The actionable companion to the cost table — instead of the
 * borrower scanning N rows for candidates, the system surfaces them.
 */
function RefinanceCandidatesCard({
  candidates,
  benchmark,
}: { candidates: CostExposureTab['loanCosts']; benchmark: number }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20">
      <div className="px-5 py-4 border-b border-amber-200 dark:border-amber-900/50">
        <div className="flex items-start gap-3">
          <Flame className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100">Refinance Candidates</h3>
            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200/80">
              {candidates.length} loan{candidates.length === 1 ? '' : 's'} above your benchmark of {benchmark}% with at least {REFINANCE_MIN_PERIODS} months remaining — refinancing these would save the most.
            </p>
          </div>
        </div>
      </div>
      <div className="divide-y divide-amber-200 dark:divide-amber-900/50">
        {candidates.map((c) => (
          <div key={c.loanCode} className="px-5 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-medium">{c.loanCode}</span>
                <span className="text-xs text-muted-foreground truncate">{c.lenderName}</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {c.remainingPeriods} mo remaining · est. interest {fmt(c.totalInterest, c.currency)}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="text-sm font-semibold tabular-nums text-red-600 dark:text-red-400">{c.interestRate}%</span>
              <p className="text-[11px] text-muted-foreground">+{(c.interestRate - benchmark).toFixed(1)}% over</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Concentration callout: when one lender holds > 40% of total principal, surface it with the
 * average rate they're charging. Above-benchmark concentration is the high-risk pattern;
 * we colour the chip more aggressively in that case.
 */
function ConcentrationChip({
  lender,
  benchmark,
}: { lender: CostExposureTab['lenderExposure'][number]; benchmark: number | null }) {
  const aboveBench = benchmark != null && lender.avgRate > benchmark
  const tone = aboveBench
    ? 'border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/20 text-red-900 dark:text-red-200'
    : 'border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200'
  return (
    <div className={cn('rounded-lg border px-4 py-2.5 flex items-start gap-2 text-xs', tone)}>
      <AlertTriangle className={cn('h-4 w-4 flex-shrink-0 mt-0.5', aboveBench ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400')} />
      <span>
        <strong>Concentration risk:</strong> {lender.lenderName} holds {lender.exposurePercent}% of your principal at {lender.avgRate}% avg rate
        {aboveBench && benchmark != null && <> — that's <strong>{(lender.avgRate - benchmark).toFixed(1)}% above your benchmark</strong>, a strong refinance/diversification candidate.</>}
        {!aboveBench && '. Consider diversifying with another lender for resilience.'}
      </span>
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 3: Performance
// ══════════════════════════════════════════

function PerformanceView({ data }: { data: PerformanceTab }) {
  const TOP_N = 10
  const TOP_LOAN_N = 5
  const [openModal, setOpenModal] = useState<'lenders' | 'loans' | null>(null)

  const lenderTop = data.lenderPerformance.slice(0, TOP_N)
  const lenderExtra = Math.max(0, data.lenderPerformance.length - TOP_N)
  const loanTop = data.loanPerformance.slice(0, TOP_LOAN_N)
  const loanExtra = Math.max(0, data.loanPerformance.length - TOP_LOAN_N)

  // 3-month trend: compare current 3-month rate to prior 3-month rate. Renders neutrally when
  // either side is null (insufficient history). Direction colour comes from sign of delta —
  // anything ≥ +1pt is "improving"; anything ≤ -1pt is "declining"; in between is "steady".
  const cur = data.current3MonthsOnTimeRate
  const prev = data.prior3MonthsOnTimeRate
  const trendDelta = (cur != null && prev != null) ? cur - prev : null
  const trendDirection: 'up' | 'down' | 'flat' | 'unknown' =
    trendDelta == null ? 'unknown' : trendDelta >= 1 ? 'up' : trendDelta <= -1 ? 'down' : 'flat'
  const trendColor =
    trendDirection === 'up' ? 'green' : trendDirection === 'down' ? 'red' : trendDirection === 'flat' ? 'amber' : 'slate'
  const trendValue = cur != null ? `${cur}%` : '—'
  const trendSub =
    trendDirection === 'unknown' ? 'not enough history'
    : trendDirection === 'flat' ? 'steady vs prior 3 mo'
    : trendDirection === 'up' ? `+${trendDelta!.toFixed(1)}pts vs prior 3 mo`
    : `${trendDelta!.toFixed(1)}pts vs prior 3 mo`

  return (
    <div className="space-y-6">
      {/* Hero metrics — slimmed to 4 high-signal cards. The dropped Total Scheduled / Paid On
          Time / Overdue cards are folded into the On-Track Rate sub-line; Overdue duplicates
          the Overview card so it doesn't earn a slot here. */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          label="On-Track Rate"
          value={`${data.onTrackRate}%`}
          sub={`${data.totalPaidOnTime} of ${data.totalScheduled} on time${data.totalOverdue > 0 ? ` · ${data.totalOverdue} overdue` : ''}`}
          icon={<TrendingUp className="h-4 w-4" />}
          color={data.onTrackRate >= 80 ? 'green' : data.onTrackRate >= 50 ? 'amber' : 'red'}
          info="The percentage of all your scheduled payments that you've paid on time. This is your reliability score — lenders look at this when considering refinancing."
        />
        <Card
          label="3-Month Trend"
          value={trendValue}
          sub={trendSub}
          icon={trendDirection === 'down' ? <ArrowRight className="h-4 w-4 rotate-45" /> : <TrendingUp className="h-4 w-4" />}
          color={trendColor as 'green' | 'amber' | 'red' | 'slate'}
          info="Last 3 months' on-time rate compared to the 3 months before that. Positive arrow = you're improving; negative = you're slipping."
        />
        <Card
          label="On-Time Streak"
          value={`${data.onTimeStreak}`}
          sub={data.bestStreak > 0 ? `current · best ${data.bestStreak}` : 'consecutive periods'}
          icon={<Zap className="h-4 w-4" />}
          color={data.onTimeStreak >= 3 ? 'green' : data.onTimeStreak >= 1 ? 'amber' : 'red'}
          info="How many periods in a row you've paid everything on time. The 'best' is your historical record — beat it for the next milestone."
        />
        <Card
          label="Avg Days to Pay"
          value={data.avgDaysToPay != null ? `${data.avgDaysToPay}d` : '—'}
          sub={data.avgDaysToPay != null ? (data.avgDaysToPay <= 0 ? 'paid early/on time' : 'after due date') : 'no data'}
          icon={<Calendar className="h-4 w-4" />}
          color={data.avgDaysToPay != null && data.avgDaysToPay <= 0 ? 'green' : 'amber'}
          info="On average, how many days before or after the due date you make payments. Negative means you pay early. Zero or negative is ideal."
        />
      </div>

      {/* Period Scorecard — bar chart preserves the X/Y detail in tooltips while making the
          trend visually obvious. Each bar's height = on-time rate; colour = rating. */}
      {data.periodScorecard.length > 0 && (
        <Section
          title="Period Scorecard"
          sub="On-time rate per period — taller bar means better"
          info="A bar per period (month / quarter / etc.). Bar height is the on-time rate, colour is the rating. Hover to see the exact paid-on-time / due ratio."
        >
          <div className="p-5">
            <PeriodScorecardChart entries={data.periodScorecard} />
          </div>
        </Section>
      )}

      {/* Per-Lender Performance — sorted worst first now (the relationships needing attention). */}
      {data.lenderPerformance.length > 0 && (
        <Section
          title="Performance by Lender"
          sub={lenderExtra > 0
            ? `${TOP_N} of ${data.lenderPerformance.length} lenders, worst first`
            : 'On-time rate per lender, worst first'
          }
          info="Sorted by lowest on-time rate first — the relationships most at risk are the ones to focus on. Lenders with high amounts and low on-time rates are refinance flight risks."
        >
          <div className="divide-y divide-border">
            {lenderTop.map((l) => <LenderPerfRow key={l.lenderCode} l={l} />)}
          </div>
          {lenderExtra > 0 && (
            <button
              onClick={() => setOpenModal('lenders')}
              className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
            >
              View all {data.lenderPerformance.length} lenders
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </Section>
      )}

      {/* Per-Loan Performance — catches the "one bad loan with an otherwise good lender" case. */}
      {data.loanPerformance.length > 0 && (
        <Section
          title="Performance by Loan"
          sub={loanExtra > 0
            ? `Top ${TOP_LOAN_N} of ${data.loanPerformance.length} loans, worst first`
            : 'On-time rate per loan, worst first'
          }
          info="One row per loan, sorted by lowest on-time rate first. Useful when one loan with a particular lender is consistently late but the lender's overall rate looks fine."
        >
          <div className="divide-y divide-border">
            {loanTop.map((l) => <LoanPerfRow key={l.loanCode} l={l} />)}
          </div>
          {loanExtra > 0 && (
            <button
              onClick={() => setOpenModal('loans')}
              className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
            >
              View all {data.loanPerformance.length} loans
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </Section>
      )}

      {openModal === 'lenders' && (
        <ListModal
          title="Performance by Lender"
          subtitle={`${data.lenderPerformance.length} lenders, worst first`}
          onClose={() => setOpenModal(null)}
        >
          <div className="divide-y divide-border">
            {data.lenderPerformance.map((l) => <LenderPerfRow key={l.lenderCode} l={l} />)}
          </div>
        </ListModal>
      )}

      {openModal === 'loans' && (
        <ListModal
          title="Performance by Loan"
          subtitle={`${data.loanPerformance.length} loans, worst first`}
          onClose={() => setOpenModal(null)}
        >
          <div className="divide-y divide-border">
            {data.loanPerformance.map((l) => <LoanPerfRow key={l.loanCode} l={l} />)}
          </div>
        </ListModal>
      )}
    </div>
  )
}

/** Row markup shared between the in-card top-N preview and the View-all modal. */
function LenderPerfRow({ l }: { l: PerformanceTab['lenderPerformance'][number] }) {
  const rateColor = l.onTimeRate >= 80 ? 'text-green-600 dark:text-green-400' : l.onTimeRate >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
  const barColor = l.onTimeRate >= 80 ? 'bg-green-500' : l.onTimeRate >= 50 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="px-5 py-3">
      <div className="flex items-center justify-between mb-1.5">
        <div>
          <span className="text-sm font-medium">{l.lenderName}</span>
          <span className="ml-2 text-xs text-muted-foreground">{l.paidOnTime}/{l.totalScheduled} on time</span>
        </div>
        <div className="flex items-center gap-4">
          {l.avgDaysToPay != null && (
            <span className="text-xs text-muted-foreground">avg {l.avgDaysToPay}d</span>
          )}
          <span className={`text-sm font-bold tabular-nums ${rateColor}`}>{l.onTimeRate}%</span>
        </div>
      </div>
      <div className="h-2 w-full rounded-full bg-muted">
        <div className={cn('h-2 rounded-full transition-all', barColor)} style={{ width: `${l.onTimeRate}%` }} />
      </div>
    </div>
  )
}

function LoanPerfRow({ l }: { l: PerformanceTab['loanPerformance'][number] }) {
  const rateColor = l.onTimeRate >= 80 ? 'text-green-600 dark:text-green-400' : l.onTimeRate >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
  const barColor = l.onTimeRate >= 80 ? 'bg-green-500' : l.onTimeRate >= 50 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="px-5 py-3">
      <div className="flex items-center justify-between mb-1.5">
        <div>
          <span className="font-mono text-sm font-medium">{l.loanCode}</span>
          <span className="ml-2 text-xs text-muted-foreground">{l.lenderName} · {l.paidOnTime}/{l.totalScheduled} on time</span>
        </div>
        <div className="flex items-center gap-4">
          {l.avgDaysToPay != null && (
            <span className="text-xs text-muted-foreground">avg {l.avgDaysToPay}d</span>
          )}
          <span className={`text-sm font-bold tabular-nums ${rateColor}`}>{l.onTimeRate}%</span>
        </div>
      </div>
      <div className="h-2 w-full rounded-full bg-muted">
        <div className={cn('h-2 rounded-full transition-all', barColor)} style={{ width: `${l.onTimeRate}%` }} />
      </div>
    </div>
  )
}

/**
 * Bar-chart visualisation of period performance. Replaces the chip layout — same data
 * (paid/due ratio, rating colour, overdue count) but the trend reads in one glance via
 * relative bar heights. Tooltip preserves the exact numbers for keyboard / hover access.
 */
function PeriodScorecardChart({ entries }: { entries: PerformanceTab['periodScorecard'] }) {
  const rates = entries.map((e) => e.due > 0 ? Math.round((e.paidOnTime / e.due) * 100) : 0)
  return (
    <div className="flex items-end gap-1.5 h-32" role="group" aria-label="On-time payment performance per period">
      {entries.map((p, i) => {
        const rate = rates[i]
        const heightPct = Math.max(2, rate)
        const barColor = p.rating === 'GREEN' ? 'bg-green-500'
          : p.rating === 'AMBER' ? 'bg-amber-500'
          : 'bg-red-500'
        const ratingLabel = p.rating === 'GREEN' ? 'on track' : p.rating === 'AMBER' ? 'slipping' : 'falling behind'
        const ariaLabel = `${p.label}: ${p.paidOnTime} of ${p.due} on time (${rate}%, ${ratingLabel})${p.overdue > 0 ? `, ${p.overdue} overdue` : ''}`
        return (
          <div
            key={p.label}
            className="flex-1 flex flex-col items-center gap-1 group min-w-0"
            title={ariaLabel}
            role="img"
            aria-label={ariaLabel}
          >
            <div className="w-full flex-1 flex items-end">
              <div className={cn('w-full rounded-t transition-all group-hover:opacity-80', barColor)} style={{ height: `${heightPct}%` }} aria-hidden="true" />
            </div>
            <div className="text-[9px] text-muted-foreground leading-tight text-center truncate w-full" aria-hidden="true">{p.label}</div>
          </div>
        )
      })}
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 4: Tasks
// ══════════════════════════════════════════

/**
 * Category breakdown showing open + completed counts side by side. Each row is a category
 * with two stacked bars (open vs completed). Hides the row entirely when both counts are 0
 * for that category, so portfolios with no document or custom tasks don't show empty rows.
 */
function CategoryBreakdown({
  open, completed, openTotal, completedTotal,
}: {
  open: { repayment: number; document: number; custom: number }
  completed: { repayment: number; document: number; custom: number }
  openTotal: number
  completedTotal: number
}) {
  const rows = [
    { key: 'Repayment', openCount: open.repayment, completedCount: completed.repayment, color: 'bg-blue-500', dimColor: 'bg-blue-200 dark:bg-blue-900' },
    { key: 'Document', openCount: open.document, completedCount: completed.document, color: 'bg-purple-500', dimColor: 'bg-purple-200 dark:bg-purple-900' },
    { key: 'Custom', openCount: open.custom, completedCount: completed.custom, color: 'bg-slate-500', dimColor: 'bg-slate-200 dark:bg-slate-700' },
  ].filter((r) => r.openCount + r.completedCount > 0)

  const maxRowTotal = Math.max(1, ...rows.map((r) => r.openCount + r.completedCount))

  if (rows.length === 0) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">No tasks in this period.</p>
  }

  return (
    <div className="p-5 space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Open: <span className="font-semibold text-foreground">{openTotal}</span></span>
        <span>Completed: <span className="font-semibold text-foreground">{completedTotal}</span></span>
      </div>
      <div className="space-y-2">
        {rows.map((r) => {
          const widthPct = ((r.openCount + r.completedCount) / maxRowTotal) * 100
          const completedPct = (r.openCount + r.completedCount) > 0
            ? (r.completedCount / (r.openCount + r.completedCount)) * 100
            : 0
          return (
            <div key={r.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{r.key}</span>
                <span className="text-muted-foreground tabular-nums">
                  <span className="text-foreground font-medium">{r.openCount}</span> open · {r.completedCount} done
                </span>
              </div>
              <div className="flex h-2 rounded-full overflow-hidden bg-muted" style={{ width: `${widthPct}%` }} title={`${r.key}: ${r.openCount} open, ${r.completedCount} completed`}>
                <div className={cn('h-full', r.dimColor)} style={{ width: `${completedPct}%` }} />
                <div className={cn('h-full', r.color)} style={{ width: `${100 - completedPct}%` }} />
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Bar length = total tasks (open + completed). Lighter portion is completed; darker is still open.
      </p>
    </div>
  )
}

/**
 * Single row in the Most Overdue Tasks list. Used both in-card (top 5) and inside the modal
 * for the full list. Priority gets a small chip; days overdue is the visual anchor on the right.
 */
function OverdueTaskRow({ t }: { t: TaskAnalytics['mostOverdueTasks'][number] }) {
  const priorityColor =
    t.priority === 'URGENT' ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
    : t.priority === 'HIGH' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
    : t.priority === 'MEDIUM' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  // Older = redder. Past 30 days is the strongest signal something has fallen through.
  const daysColor =
    t.daysOverdue > 30 ? 'text-red-600 dark:text-red-400'
    : t.daysOverdue > 7 ? 'text-amber-600 dark:text-amber-400'
    : 'text-orange-600 dark:text-orange-400'
  return (
    <div className="px-5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium truncate">{t.title}</span>
            <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium uppercase flex-shrink-0', priorityColor)}>{t.priority}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {[t.loanCode && <span key="loan" className="font-mono">{t.loanCode}</span>, t.category, t.assigneeName].filter(Boolean).reduce<React.ReactNode[]>((acc, item, i) => {
              if (i > 0) acc.push(<span key={`sep-${i}`}> · </span>)
              acc.push(item as React.ReactNode)
              return acc
            }, [])}
            {!t.loanCode && !t.category && !t.assigneeName && 'unassigned'}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <span className={cn('text-sm font-bold tabular-nums', daysColor)}>{t.daysOverdue}d</span>
          <p className="text-[10px] text-muted-foreground">overdue</p>
        </div>
      </div>
    </div>
  )
}

function TasksView({ data }: { data?: TaskAnalytics }) {
  if (!data) return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>

  const TOP_OVERDUE_N = 5
  const [openModal, setOpenModal] = useState<'overdue' | null>(null)

  const onTimePct = data.onTimeCompletionRate
  const onTimeColor = onTimePct == null ? 'slate' : onTimePct >= 80 ? 'green' : onTimePct >= 50 ? 'amber' : 'red'
  const overdueColor = data.currentlyOverdue.total === 0 ? 'green' : 'red'
  const turnaround = data.medianTurnaroundDays
  const turnaroundColor = turnaround == null ? 'slate' : turnaround <= 1 ? 'green' : turnaround <= 3 ? 'amber' : 'red'
  const mixTotal = data.completionMix.auto + data.completionMix.manual
  const autoPct = mixTotal === 0 ? 0 : Math.round((data.completionMix.auto / mixTotal) * 100)
  const manualPct = mixTotal === 0 ? 0 : 100 - autoPct
  const maxThroughput = Math.max(1, ...data.throughput.flatMap((p) => [p.created, p.completed]))
  const maxLeader = Math.max(1, ...data.assigneeLeaderboard.map((a) => a.completedCount))

  // Tasks-by-category: open + completed totals for the inline mini-card breakdown.
  const cat = data.tasksByCategory
  const openTotal = cat.open.repayment + cat.open.document + cat.open.custom
  const completedTotal = cat.completed.repayment + cat.completed.document + cat.completed.custom
  // Dominant category in open work — surfaces in the card's sub-line.
  const openCategoryEntries = [
    { key: 'repayment', count: cat.open.repayment, color: 'bg-blue-500' },
    { key: 'document', count: cat.open.document, color: 'bg-purple-500' },
    { key: 'custom', count: cat.open.custom, color: 'bg-slate-500' },
  ]
  const dominantOpen = openCategoryEntries.reduce((best, c) => c.count > best.count ? c : best, openCategoryEntries[0])

  // Currently-overdue trend: delta vs prior window. Positive = situation worsened (more overdue
  // than before); negative = catching up. Coloured opposite the usual: shrinking overdue is good.
  const overdueDelta = data.currentlyOverdue.total - data.previousOverdueCount
  const overdueTrendLabel =
    data.previousOverdueCount === 0 && data.currentlyOverdue.total === 0 ? 'nothing past due'
    : overdueDelta === 0 ? 'no change vs prior'
    : overdueDelta > 0 ? `+${overdueDelta} vs prior period`
    : `${overdueDelta} vs prior period`

  const overdueTop = data.mostOverdueTasks.slice(0, TOP_OVERDUE_N)
  const overdueExtra = Math.max(0, data.mostOverdueTasks.length - TOP_OVERDUE_N)

  // Top assignees is meaningful only when there's a non-trivial team. For solo/two-person setups
  // (the typical borrower profile) the leaderboard is just one row — wasted real estate.
  const showAssigneeLeaderboard = data.assigneeLeaderboard.length >= 2

  return (
    <div className="space-y-6">
      {/* Top metric cards — slimmed: dropped Completed in period (its count is in the on-time
          card's sub-line). Added Tasks by category to surface what kind of work dominates. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          label="On-time completion"
          value={onTimePct == null ? '—' : `${onTimePct}%`}
          sub={`${data.onTimeCompletedCount}/${data.totalCompletedInPeriod} completed on time · ${data.periodLabel}`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          color={onTimeColor}
          info="Share of tasks completed on or before their due date in this period. Higher is better; aim for 90%+. The denominator is total completions in the window — also visible in the sub-line."
        />
        <Card
          label="Currently overdue"
          value={String(data.currentlyOverdue.total)}
          sub={
            data.currentlyOverdue.total === 0
              ? 'nothing past due'
              : `<7d: ${data.currentlyOverdue.under7Days} · 7–30d: ${data.currentlyOverdue.days7to30} · >30d: ${data.currentlyOverdue.over30Days} · ${overdueTrendLabel}`
          }
          icon={<AlertTriangle className="h-4 w-4" />}
          color={overdueColor}
          info="Open tasks past their due date right now (point-in-time, not period-bound). The trend delta compares against one window-length ago — shrinking is catching up, growing is falling behind."
        />
        <Card
          label="Median turnaround"
          value={turnaround == null ? '—' : `${turnaround}d`}
          sub={turnaround == null ? 'no completions in period' : 'created → completed'}
          icon={<Clock className="h-4 w-4" />}
          color={turnaroundColor}
          info="Median number of days from task creation to completion for tasks closed in this period. Median (not average) so a few outliers don't skew the number. Lower is faster."
        />
        <Card
          label="Open work"
          value={String(openTotal)}
          sub={openTotal === 0 ? 'queue empty' : `mostly ${dominantOpen.key} (${dominantOpen.count})`}
          icon={<CheckSquare className="h-4 w-4" />}
          color={openTotal === 0 ? 'green' : 'blue'}
          info="Tasks open right now, grouped by category. The dominant category is what currently consumes most attention — repayment-heavy means you're in collection mode; document-heavy means onboarding/KYC; custom-heavy means ad-hoc work piling up."
        />
      </div>

      {/* Auto vs manual completion mix */}
      <Section
        title="Auto vs manual completions"
        sub={`How many closures fired automatically (e.g. payment recorded, loan closed) vs were marked complete by a user · ${data.periodLabel}`}
      >
        <div className="space-y-3 p-5">
          {mixTotal === 0 ? (
            <p className="text-sm text-muted-foreground">No completions in this period.</p>
          ) : (
            <>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                <div className="bg-emerald-500 transition-all" style={{ width: `${autoPct}%` }} title={`Auto: ${data.completionMix.auto}`} />
                <div className="bg-amber-500 transition-all" style={{ width: `${manualPct}%` }} title={`Manual: ${data.completionMix.manual}`} />
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                  <span className="font-medium text-foreground">Auto · {data.completionMix.auto}</span> ({autoPct}%)
                </span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2 w-2 rounded-sm bg-amber-500" />
                  <span className="font-medium text-foreground">Manual · {data.completionMix.manual}</span> ({manualPct}%)
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Auto = closure reason is <span className="font-mono">REPAYMENT_RECORDED</span> or <span className="font-mono">AUTO_LOAN_CLOSED</span>. Manual = a user clicked Complete (or used the Force-close admin path). A rising manual share can mean the automation isn't catching cases it should.
              </p>
            </>
          )}
        </div>
      </Section>

      {/* Throughput trend */}
      <Section
        title="Throughput — created vs completed"
        sub={`Each bar = a sub-period in ${data.periodLabel.toLowerCase()}.`}
        info="If the blue (created) bars consistently outpace the green (completed), the team is falling behind. If they track each other, you're keeping up; if green leads blue, you're working through a backlog."
      >
        <div className="p-5">
          {data.throughput.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data in this period.</p>
          ) : (
            <div className="flex items-end gap-3 overflow-x-auto pb-1">
              {data.throughput.map((p, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <div className="flex h-44 items-end gap-1">
                    <div
                      className="w-5 rounded-t bg-blue-300 transition-all dark:bg-blue-800"
                      style={{ height: Math.max((p.created / maxThroughput) * 175, 2) }}
                      title={`Created: ${p.created}`}
                    />
                    <div
                      className="w-5 rounded-t bg-green-400 transition-all dark:bg-green-600"
                      style={{ height: Math.max((p.completed / maxThroughput) * 175, 2) }}
                      title={`Completed: ${p.completed}`}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground tabular-nums">{p.periodLabel}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-blue-300 dark:bg-blue-800" /> Created</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-green-400 dark:bg-green-600" /> Completed</span>
          </div>
        </div>
      </Section>

      {/* Tasks by category — open vs completed grouped breakdown. Replaces the standalone
          Completed in period card and gives the borrower a clear "what kind of work is here". */}
      <Section
        title="Tasks by category"
        sub={`Open and completed work split by category · ${data.periodLabel}`}
        info="Repayment tasks are scheduled or auto-generated for due payments. Document tasks are KYC / onboarding / proof-of-payment work. Custom is everything else — ad-hoc todos. A growing custom pile relative to the others may mean automation isn't catching cases it should."
      >
        <CategoryBreakdown open={cat.open} completed={cat.completed} openTotal={openTotal} completedTotal={completedTotal} />
      </Section>

      {/* Most overdue tasks — actionable replacement for the old role-pool / leaderboard split.
          Shows which specific tasks need attention, sorted by days overdue. */}
      {data.currentlyOverdue.total > 0 && (
        <Section
          title="Most overdue tasks"
          sub={overdueExtra > 0
            ? `Top ${TOP_OVERDUE_N} of ${data.currentlyOverdue.total} overdue, oldest first`
            : `${data.currentlyOverdue.total} task${data.currentlyOverdue.total === 1 ? '' : 's'} past due, oldest first`
          }
          info="Open tasks ranked by days past their due date. Tackling the oldest first prevents them from drifting further and triggering loan-level overdue alerts."
        >
          <div className="divide-y divide-border">
            {overdueTop.map((t) => <OverdueTaskRow key={t.id} t={t} />)}
          </div>
          {overdueExtra > 0 && (
            <button
              onClick={() => setOpenModal('overdue')}
              className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5"
            >
              View all {data.mostOverdueTasks.length} overdue tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </Section>
      )}

      {/* Top assignees — only shown when there's actually a team. Solo borrowers don't need to
          see "you completed 50 tasks, ranked #1 of 1". */}
      {showAssigneeLeaderboard && (
        <Section
          title="Top assignees"
          sub={`By completed count · ${data.periodLabel}`}
          info="Who closed the most tasks in this period. Useful for accountability and recognition. Watch for one person dominating — it can mean others are blocked or workload isn't balanced."
        >
          <div className="divide-y divide-border">
            {data.assigneeLeaderboard.map((a, idx) => (
              <div key={a.userId} className="flex items-center gap-3 px-5 py-3">
                <span className="w-5 text-xs font-semibold text-muted-foreground tabular-nums">{idx + 1}.</span>
                <span className="flex-1 truncate text-sm font-medium">{a.name}</span>
                <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(a.completedCount / maxLeader) * 100}%` }} />
                </div>
                <span className="w-10 text-right text-sm font-semibold tabular-nums">{a.completedCount}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {openModal === 'overdue' && (
        <ListModal
          title="Most overdue tasks"
          subtitle={`${data.mostOverdueTasks.length} task${data.mostOverdueTasks.length === 1 ? '' : 's'}, oldest first`}
          onClose={() => setOpenModal(null)}
        >
          <div className="divide-y divide-border">
            {data.mostOverdueTasks.map((t) => <OverdueTaskRow key={t.id} t={t} />)}
          </div>
        </ListModal>
      )}
    </div>
  )
}

// ══════════════════════════════════════════
// Main Page
// ══════════════════════════════════════════

export default function AnalyticsPage() {
  const [timeframe, setTimeframe] = useState('NEXT_30_DAYS')
  const [groupBy, setGroupBy] = useState('WEEK')
  const [customFrom, setCustomFrom] = useState(() => isoDate(new Date()))
  const [customTo, setCustomTo] = useState(() => isoDate(addDays(new Date(), 30)))
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const currency = usePortfolioCurrency()
  const portfolio = useActivePortfolio()
  const range = selectedRange(timeframe, customFrom, customTo)

  const { data: affordability } = useQuery({
    queryKey: ['affordability', portfolio?.id],
    queryFn: () => apiClient.get(`/portfolios/${portfolio!.id}/affordability`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', timeframe, groupBy, range.from, range.to],
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: AnalyticsData }>('/analytics', {
        params: { period: timeframe, groupBy, from: range.from, to: range.to },
      })
      return data.data
    },
    staleTime: 2 * 60_000,
  })

  const { data: taskAnalytics } = useQuery({
    queryKey: ['analytics', 'tasks', groupBy],
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: TaskAnalytics }>('/analytics/tasks', { params: { period: groupBy === 'QUARTER' ? 'QUARTERLY' : groupBy === 'YEAR' ? 'ANNUAL' : 'MONTHLY' } })
      return data.data
    },
    enabled: activeTab === 'tasks',
    staleTime: 2 * 60_000,
  })

  if (isLoading) return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  if (isError || !data) return (
    <div className="p-6">
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">Failed to load analytics.</div>
    </div>
  )

  // Each tab declares its own temporal contract, so the controls only render where they
  // actually do something. Hiding them elsewhere prevents the silent-dropdown effect where
  // the user changes a value and nothing visible updates.
  // - overview     → timeframe + groupBy (At-a-Glance, Period Trend, Maturing in Range)
  // - cost         → none (lifetime totals)
  // - performance  → none (all-history; could become local-controlled later)
  // - tasks        → groupBy only (rebadged as "Period" since timeframe semantics differ)
  const showTimeframe = activeTab === 'overview'
  const showGroupBy = activeTab === 'overview' || activeTab === 'tasks'
  const showAnyControls = showTimeframe || showGroupBy

  // Tab-aware sub-line clarifies what's windowed and what isn't, so the user knows what to
  // expect before they tweak anything.
  const subtitleByTab: Record<TabKey, string> = {
    overview: 'Repayment insights to help you stay ahead of due dates — adjust the timeframe below.',
    cost: 'Cost and exposure metrics over each loan\'s lifetime — not affected by date filters.',
    performance: 'Based on your full payment history — not affected by date filters.',
    tasks: 'Task analytics — adjust the period below to change the window.',
  }

  return (
    <div className="p-6">
      {/* Header + tab-aware controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Insights</h1>
          <p className="text-sm text-muted-foreground">{subtitleByTab[activeTab]}</p>
        </div>
        {showAnyControls && (
          <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-card p-2">
            {showTimeframe && (
              <label className="grid gap-1">
                <span className="text-[10px] font-medium uppercase text-muted-foreground">Timeframe</span>
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {TIMEFRAMES.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}
            {showTimeframe && timeframe === 'CUSTOM' && (
              <>
                <label className="grid gap-1">
                  <span className="text-[10px] font-medium uppercase text-muted-foreground">From</span>
                  <input value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} type="date" className="h-8 rounded-md border border-input bg-background px-2 text-xs" />
                </label>
                <label className="grid gap-1">
                  <span className="text-[10px] font-medium uppercase text-muted-foreground">To</span>
                  <input value={customTo} onChange={(e) => setCustomTo(e.target.value)} type="date" className="h-8 rounded-md border border-input bg-background px-2 text-xs" />
                </label>
              </>
            )}
            {showGroupBy && (
              <label className="grid gap-1">
                <span className="text-[10px] font-medium uppercase text-muted-foreground">{activeTab === 'tasks' ? 'Period' : 'Group by'}</span>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {GROUP_BY.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}
            {showTimeframe && (
              <div className="px-1 pb-1 text-[11px] text-muted-foreground">
                Showing {formatDateShort(range.from)} - {formatDateShort(range.to)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Horizontal tabs above, full-width content below */}
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                '-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                activeTab === tab.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      <div className="min-w-0">
        {activeTab === 'overview' && <OverviewView data={data.overview} currency={currency} affordability={affordability} />}
        {activeTab === 'cost' && <CostExposureView data={data.costExposure} currency={currency} benchmarkRate={portfolio?.benchmarkRate} />}
        {activeTab === 'performance' && <PerformanceView data={data.performance} />}
        {activeTab === 'tasks' && <TasksView data={taskAnalytics} />}
      </div>
    </div>
  )
}
