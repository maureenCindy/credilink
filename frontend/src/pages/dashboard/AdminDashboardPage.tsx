import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { usePlanUsage } from '@/hooks/useTenant'
import { formatCurrency } from '@/lib/currency'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import GetStartedPage from './GetStartedPage'
import type { AdminDashboard, ForecastBand, MaturityBand } from '@/types/dashboard.types'

// ── Constants ──

const INTEREST_MODEL_LABELS: Record<string, string> = {
  COMPOUNDED_BULLET: 'Compounded bullet',
  NON_COMPOUND_MONTHLY: 'Non-compound monthly',
  NON_COMPOUND_BULLET: 'Non-compound bullet',
}

const MODEL_COLORS: Record<string, string> = {
  COMPOUNDED_BULLET: '#534AB7',
  NON_COMPOUND_MONTHLY: '#2EAE6B',
  NON_COMPOUND_BULLET: '#F5A623',
}
const MODEL_COLOR_LIST = ['#534AB7', '#2EAE6B', '#F5A623']
const STATUS_COLORS: Record<string, string> = { Active: '#2EAE6B', Matured: '#F5A623', Defaulted: '#E85555', Restructured: '#534AB7' }

const METRIC_INFO: Record<string, string> = {
  'Overdue amount': 'The single most urgent number. The total outstanding balance across all overdue repayment entries — repayments that were due but have not been fully paid.',
  'Due this month': 'Cash planning. The total repayment obligation for the current calendar month — know what you need before the month ends, not after.',
  'Total principal': 'The headline number — how much borrowed capital you are currently responsible for. Tracks whether the portfolio is growing or contracting over time.',
  'Blended eff. rate': 'The true annual cost of all borrowed capital, weighted by principal. Enables you to assess whether your cost of capital is improving or worsening as you negotiate new loan terms.',
  'Loan status breakdown': 'A portfolio snapshot — see at a glance what proportion of your capital is in each loan state (Active, Matured, Defaulted, Restructured), both by count and by dollar value.',
  'Interest model mix': 'The mix of interest models determines the shape of future cash demands. A portfolio heavy in bullet loans creates lumpy, large, infrequent obligations. Monthly interest loans spread the load.',
  'Cash flow forecast': 'The most operationally important forward-looking metric. Because the portfolio contains a mix of monthly-interest and bullet loans, cash demands are uneven. See what is coming, not just what has been paid.',
  'Maturing soon': 'Bullet loans create large one-off obligations at maturity. You need weeks of lead time to plan the cash. This surfaces loans approaching their maturity date sorted by urgency.',
  'Overdue severity': 'Loans ranked by days since the oldest unpaid repayment. One loan 90 days overdue is more serious than three loans 5 days overdue. Shows total outstanding per loan.',
  'Investor concentration': 'If one investor holds a disproportionate share of the portfolio and that relationship becomes strained, your exposure is severe. This tracks how concentrated the capital base is.',
  'Collection performance': 'A falling collection rate is an early warning signal before loans formally go overdue. It tells you whether payments are being received reliably over time.',
  'Total interest cost': 'Shows the full cost of borrowed capital — both what has already been incurred and what is still to be paid. Helps you understand the true burden of active loans.',
  'Renewal candidates': 'Proactively surfaces which investor relationships are healthy enough to offer renewal terms — before a loan simply lapses at maturity.',
  'Portfolio health': 'A single composite number (0–100) that tells you whether the portfolio is healthy enough to move on with your day, or whether you need to dig deeper.',
  'Portfolio timing': 'Two weighted-average timing signals for the portfolio. Days run tells you how seasoned the book is. Days to maturity tells you how much runway remains before obligations come due.',
  'Collection rate': 'Percentage of expected repayment amounts actually collected to date. Calculated as total payments received divided by total amounts due. A falling rate is an early warning signal.',
  'Repayments on track': 'Percentage of due repayment value that is NOT overdue. Measures how much of your expected collections are being paid on time. 100% means every due payment has been made.',
  'Diversification': 'How spread out your capital is across investors. A single investor holding the entire portfolio scores 0% — if that relationship sours, your entire book is at risk. Aim for no single investor above 25%.',
  'Task completion': 'Percentage of due tasks that were completed on time. Overdue open or in-progress tasks pull the score down. Measures operational discipline.',
}

