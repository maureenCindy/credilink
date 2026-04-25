import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  DollarSign, Clock, AlertTriangle, TrendingUp, ArrowRight,
  CheckCircle2, BarChart3, Flame, Snowflake,
  Calendar, Zap, Info, Wallet, Target
} from 'lucide-react'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { cn } from '@/lib/utils'
import apiClient from '@/api/client'
import { useActivePortfolio, usePortfolioCurrency } from '@/stores/portfolio.store'
import { formatCurrency } from '@/lib/format'

// ── Types ──

interface AnalyticsData {
  overview: OverviewTab
  costExposure: CostExposureTab
  performance: PerformanceTab
}

interface OverviewTab {
  atAGlance: {
    totalObligations: number; thisPeriodDue: number; paidThisPeriod: number
    overdue: number; overdueCount: number; nextPeriodDue: number
    onTrackRate: number; periodLabel: string; nextPeriodLabel: string
  }
  periodTrend: { label: string; due: number; paid: number }[]
  obligationsByLender: { lenderName: string; lenderCode: string; outstanding: number; currency: string; activeLoans: number; percentage: number }[]
  maturityTimeline: { loanCode: string; lenderName: string; maturityDate: string; maturityAmount: number | null; currency: string; daysRemaining: number }[]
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

// ── Helpers ──

const fmt = (n: number, currency: string) => formatCurrency(n, currency, 0)

const PERIODS = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEAR', label: 'Half Year' },
  { value: 'ANNUAL', label: 'Annual' },
]

const TABS = [
  { key: 'overview', label: 'Overview', icon: BarChart3 },
  { key: 'cost', label: 'Cost & Exposure', icon: DollarSign },
  { key: 'performance', label: 'Performance', icon: TrendingUp },
] as const

type TabKey = typeof TABS[number]['key']

// ── Shared Components ──

function Card({ label, value, sub, icon, color, info }: {
  label: string; value: string; sub?: string; icon: React.ReactNode; color: string; info?: string
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
  }
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {label}
          {info && (
            <span className="group relative">
              <Info className="h-3 w-3 cursor-help text-muted-foreground/50 hover:text-muted-foreground" />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-normal rounded-lg border bg-popover px-3 py-2 text-xs font-normal text-popover-foreground shadow-md opacity-0 transition-opacity group-hover:opacity-100 w-52">
                {info}
              </span>
            </span>
          )}
        </span>
        <div className={`rounded-md p-1.5 ${colors[color] || colors.slate}`}>{icon}</div>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  )
}

// ══════════════════════════════════════════
// Tab 1: Overview
// ══════════════════════════════════════════

