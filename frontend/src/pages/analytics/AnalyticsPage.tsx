import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  DollarSign, Clock, AlertTriangle, TrendingUp, ArrowRight,
  CheckCircle2, BarChart3, Flame, Snowflake,
  Calendar, Zap, Info, Wallet, CheckSquare, Users,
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
  onTrackRate: number; onTimeStreak: number; avgDaysToPay: number | null
  totalScheduled: number; totalPaidOnTime: number; totalOverdue: number
  periodScorecard: { label: string; due: number; paidOnTime: number; overdue: number; rating: string }[]
  lenderPerformance: { lenderName: string; lenderCode: string; totalScheduled: number; paidOnTime: number; onTimeRate: number; avgDaysToPay: number | null }[]
}

interface TaskAnalytics {
  periodLabel: string
  periodStart: string
  periodEnd: string
  onTimeCompletionRate: number | null
  onTimeCompletedCount: number
  totalCompletedInPeriod: number
  currentlyOverdue: { total: number; under7Days: number; days7to30: number; over30Days: number }
  throughput: { periodLabel: string; created: number; completed: number }[]
  assigneeLeaderboard: { userId: string; name: string; completedCount: number }[]
  openByRole: { role: string; openCount: number }[]
  medianTurnaroundDays: number | null
  completionMix: { auto: number; manual: number }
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

function OverviewView({ data, currency, affordability }: { data: OverviewTab; currency: string; affordability?: any }) {
  const m = data.atAGlance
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
            sub="Outstanding balance per lender"
            info="Where your debt sits today, broken down by who you owe. Concentration with one lender is a refinance risk — diversifying is healthier."
          >
            <div className="divide-y divide-border">
              {data.obligationsByLender.map((l) => (
                <div key={l.lenderCode} className="px-5 py-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <div><span className="text-sm font-medium">{l.lenderName}</span><span className="ml-2 text-xs text-muted-foreground">{l.activeLoans} loan(s)</span></div>
                    <div className="text-right"><span className="text-sm font-semibold tabular-nums">{fmt(l.outstanding, l.currency)}</span><span className="ml-2 text-xs text-muted-foreground">{l.percentage}%</span></div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted"><div className="h-2 rounded-full bg-blue-500 dark:bg-blue-400 transition-all" style={{ width: `${l.percentage}%` }} /></div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {data.maturityTimeline.length > 0 && (
          <Section
            title="Maturity Timeline"
            sub="When each loan matures"
            info="Loans listed by maturity date. Useful for cash-flow planning — large amounts maturing close together can create a payment cliff."
          >
            <div className="p-5">
              <div className="relative space-y-3">
                <div className="absolute left-3 top-0 bottom-0 w-px bg-border" />
                {data.maturityTimeline.map((e) => {
                  const c = e.daysRemaining <= 30 ? 'border-red-400 bg-red-50 dark:bg-red-950' : e.daysRemaining <= 90 ? 'border-amber-400 bg-amber-50 dark:bg-amber-950' : 'border-blue-400 bg-blue-50 dark:bg-blue-950'
                  return (
                    <div key={e.loanCode} className="flex items-start gap-3 pl-7 relative">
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
                })}
              </div>
            </div>
          </Section>
        )}
      </div>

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

function CostExposureView({ data, currency, benchmarkRate }: { data: CostExposureTab; currency: string; benchmarkRate?: string }) {
  const s = data.summary
  const bench = benchmarkRate ? parseFloat(benchmarkRate) : null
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

      {/* Loan Cost Breakdown */}
      {data.loanCosts.length > 0 && (
        <Section
          title="Loan Cost Breakdown"
          sub="Each loan's true cost, sorted by total interest"
          info="Total interest you'll pay over each loan's lifetime, biggest first. A useful prioritisation if you're considering early repayment — paying down the loan with the highest total interest cost saves the most."
        >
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
                {data.loanCosts.map((l) => (
                  <tr key={l.loanCode} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium font-mono">{l.loanCode}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{l.lenderName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{fmt(l.principal, l.currency)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{l.interestRate}%</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-red-600 dark:text-red-400">{fmt(l.totalInterest, l.currency)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{l.monthlyRepayment ? fmt(l.monthlyRepayment, l.currency) : '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{fmt(l.totalCost, l.currency)}</td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground">{l.remainingPeriods} mo</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Lender Exposure */}
      {data.lenderExposure.length > 0 && (
        <Section
          title="Lender Exposure"
          sub="Concentration, rates, and remaining tenure per lender"
          info="Per-lender view: how much principal sits with each, the average rate they charge you, and how long until you've paid them off. High exposure with one lender at a high rate is a refinance candidate."
        >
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
                {data.lenderExposure.map((l) => (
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
        </Section>
      )}
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 3: Performance
// ══════════════════════════════════════════

function PerformanceView({ data }: { data: PerformanceTab }) {
  return (
    <div className="space-y-6">
      {/* Hero metrics */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Card
          label="On-Track Rate"
          value={`${data.onTrackRate}%`}
          sub={`${data.totalPaidOnTime} of ${data.totalScheduled} on time`}
          icon={<TrendingUp className="h-4 w-4" />}
          color={data.onTrackRate >= 80 ? 'green' : data.onTrackRate >= 50 ? 'amber' : 'red'}
          info="The percentage of all your scheduled payments that you've paid on time. This is your reliability score — lenders look at this when considering refinancing."
        />
        <Card
          label="On-Time Streak"
          value={`${data.onTimeStreak}`}
          sub="consecutive periods"
          icon={<Zap className="h-4 w-4" />}
          color={data.onTimeStreak >= 3 ? 'green' : data.onTimeStreak >= 1 ? 'amber' : 'red'}
          info="How many periods in a row you've paid everything on time. A longer streak shows consistency and builds trust with lenders."
        />
        <Card
          label="Avg Days to Pay"
          value={data.avgDaysToPay != null ? `${data.avgDaysToPay}d` : '—'}
          sub={data.avgDaysToPay != null ? (data.avgDaysToPay <= 0 ? 'paid early/on time' : 'after due date') : 'no data'}
          icon={<Calendar className="h-4 w-4" />}
          color={data.avgDaysToPay != null && data.avgDaysToPay <= 0 ? 'green' : 'amber'}
          info="On average, how many days before or after the due date you make payments. Negative means you pay early. Zero or negative is ideal."
        />
        <Card label="Total Scheduled" value={String(data.totalScheduled)} icon={<Clock className="h-4 w-4" />} color="slate" info="The total number of repayment installments that have come due so far across all your loans." />
        <Card label="Paid On Time" value={String(data.totalPaidOnTime)} icon={<CheckCircle2 className="h-4 w-4" />} color="green" info="How many of your scheduled payments you've paid on or before the due date." />
        <Card label="Overdue" value={String(data.totalOverdue)} icon={<AlertTriangle className="h-4 w-4" />} color={data.totalOverdue > 0 ? 'red' : 'green'} info="Payments that are past their due date and still unpaid. Pay these as soon as possible to improve your on-track rate." />
      </div>

      {/* Period Scorecard */}
      {data.periodScorecard.length > 0 && (
        <Section
          title="Period Scorecard"
          sub="Payment performance per period"
          info="A row per period (month / quarter / etc.) showing what was due, what was paid on time, and what slipped. Trend shows whether you're improving, holding steady, or backsliding."
        >
          <div className="p-5">
            <div className="flex flex-wrap gap-2">
              {data.periodScorecard.map((p) => {
                const bg = p.rating === 'GREEN' ? 'bg-green-100 border-green-300 dark:bg-green-950 dark:border-green-800'
                  : p.rating === 'AMBER' ? 'bg-amber-100 border-amber-300 dark:bg-amber-950 dark:border-amber-800'
                  : 'bg-red-100 border-red-300 dark:bg-red-950 dark:border-red-800'
                const text = p.rating === 'GREEN' ? 'text-green-700 dark:text-green-300'
                  : p.rating === 'AMBER' ? 'text-amber-700 dark:text-amber-300'
                  : 'text-red-700 dark:text-red-300'
                return (
                  <div key={p.label} className={`rounded-lg border px-3 py-2 text-center min-w-[80px] ${bg}`}>
                    <p className="text-[10px] font-medium text-muted-foreground">{p.label}</p>
                    <p className={`text-lg font-bold ${text}`}>{p.paidOnTime}/{p.due}</p>
                    {p.overdue > 0 && <p className="text-[10px] text-red-500">{p.overdue} overdue</p>}
                  </div>
                )
              })}
            </div>
          </div>
        </Section>
      )}

      {/* Per-Lender Performance */}
      {data.lenderPerformance.length > 0 && (
        <Section
          title="Performance by Lender"
          sub="On-time rate and payment speed per lender"
          info="How reliably you've paid each lender. Lenders with lower on-time rates or slower payment speeds are the relationships most at risk — these are the ones to focus on."
        >
          <div className="divide-y divide-border">
            {data.lenderPerformance.map((l) => {
              const rateColor = l.onTimeRate >= 80 ? 'text-green-600 dark:text-green-400' : l.onTimeRate >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
              return (
                <div key={l.lenderCode} className="px-5 py-3">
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
                    <div
                      className={cn('h-2 rounded-full transition-all', l.onTimeRate >= 80 ? 'bg-green-500' : l.onTimeRate >= 50 ? 'bg-amber-500' : 'bg-red-500')}
                      style={{ width: `${l.onTimeRate}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      )}
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 4: Tasks
// ══════════════════════════════════════════

function TasksView({ data }: { data?: TaskAnalytics }) {
  if (!data) return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>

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
  const maxRole = Math.max(1, ...data.openByRole.map((r) => r.openCount))

  return (
    <div className="space-y-6">
      {/* Top metric cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          label="On-time completion"
          value={onTimePct == null ? '—' : `${onTimePct}%`}
          sub={`${data.onTimeCompletedCount}/${data.totalCompletedInPeriod} on time · ${data.periodLabel}`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          color={onTimeColor}
          info="Share of tasks completed on or before their due date in this period. Higher is better; aim for 90%+. Tasks created without a due date now default to 7 days out so every task is held to a commitment."
        />
        <Card
          label="Currently overdue"
          value={String(data.currentlyOverdue.total)}
          sub={
            data.currentlyOverdue.total === 0
              ? 'nothing past due'
              : `<7d: ${data.currentlyOverdue.under7Days} · 7–30d: ${data.currentlyOverdue.days7to30} · >30d: ${data.currentlyOverdue.over30Days}`
          }
          icon={<AlertTriangle className="h-4 w-4" />}
          color={overdueColor}
          info="Open tasks past their due date right now (point-in-time, not period-bound). Older overdue items deserve attention first — the >30d bucket is the strongest signal something has slipped through the cracks."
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
          label="Completed in period"
          value={String(data.totalCompletedInPeriod)}
          sub={data.periodLabel}
          icon={<CheckSquare className="h-4 w-4" />}
          color="blue"
          info="Total tasks closed (status = COMPLETED, including auto-closed by the system) in the selected period."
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Assignee leaderboard */}
        <Section
          title="Top assignees"
          sub={`By completed count · ${data.periodLabel}`}
          info="Who closed the most tasks in this period. Useful for accountability and recognition. Watch for one person dominating — it can mean others are blocked or workload isn't balanced."
        >
          <div className="divide-y divide-border">
            {data.assigneeLeaderboard.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">No completions yet in this period.</p>
            ) : (
              data.assigneeLeaderboard.map((a, idx) => (
                <div key={a.userId} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-5 text-xs font-semibold text-muted-foreground tabular-nums">{idx + 1}.</span>
                  <span className="flex-1 truncate text-sm font-medium">{a.name}</span>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(a.completedCount / maxLeader) * 100}%` }} />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular-nums">{a.completedCount}</span>
                </div>
              ))
            )}
          </div>
        </Section>

        {/* Open by role pool */}
        <Section
          title="Open by role pool"
          sub="Unclaimed tasks waiting on each role."
          info="Tasks assigned to a role but not yet claimed by a person. A role with a long queue here means that team is the bottleneck — either understaffed or processing too slowly."
        >
          <div className="divide-y divide-border">
            {data.openByRole.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">No role-pooled tasks waiting to be claimed.</p>
            ) : (
              data.openByRole.map((r) => (
                <div key={r.role} className="flex items-center gap-3 px-5 py-3">
                  <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1 truncate text-sm font-medium">{r.role}</span>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${(r.openCount / maxRole) * 100}%` }} />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular-nums">{r.openCount}</span>
                </div>
              ))
            )}
          </div>
        </Section>
      </div>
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

  return (
    <div className="p-6">
      {/* Header + timeframe selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Insights</h1>
          <p className="text-sm text-muted-foreground">Repayment insights to help you stay ahead of due dates.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-card p-2">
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
          {timeframe === 'CUSTOM' && (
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
          <label className="grid gap-1">
            <span className="text-[10px] font-medium uppercase text-muted-foreground">Group by</span>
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
          <div className="px-1 pb-1 text-[11px] text-muted-foreground">
            Showing {formatDateShort(range.from)} - {formatDateShort(range.to)}
          </div>
        </div>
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