const SECTION_SUBTITLE: Record<string, string> = {
  'Loan status breakdown': 'What proportion of your capital is in each loan state — by count and dollar value.',
  'Interest model mix': 'How your loans are split across interest models — bullet-heavy portfolios create lumpy cash demands.',
  'Cash flow forecast': 'Projected repayment obligations in 30-day windows. See what\'s coming, not just what\'s been paid.',
  'Maturing soon': 'Loans approaching maturity, sorted by urgency. Plan cash for settlement or renewal.',
  'Overdue severity': 'Loans ranked by days since oldest unpaid repayment — the longer overdue, the higher the risk.',
  'Investor concentration': 'How concentrated your capital base is. High single-investor exposure increases risk.',
  'Collection performance': 'Are payments being received reliably? A falling rate is an early warning signal.',
  'Total interest cost': 'The full cost of borrowed capital — accrued to date vs still to be paid.',
  'Renewal candidates': 'Loans approaching maturity with strong repayment records — offer renewal before they lapse.',
  'Portfolio health': 'Composite 0–100 score based on collection rate, overdue exposure, and maturity performance.',
  'Portfolio timing': 'How seasoned the book is and how much runway remains — weighted by principal.',
}

// ── Section header ──

function SectionHeader({ label }: { label: string }) {
  const subtitle = SECTION_SUBTITLE[label]
  return (
    <div className="mb-2.5">
      <p className="flex items-center text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        {label}
        <InfoTip label={label} />
      </p>
      {subtitle && (
        <p className="mt-0.5 text-[11px] text-muted-foreground/70">{subtitle}</p>
      )}
    </div>
  )
}

// ── InfoTip component ──

function InfoTip({ label }: { label: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const info = METRIC_INFO[label]

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  if (!info) return null

  return (
    <span className="relative inline-flex" ref={ref}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className="ml-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-muted-foreground/50 hover:text-muted-foreground transition-colors"
        aria-label={`Info about ${label}`}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7v4" strokeLinecap="round" />
          <circle cx="8" cy="5" r="0.5" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-lg border bg-popover p-3 text-xs leading-relaxed text-popover-foreground shadow-lg">
          <p className="mb-1 font-medium">{label}</p>
          <p className="text-muted-foreground">{info}</p>
        </div>
      )}
    </span>
  )
}

// ── Simple Donut (SVG) ──

function DonutChart({ segments, size = 180 }: { segments: { amount: number; color: string }[]; size?: number }) {
  const total = segments.reduce((s, seg) => s + seg.amount, 0)
  if (total === 0) return <div style={{ width: size, height: size }} className="flex items-center justify-center text-sm text-muted-foreground">No data</div>

  const r = size / 2
  const strokeWidth = size * 0.15
  const radius = r - strokeWidth / 2
  const circumference = 2 * Math.PI * radius
  let offset = circumference * 0.25

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {segments.map((seg, i) => {
        const pct = seg.amount / total
        const dashLength = pct * circumference
        const dashArray = `${dashLength} ${circumference - dashLength}`
        const el = (
          <circle
            key={i}
            cx={r}
            cy={r}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
            strokeDashoffset={offset}
            strokeLinecap="butt"
          />
        )
        offset -= dashLength
        return el
      })}
    </svg>
  )
}