function OverviewView({ data, currency, affordability, benchmarkRate }: { data: OverviewTab; currency: string; affordability?: any; benchmarkRate?: string }) {
  const m = data.atAGlance
  const bench = benchmarkRate ? parseFloat(benchmarkRate) : null
  return (
    <div className="space-y-6">
      {/* At a Glance */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Card label="Total Obligations" value={fmt(m.totalObligations, currency)} icon={<DollarSign className="h-4 w-4" />} color="blue" info="The total amount you owe across all your active loans, including principal and interest." />
        <Card label={`Due ${m.periodLabel}`} value={fmt(m.thisPeriodDue, currency)} sub="this period" icon={<Clock className="h-4 w-4" />} color="amber" info="The total amount of repayments scheduled for this period. This is what you need to pay." />
        <Card label={`Paid ${m.periodLabel}`} value={fmt(m.paidThisPeriod, currency)} sub="this period" icon={<CheckCircle2 className="h-4 w-4" />} color="green" info="How much you've actually paid and had verified by lenders this period." />
        <Card label="Overdue" value={fmt(m.overdue, currency)} sub={m.overdueCount > 0 ? `${m.overdueCount} payment(s)` : 'none'} icon={<AlertTriangle className="h-4 w-4" />} color={m.overdueCount > 0 ? 'red' : 'green'} info="Payments that were due in the past but haven't been made yet. Pay these first to avoid penalties." />
        <Card label={`Due ${m.nextPeriodLabel}`} value={fmt(m.nextPeriodDue, currency)} sub="next period" icon={<ArrowRight className="h-4 w-4" />} color="purple" info="What you'll need to pay next period. Use this to plan ahead and set aside funds." />
        <Card label="On-Track Rate" value={`${m.onTrackRate}%`} sub="past payments on time" icon={<TrendingUp className="h-4 w-4" />} color={m.onTrackRate >= 80 ? 'green' : m.onTrackRate >= 50 ? 'amber' : 'red'} info="The percentage of all your past scheduled payments that were paid on time. Higher is better — aim for 90%+." />
      </div>

      {/* Period Trend */}
      {data.periodTrend.length > 0 && (
        <Section title="Period Trend" sub="Due vs Paid over recent periods">
          <div className="p-5">
            <TrendBars entries={data.periodTrend} currency={currency} />
          </div>
        </Section>
      )}

      {/* Two-column: Lenders + Maturity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {data.obligationsByLender.length > 0 && (
          <Section title="Obligations by Lender" sub="Outstanding balance per lender">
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
          <Section title="Maturity Timeline" sub="When each loan matures">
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

      {/* Affordability & Benchmark */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Affordability" sub="Based on your financial profile">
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
                    <p className="text-xs text-muted-foreground">Disposable Income</p>
                    <p className="mt-1 text-lg font-semibold">{fmt(parseFloat(affordability.disposableIncome ?? '0'), currency)}</p>
                    <p className="text-[10px] text-muted-foreground">per month</p>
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
                <p className="mt-0.5 text-xs text-muted-foreground">Set your income and expenses in <a href="/settings" className="text-primary hover:underline">Settings → Financial Profile</a> to see affordability metrics.</p>
              </div>
            </div>
          )}
        </Section>

        <Section title="Benchmark Rate" sub="Is your borrowing expensive?">
          {bench != null ? (
            <div className="p-5">
              <div className="flex items-center gap-3">
                <Target className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Market benchmark: <span className="font-semibold">{bench}% PA</span></p>
                  <p className="text-xs text-muted-foreground">Loans with EIR above this rate are considered expensive.</p>
                </div>
              </div>
              {data.obligationsByLender.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {data.obligationsByLender.map((l) => (
                    <div key={l.lenderCode} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{l.lenderName}</span>
                      <span className="font-medium">{l.activeLoans} loan(s) · {fmt(l.outstanding, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-3 p-5">
              <Target className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">No benchmark rate configured</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Set a benchmark rate in <a href="/portfolio-settings" className="text-primary hover:underline">Portfolio Settings → Budget Allocation</a> to compare your loan costs against market rates.</p>
              </div>
            </div>
          )}
        </Section>
      </div>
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

function CostExposureView({ data, currency }: { data: CostExposureTab; currency: string }) {
  const s = data.summary
  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card label="Total Interest Cost" value={fmt(s.totalInterestCost, currency)} sub="across all loans" icon={<DollarSign className="h-4 w-4" />} color="red" info="The total amount of interest you'll pay across all your loans. This is the price of borrowing — lower is better." />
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

      {/* Loan Cost Breakdown */}
      {data.loanCosts.length > 0 && (
        <Section title="Loan Cost Breakdown" sub="Each loan's true cost, sorted by total interest">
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
        <Section title="Lender Exposure" sub="Concentration, rates, and remaining tenure per lender">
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
        <Section title="Period Scorecard" sub="Payment performance per period">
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
        <Section title="Performance by Lender" sub="On-time rate and payment speed per lender">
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
// Main Page
// ══════════════════════════════════════════

export default function AnalyticsPage() {
  const [period, setPeriod] = useState('MONTHLY')
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const currency = usePortfolioCurrency()
  const portfolio = useActivePortfolio()

  const { data: affordability } = useQuery({
    queryKey: ['affordability', portfolio?.id],
    queryFn: () => apiClient.get(`/portfolios/${portfolio!.id}/affordability`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', period],
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: AnalyticsData }>('/analytics', { params: { period } })
      return data.data
    },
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
      {/* Header + Period selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">Your obligation insights at a glance.</p>
        </div>
        <div className="flex rounded-lg border border-border bg-card p-0.5">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                period === p.value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vertical tab layout */}
      <div className="flex gap-6">
        {/* Tab sidebar */}
        <div className="hidden sm:flex w-48 shrink-0 flex-col gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left',
                  activeTab === tab.key
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Mobile tab bar */}
        <div className="sm:hidden flex gap-1 mb-4 w-full">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition-colors',
                  activeTab === tab.key
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-transparent text-muted-foreground hover:bg-muted'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Tab content */}
        <div className="flex-1 min-w-0">
          {activeTab === 'overview' && <OverviewView data={data.overview} currency={currency} affordability={affordability} benchmarkRate={portfolio?.benchmarkRate} />}
          {activeTab === 'cost' && <CostExposureView data={data.costExposure} currency={currency} />}
          {activeTab === 'performance' && <PerformanceView data={data.performance} />}
        </div>
      </div>
    </div>
  )
}
