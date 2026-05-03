import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Wallet, Gauge, Building2, ExternalLink, ChevronDown } from 'lucide-react'
import apiClient from '@/api/client'
import { loansApi } from '@/api/loans.api'
import { useActivePortfolio } from '@/stores/portfolio.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { formatCurrency, formatPct } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Loan, LoanExposure } from '@/types/loan.types'

interface AffordabilityData {
  isProfileConfigured: boolean
  allocatedIncome?: string
  existingMonthlyRepayments?: string
  maxSafeInstalment?: string
  remainingCapacity?: string
  safeInstallmentRatio?: string
  incomeCurrency?: string
  portfolioCurrency?: string
  conversionRate?: string
  conversionWarning?: string
}

export function PreActivationReview({ loan }: { loan: Loan }) {
  const portfolio = useActivePortfolio()
  // The review composes sensitive numbers — borrower's allocated income, existing repayment
  // load, DTI ratios, lender exposure across the portfolio. Restrict to the `full` field tier
  // on `loans`. Users on a lower tier still see the loan and the action bar; they just don't
  // see the affordability/exposure breakdown. Mirrors the gate on Correspondence.
  const { canSeeField } = usePermissions()
  const canSeeReview = canSeeField('loans', 'full')

  // Collapsed by default — the cards are dense and most loans have no warnings to surface.
  // The auto-expand effect below opens the section once if any warning is detected, after
  // which the user's manual toggles win.
  const [collapsed, setCollapsed] = useState(true)
  const [autoExpanded, setAutoExpanded] = useState(false)

  const { data: affordability } = useQuery<AffordabilityData>({
    queryKey: ['affordability', portfolio?.id],
    queryFn: () => apiClient.get(`/portfolios/${portfolio!.id}/affordability`).then((r) => r.data.data),
    enabled: !!portfolio?.id && canSeeReview,
  })
  const { data: exposure } = useQuery<LoanExposure>({
    queryKey: ['loan-exposure', loan.id],
    queryFn: () => loansApi.getExposure(loan.id).then((r) => r.data.data),
    enabled: !!loan.id && canSeeReview,
  })

  const currency = loan.currency
  const monthlyRepayment = parseFloat(loan.monthlyRepayment ?? loan.projectedCost?.periodicRepayment ?? '0')

  // Compute "is something worth flagging?" — drives the auto-expand and the collapsed
  // header's visual cue. Warnings:
  //   • affordability profile not configured, OR projected DTI exceeds safe-instalment ratio
  //   • currency mismatch with no conversion rate set
  //   • cost verdict red ("expensive")
  //   • lender exposure flagged as high concentration
  const hasWarnings = (() => {
    if (!affordability?.isProfileConfigured) return true
    const allocIncome = parseFloat(affordability.allocatedIncome ?? '0')
    const existing = parseFloat(affordability.existingMonthlyRepayments ?? '0')
    const maxSafe = parseFloat(affordability.maxSafeInstalment ?? '0')
    if (maxSafe > 0 && existing + monthlyRepayment > maxSafe) return true
    if (allocIncome > 0 && (existing + monthlyRepayment) / allocIncome > 0.5) return true
    if (affordability.incomeCurrency && affordability.portfolioCurrency
      && affordability.incomeCurrency !== affordability.portfolioCurrency
      && !affordability.conversionRate) return true
    if (loan.verdict === 'red') return true
    if (exposure?.isHighConcentration) return true
    return false
  })()

  // Open the section once when warnings first appear. Subsequent user toggles take precedence,
  // so dismissing a warning by reading it doesn't yank the section closed unexpectedly.
  useEffect(() => {
    if (autoExpanded || !hasWarnings) return
    setCollapsed(false)
    setAutoExpanded(true)
  }, [autoExpanded, hasWarnings])

  // Hide the review entirely from low-tier viewers. Returns null after all hooks have run, so
  // we don't break the rules of hooks while still keeping the surface invisible.
  if (!canSeeReview) return null

  return (
    <div className="mb-3 overflow-hidden rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className={cn(
          'flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/40',
          !collapsed && 'border-b',
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {hasWarnings && (
            <span className="inline-flex h-5 items-center gap-1 rounded-full bg-amber-100 px-2 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Review needed
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold">Pre-activation review</p>
            <p className="text-xs text-muted-foreground">
              {hasWarnings
                ? 'Affordability, cost, or exposure has flags worth checking before activation.'
                : 'Affordability, cost, and lender exposure all look good.'}
            </p>
          </div>
        </div>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', collapsed && '-rotate-90')} aria-hidden="true" />
      </button>
      {!collapsed && (
        <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-3">
          <AffordabilityCard
            affordability={affordability}
            monthlyRepayment={monthlyRepayment}
            currency={currency}
          />
          <CostVerdictCard loan={loan} />
          <LenderExposureCard exposure={exposure} currency={currency} isDraft={loan.status === 'DRAFT'} />
        </div>
      )}
    </div>
  )
}

// ── Affordability card ──

function AffordabilityCard({
  affordability,
  monthlyRepayment,
  currency,
}: {
  affordability?: AffordabilityData
  monthlyRepayment: number
  currency: string
}) {
  if (!affordability?.isProfileConfigured) {
    return (
      <div className="bg-card p-4">
        <CardHeader icon={<Wallet className="h-4 w-4 text-muted-foreground" />} label="Affordability" />
        <p className="mt-2 text-xs text-muted-foreground">
          Borrower has not configured income & expenses. Add them in the Profile section to evaluate affordability.
        </p>
      </div>
    )
  }

  const allocIncome = parseFloat(affordability.allocatedIncome ?? '0')
  const existing = parseFloat(affordability.existingMonthlyRepayments ?? '0')
  const maxSafe = parseFloat(affordability.maxSafeInstalment ?? '0')
  const projectedExisting = existing + monthlyRepayment
  const currentDti = allocIncome > 0 ? (existing / allocIncome) * 100 : 0
  const projectedDti = allocIncome > 0 ? (projectedExisting / allocIncome) * 100 : 0
  const projectedCapacityUsed = maxSafe > 0 ? (projectedExisting / maxSafe) * 100 : 0
  const fitsInCapacity = projectedExisting <= maxSafe


  const needsConversion =
    !!affordability.incomeCurrency &&
    !!affordability.portfolioCurrency &&
    affordability.incomeCurrency !== affordability.portfolioCurrency

  return (
    <div className="bg-card p-4">
      <CardHeader icon={<Wallet className="h-4 w-4 text-muted-foreground" />} label="Affordability" />

      {needsConversion && !affordability.conversionRate && (
        <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-amber-700 dark:text-amber-400">
            <strong>Currency mismatch.</strong> Borrower's income is in <span className="font-medium">{affordability.incomeCurrency}</span> but
            this portfolio uses <span className="font-medium">{affordability.portfolioCurrency}</span>.
            {affordability.conversionWarning && ` ${affordability.conversionWarning}`}
          </p>
          <Link
            to="/exchange-rates"
            className="mt-1 inline-flex items-center gap-1 font-medium text-amber-800 hover:underline dark:text-amber-300"
          >
            Set exchange rate <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      )}

      <div className="mt-3 space-y-2 text-xs">
        <Row label="Current DTI" value={formatPct(currentDti)} tone="neutral" />
        <Row
          label="Projected DTI (with this loan)"
          value={formatPct(projectedDti)}
          tone={projectedDti <= 30 ? 'green' : projectedDti <= 50 ? 'amber' : 'red'}
        />
        <Row
          label="Monthly repayment impact"
          value={`+${formatCurrency(monthlyRepayment, currency, 0)}/mo`}
          tone="neutral"
        />
      </div>
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Safe-instalment capacity</span>
          <span className={cn('font-medium', toneClass(toneFromCapacity(projectedCapacityUsed)))}>
            {formatPct(projectedCapacityUsed, 'integer')}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-muted">
          <div
            className={cn('h-1.5 rounded-full transition-all', barClass(toneFromCapacity(projectedCapacityUsed)))}
            style={{ width: `${Math.min(100, projectedCapacityUsed)}%` }}
          />
        </div>
        {!fitsInCapacity && (
          <div className="mt-2 flex items-start gap-1.5 rounded bg-red-50 px-2 py-1.5 text-[10px] text-red-700 dark:bg-red-950/30 dark:text-red-400">
            <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
            <span>Exceeds safe-instalment capacity by {formatCurrency(projectedExisting - maxSafe, currency, 0)}/mo.</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Cost verdict card ──

function CostVerdictCard({ loan }: { loan: Loan }) {
  const eirFraction = loan.effectiveRate
    ? parseFloat(loan.effectiveRate) / 100  // Persisted is percent
    : loan.projectedCost?.effectiveRate
      ? parseFloat(loan.projectedCost.effectiveRate)  // Engine output is fraction
      : null
  const ratePct = eirFraction != null ? eirFraction * 100 : null
  const benchmarkRate = loan.benchmarkRate ? parseFloat(loan.benchmarkRate) : null
  const verdict = loan.verdict ?? null
  const label = verdict === 'green' ? 'Cheap' : verdict === 'amber' ? 'Fair' : verdict === 'red' ? 'Expensive' : '—'

  return (
    <div className="bg-card p-4">
      <CardHeader icon={<Gauge className="h-4 w-4 text-muted-foreground" />} label="Cost verdict" />
      <div className="mt-3 space-y-2 text-xs">
        <Row label="Effective annual rate" value={ratePct != null ? `${ratePct.toFixed(2)}%` : '—'} tone="neutral" />
        <Row
          label="Benchmark rate"
          value={benchmarkRate != null ? `${benchmarkRate.toFixed(2)}%` : 'Not set'}
          tone="neutral"
        />
        <Row label="Verdict" value={label} tone={(verdict ?? 'neutral') as Tone} />
      </div>
      {benchmarkRate == null && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Set a benchmark rate in portfolio settings for a calibrated verdict.
        </p>
      )}
    </div>
  )
}

// ── Lender exposure card ──

function LenderExposureCard({
  exposure,
  currency,
  isDraft,
}: {
  exposure?: LoanExposure
  currency: string
  isDraft: boolean
}) {
  if (!exposure) {
    return (
      <div className="bg-card p-4">
        <CardHeader icon={<Building2 className="h-4 w-4 text-muted-foreground" />} label="Lender exposure" />
        <p className="mt-2 text-xs text-muted-foreground">Loading…</p>
      </div>
    )
  }
  const cur = exposure.current
  const proj = exposure.projected
  return (
    <div className="bg-card p-4">
      <CardHeader icon={<Building2 className="h-4 w-4 text-muted-foreground" />} label="Lender exposure" />
      <p className="mt-1 truncate text-[11px] text-muted-foreground">{exposure.lenderName}</p>
      <div className="mt-3 space-y-2 text-xs">
        <Row
          label="Current"
          value={`${cur.lenderLoanCount} loan${cur.lenderLoanCount === 1 ? '' : 's'} · ${formatCurrency(cur.lenderPrincipal, currency, 0)} (${parseFloat(cur.lenderPctOfPortfolio).toFixed(0)}%)`}
          tone="neutral"
        />
        <Row
          label={isDraft ? 'After activation' : 'Total'}
          value={`${proj.lenderLoanCount} loan${proj.lenderLoanCount === 1 ? '' : 's'} · ${formatCurrency(proj.lenderPrincipal, currency, 0)} (${parseFloat(proj.lenderPctOfPortfolio).toFixed(0)}%)`}
          tone={exposure.isHighConcentration ? 'amber' : 'neutral'}
        />
      </div>
      {exposure.isHighConcentration && (
        <div className="mt-2 flex items-start gap-1.5 rounded bg-amber-50 px-2 py-1.5 text-[10px] text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">
          <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
          <span>High concentration — this lender will hold &gt;{exposure.concentrationThresholdPct}% of portfolio principal.</span>
        </div>
      )}
    </div>
  )
}

// ── Shared bits ──

function CardHeader({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
  )
}

type Tone = 'neutral' | 'green' | 'amber' | 'red'

function Row({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn('font-medium', toneClass(tone))}>{value}</span>
    </div>
  )
}

function toneClass(tone: Tone): string {
  switch (tone) {
    case 'green': return 'text-emerald-600 dark:text-emerald-400'
    case 'amber': return 'text-amber-600 dark:text-amber-400'
    case 'red': return 'text-red-600 dark:text-red-400'
    case 'neutral': return 'text-foreground'
  }
}

function barClass(tone: Tone): string {
  switch (tone) {
    case 'green': return 'bg-emerald-500'
    case 'amber': return 'bg-amber-500'
    case 'red': return 'bg-red-500'
    case 'neutral': return 'bg-muted-foreground/40'
  }
}

function toneFromCapacity(pct: number): Tone {
  if (pct <= 60) return 'green'
  if (pct <= 85) return 'amber'
  return 'red'
}