// ── Main Component ──

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const { data: usage, isLoading: usageLoading } = usePlanUsage()
  const { data: dashboard, isLoading, isError } = useAdminDashboard()

  if (isLoading || usageLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const hasInvestors = (usage?.currentInvestors ?? 0) > 0
  const hasLoans = (usage?.currentLoans ?? 0) > 0
  const hasActiveLoans = (usage?.activeLoans ?? 0) > 0
  if (!hasInvestors || !hasLoans || !hasActiveLoans) {
    return <GetStartedPage hasInvestors={hasInvestors} hasLoans={hasLoans} hasActiveLoans={hasActiveLoans} />
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {user?.firstName}.</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  return <DashboardContent dashboard={dashboard} user={user} tenant={tenant} navigate={navigate} />
}

function DashboardContent({
  dashboard,
  user,
  tenant,
  navigate,
}: {
  dashboard: AdminDashboard
  user: any
  tenant: any
  navigate: (path: string) => void
}) {
  const { kpis, cashFlowForecast, statusBreakdown, interestModelMix, overdueSeverity, investorConcentration, maturingSoon, renewalCandidates, totalInterestCost, healthScore, portfolioTiming } = dashboard
  const currency = tenant?.preferredCurrency || 'USD'
  const maxForecast = Math.max(...cashFlowForecast.map((b) => b.amount), 1)
  const oldestOverdue = overdueSeverity[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back, {user?.firstName}. Here's your {tenant?.name} overview.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full border bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
            {currency}
          </span>
          <div className="flex items-center gap-2 rounded-full border bg-muted px-3 py-1.5">
            <span className="text-xs text-muted-foreground">Health</span>
            <span className={`font-mono text-lg font-medium ${
              healthScore.score >= 85 ? 'text-emerald-600' : healthScore.score >= 70 ? 'text-amber-600' : 'text-red-600'
            }`}>
              {healthScore.score}
            </span>
            <span className="text-xs text-muted-foreground">/100</span>
          </div>
        </div>
      </div>

      {/* Alert Banner */}
      {kpis.overdueCount > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900 dark:bg-red-950">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
          <p className="flex-1 text-sm text-red-800 dark:text-red-200">
            <strong>{kpis.overdueCount} repayment{kpis.overdueCount > 1 ? 's are' : ' is'} overdue</strong>
            {' — '}
            {formatCurrency(kpis.overdueAmount, currency)} outstanding.
            {oldestOverdue && (
              <> Most severe: {oldestOverdue.daysOverdue} days ({oldestOverdue.loanCode}).</>
            )}
          </p>
          <button
            onClick={() => navigate('/loans?status=MATURED')}
            className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
          >
            View all overdue
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div>
        <p className="mb-2.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">At a glance</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Overdue amount"
            value={formatCurrency(kpis.overdueAmount, currency)}
            sub={`${kpis.overdueCount} overdue repayment${kpis.overdueCount !== 1 ? 's' : ''}`}
            tag={kpis.overdueCount > 0 ? 'Action required' : 'All clear'}
            variant={kpis.overdueCount > 0 ? 'danger' : 'good'}
          />
          <KpiCard
            label="Due this month"
            value={formatCurrency(kpis.dueThisMonth, currency)}
            sub={`${kpis.dueThisMonthCount} repayment${kpis.dueThisMonthCount !== 1 ? 's' : ''} pending`}
            tag={kpis.dueThisMonth > 0 ? 'Cash needed' : 'None due'}
            variant={kpis.dueThisMonth > 0 ? 'warn' : 'neutral'}
          />
          <KpiCard
            label="Total principal"
            value={formatCurrency(kpis.totalPrincipal, currency)}
            sub={`${kpis.activeLoanCount} loan${kpis.activeLoanCount !== 1 ? 's' : ''} · ${kpis.investorCount} investor${kpis.investorCount !== 1 ? 's' : ''}`}
            tag="Under management"
            variant="neutral"
          />
          <KpiCard
            label="Blended eff. rate"
            value={`${kpis.blendedEffectiveRate.toFixed(2)}%`}
            sub="Weighted by principal"
            tag="Cost of capital"
            variant={kpis.blendedEffectiveRate > 0 ? 'good' : 'neutral'}
          />
        </div>
      </div>

      {/* Portfolio Timing */}
      {portfolioTiming.activeLoanCount > 0 && (
        <div>
          <SectionHeader label="Portfolio timing" />
          <div className="rounded-lg border bg-card p-5">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Wtd avg days run</p>
                <p className="mt-1 text-2xl font-light tracking-tight">{portfolioTiming.weightedAvgDaysRun}<span className="ml-1 text-sm font-normal text-muted-foreground">days</span></p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">How seasoned the book is</p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Wtd avg days to maturity</p>
                <p className={`mt-1 text-2xl font-light tracking-tight ${portfolioTiming.weightedAvgDaysToMaturity < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                  {portfolioTiming.weightedAvgDaysToMaturity}<span className="ml-1 text-sm font-normal text-muted-foreground">days</span>
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {portfolioTiming.weightedAvgDaysToMaturity < 0 ? 'Portfolio is past average maturity' : 'Average runway remaining'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Oldest disbursement</p>
                <p className="mt-1 font-mono text-sm font-medium">
                  {portfolioTiming.oldestDisbursement
                    ? new Date(portfolioTiming.oldestDisbursement).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Nearest maturity</p>
                <p className="mt-1 font-mono text-sm font-medium">
                  {portfolioTiming.nearestMaturity
                    ? new Date(portfolioTiming.nearestMaturity).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Status Breakdown (M-10) */}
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
            {overdueSeverity.length > 0 && (
              <button
                onClick={() => navigate('/loans?status=MATURED')}
                className="mt-3 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
              >
                View overdue detail
              </button>
            )}
          </div>
        </div>

        {/* Interest Model Mix (M-12) */}
        <div>
          <SectionHeader label="Interest model mix" />
          <div className="rounded-lg border bg-card p-5">
            <div className="mb-3 flex flex-wrap gap-3">
              {interestModelMix.map((m, i) => (
                <span key={m.model} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MODEL_COLORS[m.model] || MODEL_COLOR_LIST[i % MODEL_COLOR_LIST.length] }} />
                  {INTEREST_MODEL_LABELS[m.model] || m.model} — {m.loanCount} loan{m.loanCount !== 1 ? 's' : ''} — {formatCurrency(m.principalTotal, currency)} ({m.percentage}%)
                </span>
              ))}
            </div>
            <div className="flex justify-center py-2">
              <DonutChart
                segments={interestModelMix.map((m, i) => ({ amount: m.principalTotal, color: MODEL_COLORS[m.model] || MODEL_COLOR_LIST[i % MODEL_COLOR_LIST.length] }))}
                size={160}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cash Flow Forecast (M-06) */}
      <div>
        <SectionHeader label="Cash flow forecast" />
        <div className="rounded-lg border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-medium">Upcoming repayment obligations</h3>
          </div>
          {cashFlowForecast.map((band, i) => (
            <ForecastRow
              key={band.label}
              band={band}
              max={maxForecast}
              currency={currency}
              color={i === 2 && band.amount > cashFlowForecast[0].amount * 2 ? '#E85555' : '#2EAE6B'}
            />
          ))}
        </div>
      </div>

      {/* Maturing Soon (M-03) + Overdue Severity (M-09) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <SectionHeader label="Maturing soon" />
          <div className="rounded-lg border bg-card p-5">
            {maturingSoon.every((b) => b.loans.length === 0) ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No loans maturing in the next 90 days</p>
            ) : (
              maturingSoon.map((band) => (
                <MaturingBandSection key={band.label} band={band} currency={currency} />
              ))
            )}
          </div>
        </div>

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
      </div>

      {/* Investor Concentration (M-11) + Collection Rate (M-04) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <SectionHeader label="Investor concentration" />
          <div className="rounded-lg border bg-card p-5">
            <h3 className="mb-3 text-sm font-medium">Portfolio exposure by investor</h3>
            {investorConcentration.map((inv) => (
              <div key={inv.investorName} className="mb-3 last:mb-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{inv.investorName}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium">{formatCurrency(inv.principalTotal, currency)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      inv.percentage >= 50
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {inv.percentage}%
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${inv.percentage}%` }}
                  />
                </div>
              </div>
            ))}
            {investorConcentration.length === 1 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Single investor holds entire portfolio. Risk reduces as more investors are onboarded.
              </p>
            )}
          </div>
        </div>

        <div>
          <SectionHeader label="Collection performance" />
          <div className="rounded-lg border bg-card p-5">
            <h3 className="mb-3 text-sm font-medium">Repayment collection rate</h3>
            {dashboard.collectionRate.activated && dashboard.collectionRate.rate != null ? (
              <div className="flex items-center gap-6 py-4">
                <div className="flex justify-center">
                  <DonutChart
                    segments={[
                      { amount: dashboard.collectionRate.rate, color: '#2EAE6B' },
                      { amount: 100 - dashboard.collectionRate.rate, color: '#e5e7eb' },
                    ]}
                    size={120}
                  />
                </div>
                <div>
                  <p className="text-3xl font-bold tracking-tight">{dashboard.collectionRate.rate.toFixed(1)}%</p>
                  <p className="mt-1 text-sm text-muted-foreground">of expected payments collected</p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-center">
                <p className="text-sm font-medium text-muted-foreground">Collection rate</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Record and approve first payment to activate collection rate tracking
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Total Interest Cost (M-08) + Renewal Candidates (M-13) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <SectionHeader label="Total interest cost" />
          <div className="rounded-lg border bg-card p-5">
            {totalInterestCost.activated ? (
              <>
                <div className="mb-4">
                  <p className="text-2xl font-light tracking-tight">{formatCurrency(totalInterestCost.totalInterest, currency)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Total interest across all active loans</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Accrued</p>
                    <p className="mt-1 font-mono text-sm font-medium">{formatCurrency(totalInterestCost.interestAccrued ?? 0, currency)}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Remaining</p>
                    <p className="mt-1 font-mono text-sm font-medium">{formatCurrency(totalInterestCost.interestRemaining ?? 0, currency)}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <p className="text-2xl font-light tracking-tight">{formatCurrency(totalInterestCost.totalInterest, currency)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Total interest across all active loans</p>
                </div>
                <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-center">
                  <p className="text-xs text-muted-foreground">
                    Payment dates are needed to calculate the accrued/remaining split
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        <div>
          <SectionHeader label="Renewal candidates" />
          <div className="rounded-lg border bg-card p-5">
            <h3 className="mb-3 text-sm font-medium">Loans eligible for renewal</h3>
            {renewalCandidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No loans maturing within 60 days</p>
            ) : (
              renewalCandidates.map((c) => (
                <div key={c.loanCode} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
                  <span className="min-w-25 font-mono text-xs text-muted-foreground">{c.loanCode}</span>
                  <span className="flex-1">{c.investorName}</span>
                  <span className="font-mono text-xs font-medium">{formatCurrency(c.principalAmount, currency)}</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    {c.daysToMaturity}d
                  </span>
                  {c.collectionRate != null ? (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      c.collectionRate >= 95
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : c.collectionRate >= 80
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                    }`}>
                      {c.collectionRate.toFixed(0)}%
                    </span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">No data</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Portfolio Health Score (M-14) */}
      <div>
        <SectionHeader label="Portfolio health" />
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-6">
            <div className="flex justify-center">
              <DonutChart
                segments={[
                  { amount: healthScore.score, color: healthScore.score >= 85 ? '#2EAE6B' : healthScore.score >= 70 ? '#F5A623' : '#E85555' },
                  { amount: 100 - healthScore.score, color: '#e5e7eb' },
                ]}
                size={120}
              />
            </div>
            <div className="flex-1">
              <p className="text-3xl font-bold tracking-tight">{healthScore.score}<span className="text-lg font-normal text-muted-foreground">/100</span></p>
              <p className={`mt-1 text-sm font-medium ${
                healthScore.score >= 85 ? 'text-emerald-600' : healthScore.score >= 70 ? 'text-amber-600' : 'text-red-600'
              }`}>
                {healthScore.label}
              </p>
              {healthScore.concerns.length > 0 && (
                <ul className="mt-2 space-y-0.5">
                  {healthScore.concerns.map((concern, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                      {concern}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <HealthComponent label="Collection rate" value={healthScore.components.collectionRateScore} weight={35} />
            <HealthComponent label="Repayments on track" value={healthScore.components.overdueRepaymentScore} weight={35} />
            <HealthComponent label="Diversification" value={healthScore.components.diversificationScore} weight={15} />
            <HealthComponent label="Task completion" value={healthScore.components.taskCompletionScore} weight={15} />
          </div>
        </div>
      </div>

      {/* Activating Metrics Placeholders */}
      {(!dashboard.collectionRate.activated || !totalInterestCost.activated) && (
        <div>
          <p className="mb-2.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
            Activating as data becomes available
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {!dashboard.collectionRate.activated && (
              <PlaceholderCard title="Collection rate" sub="Activates once repayments become due on active loans" />
            )}
            {!totalInterestCost.activated && (
              <PlaceholderCard title="Interest accrued vs remaining" sub="Activates once a loan has disbursement and maturity dates" />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Sub-components ──

function KpiCard({
  label,
  value,
  sub,
  tag,
  variant,
}: {
  label: string
  value: string
  sub: string
  tag: string
  variant: 'danger' | 'warn' | 'good' | 'neutral'
}) {
  const borderColors = {
    danger: 'border-t-red-500',
    warn: 'border-t-amber-500',
    good: 'border-t-emerald-500',
    neutral: 'border-t-primary',
  }
  const valueColors = {
    danger: 'text-red-700 dark:text-red-400',
    warn: 'text-amber-700 dark:text-amber-400',
    good: 'text-emerald-700 dark:text-emerald-400',
    neutral: '',
  }
  const tagStyles = {
    danger: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    warn: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
    good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
    neutral: 'bg-muted text-muted-foreground',
  }

  return (
    <div className={`rounded-lg border border-t-[3px] bg-card p-5 ${borderColors[variant]}`}>
      <p className="flex items-center text-xs text-muted-foreground">{label}<InfoTip label={label} /></p>
      <p className={`mt-2 text-2xl font-light tracking-tight ${valueColors[variant]}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
      <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium ${tagStyles[variant]}`}>
        {tag}
      </span>
    </div>
  )
}

function ForecastRow({
  band,
  max,
  currency,
  color,
}: {
  band: ForecastBand
  max: number
  currency: string
  color: string
}) {
  const pct = max > 0 ? (band.amount / max) * 100 : 0
  return (
    <div className="border-b py-2.5 last:border-0">
      <div className="flex items-center gap-3">
        <span className="min-w-22.5 text-xs text-muted-foreground">{band.label}</span>
        <div className="flex-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
          </div>
        </div>
        <span className="min-w-30 text-right font-mono text-xs font-medium">
          {formatCurrency(band.amount, currency)}
          <span className="ml-1 font-normal text-muted-foreground">· {band.count}</span>
        </span>
      </div>
      {band.bulletMaturities.length > 0 && (
        <div className="ml-25.5 mt-1 flex flex-wrap gap-2">
          {band.bulletMaturities.map((bl) => (
            <span key={bl.loanCode} className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
              Bullet maturity: {bl.loanCode} — {formatCurrency(bl.maturityAmount, currency)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function MaturingBandSection({
  band,
  currency,
}: {
  band: MaturityBand
  currency: string
}) {
  if (band.loans.length === 0) return null
  return (
    <div className="mb-3 last:mb-0">
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{band.label}</p>
      {band.loans.map((loan) => (
        <div key={loan.loanCode} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
          <span className="min-w-25 font-mono text-xs text-muted-foreground">{loan.loanCode}</span>
          <span className="flex-1">{loan.investorName}</span>
          {loan.isBullet && (
            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
              Bullet
            </span>
          )}
          <span className="min-w-20 text-right font-mono text-xs font-medium">
            {formatCurrency(loan.maturityAmount, currency)}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            loan.daysRemaining <= 30 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
          }`}>
            {loan.daysRemaining}d
          </span>
        </div>
      ))}
    </div>
  )
}

function HealthComponent({ label, value, weight }: { label: string; value: number; weight: number }) {
  const pct = Math.round(value)
  const color = pct >= 85 ? 'text-emerald-600' : pct >= 70 ? 'text-amber-600' : 'text-red-600'
  const barColor = pct >= 85 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-red-500'

  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="flex items-center text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}<InfoTip label={label} /></p>
      <p className={`mt-1 text-lg font-medium ${color}`}>{pct}%</p>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">{weight}% weight</p>
    </div>
  )
}

function PlaceholderCard({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="rounded-lg border border-dashed bg-muted/30 p-5 text-center">
      <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-muted">
        <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      </div>
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  )
}
