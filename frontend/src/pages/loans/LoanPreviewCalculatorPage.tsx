import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { cn } from '@/lib/utils'
import {
  type RateFrequency,
  type LoanPreviewResult,
  type PortfolioImpact,
  type ExistingLoan,
  type VerdictLevel,
  calculateProductPreview,
  calculatePortfolioImpact,
  convertRatePaToPm,
  convertRatePmToPa,
  convertRateToAnnual,
  periodsFromTenor,
  getVerdict,
} from '@/lib/interest-calculator'
import { useActiveLoanProducts } from '@/hooks/useLoanProducts'
import type { PaymentFrequency, PrincipalPaymentType } from '@/types/loan-product.types'
import { loansApi, type LoanPreviewApiResponse } from '@/api/loans.api'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Info, AlertTriangle, Plus, Shield } from 'lucide-react'
import { AxiosError } from 'axios'
import { useActivePortfolio, usePortfolioCurrency } from '@/stores/portfolio.store'
import { useLenders } from '@/hooks/useLenders'
import { usePermissions } from '@/providers/PermissionProvider'
import { formatCurrency } from '@/lib/format'

// ── Formatting helpers ──

function fmt(n: number, currency: string): string {
  return formatCurrency(Math.abs(n), currency)
}

function fmtPct(n: number): string {
  return (n * 100).toFixed(2) + '%'
}

function fmtPct4(n: number): string {
  return (n * 100).toFixed(4) + '%'
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0]
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr)
  d.setMonth(d.getMonth() + months)
  return d.toISOString().split('T')[0]
}

// ── Model info ──

const QUICK_AMOUNTS = [10_000, 25_000, 50_000, 100_000, 250_000]

// ── Unified preview result (works for both API and JS fallback) ──

interface UnifiedPreview {
  loanCost: LoanPreviewResult['loanCost']
  schedule: LoanPreviewResult['schedule']
  portfolioImpact: PortfolioImpact | null
  source: 'api' | 'fallback'
}

// ── Convert API response to unified format ──

function apiResponseToUnified(apiRes: LoanPreviewApiResponse): UnifiedPreview {
  return {
    loanCost: {
      principal: apiRes.loanCost.principal,
      totalInterest: apiRes.loanCost.totalInterest,
      interestAsPctOfPrincipal: apiRes.loanCost.interestAsPctOfPrincipal,
      maturityAmount: apiRes.loanCost.maturityAmount,
      monthlyRepayment: apiRes.loanCost.monthlyRepayment,
      periodicRepayment: apiRes.loanCost.monthlyRepayment,
      effectiveAnnualRate: apiRes.loanCost.effectiveAnnualRate,
      tenorMonths: apiRes.loanCost.tenorMonths,
      tenorDays: apiRes.loanCost.tenorDays,
    },
    schedule: apiRes.repaymentSchedule.map((s) => ({
      periodNumber: s.periodNumber,
      dueDate: s.dueDate,
      amountDue: s.amountDue,
      principalDue: s.principalDue,
      interestDue: s.interestDue,
      outstandingBalance: s.outstandingBalance,
      isFinalPeriod: s.isFinalPeriod,
      isGracePeriod: false,
    })),
    portfolioImpact: {
      existingPrincipal: apiRes.portfolioImpact.existingPrincipal,
      newTotalPrincipal: apiRes.portfolioImpact.newTotalPrincipal,
      existingBlendedRate: apiRes.portfolioImpact.existingBlendedRate,
      newBlendedRate: apiRes.portfolioImpact.newBlendedRate,
      existingTotalInterest: apiRes.portfolioImpact.existingTotalInterest,
      newTotalInterest: apiRes.portfolioImpact.newTotalInterest,
      loanCountBefore: apiRes.portfolioImpact.loanCountBefore,
      loanCountAfter: apiRes.portfolioImpact.loanCountAfter,
    },
    source: 'api',
  }
}

// ── Session-storage key for wizard prefill ──
//
// On "Create this loan", the calculator stashes its current inputs and the create-loan wizard
// reads them on mount to skip the user re-typing what they just modelled. Keep the shape
// strict so a stale entry from a different version doesn't accidentally match.
export const CALCULATOR_PREFILL_KEY = 'create-loan-prefill'
export interface CalculatorPrefill {
  principal: number
  interestRate: number          // numeric % (PA or PM, see rateFrequency)
  rateFrequency: 'PA' | 'PM'
  disbursementDate: string      // YYYY-MM-DD
  tenorMonths: number
  interestMethod: 'SIMPLE' | 'COMPOUND'
  compoundingFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
  paymentFrequency: PaymentFrequency
  principalPaymentType: PrincipalPaymentType
  loanProductId?: string
  lenderId?: string
}

// ── Date guards ──
//
// Disbursement must be in a sensible window — far past or far future dates produce numbers
// the user wouldn't act on (a 2099-disbursed loan has no meaning). Aligned with the same
// guard pattern we use on RecordPaymentModal.
const MAX_DISB_DATE = (): string => {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().split('T')[0]
}
const MIN_DISB_DATE = (): string => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 2)
  return d.toISOString().split('T')[0]
}

// ── Main component ──

export default function LoanPreviewCalculatorPage() {
  // Page-level gate. Anyone who can look at loans can model loans; viewer-only users with
  // no loan access never see the page or its sidebar entry. The aggregate-data sections
  // inside (portfolio impact, health score) have a stricter inner gate via canSeeAggregates.
  const { canAccess, can, isLoaded: permsLoaded } = usePermissions()
  const isAllowed = !permsLoaded ? null : (canAccess('loans') && can('loans', 'View Detail'))

  if (isAllowed === null) {
    return <div className="space-y-4 p-6"><div className="h-8 w-64 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="m-6 rounded-lg border border-dashed p-8 text-center">
        <Shield className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
        <p className="mt-3 text-base font-medium">You don't have access to the loan calculator</p>
        <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Loans permission on your role.</p>
      </div>
    )
  }

  return <CalculatorContent />
}

function CalculatorContent() {
  const navigate = useNavigate()
  const portfolio = useActivePortfolio()
  const currency = usePortfolioCurrency()
  const fc = (n: number) => fmt(n, currency)
  const { can } = usePermissions()
  // Aggregate sections (portfolio impact, health score) gated separately — they expose
  // tenant-wide financial data that not every loan-aware user needs. Tenant Owner bypass
  // already covers the all-access case via the IAM resolver.
  const canSeeAggregates = can('analytics', 'View')
  const canCreateLoan = can('loans', 'Create')
  // Only fetch the admin dashboard if the user can actually see the aggregate sections —
  // saves an unnecessary 200KB JSON for users who'll never render those panels.
  const { data: dashboard } = useAdminDashboard({ enabled: canSeeAggregates })

  // Benchmark rate from portfolio settings for verdict
  const benchmarkRate = portfolio?.benchmarkRate ? parseFloat(portfolio.benchmarkRate) : undefined

  const { data: loanProducts } = useActiveLoanProducts(portfolio?.id)
  const { data: lendersData } = useLenders({ size: 100 })
  const lenders = lendersData?.data ?? []
  const [selectedLenderId, setSelectedLenderId] = useState<string | null>(null)

  // Input state — calculator is product-engine-only. The legacy `model` and `periods`
  // constants and the `calculateLoanPreview` fallback branch were removed: they existed
  // only to preview already-created legacy loans, which the calculator never touches.
  const [principal, setPrincipal] = useState(50_000)
  const [rateValue, setRateValue] = useState(6)
  const [rateFreq, setRateFreq] = useState<RateFrequency>('PA')
  const [disbDate, setDisbDate] = useState(todayStr)
  const [matDate, setMatDate] = useState(() => addMonths(todayStr(), 12))

  // Product engine fields (the only engine — legacy was removed when product-based loans
  // landed; calculator never previewed legacy in production).
  const [interestMethod, setInterestMethod] = useState<'SIMPLE' | 'COMPOUND'>('SIMPLE')
  const [compoundingFrequency, setCompoundingFrequency] = useState<'MONTHLY' | 'QUARTERLY' | 'YEARLY'>('MONTHLY')
  const [paymentFrequency, setPaymentFrequency] = useState<PaymentFrequency>('MONTHLY')
  const [principalPaymentType, setPrincipalPaymentType] = useState<PrincipalPaymentType>('AMORTIZED')
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)

  // computedPeriods is defined after tenorMonths below

  // Apply product template
  const applyProduct = (productId: string) => {
    const product = loanProducts?.find((p) => p.id === productId)
    if (!product) return
    setSelectedProductId(productId)
    setInterestMethod(product.interestMethod)
    if (product.compoundingFrequency) setCompoundingFrequency(product.compoundingFrequency)
    if (product.defaultPaymentFrequency) setPaymentFrequency(product.defaultPaymentFrequency)
    setPrincipalPaymentType(product.principalPaymentType)
    if (product.rateFrequency === 'PM') setRateFreq('PM')
    else setRateFreq('PA')
    if (product.defaultRate) setRateValue(parseFloat(product.defaultRate))
    if (product.defaultTenor) {
      const newMat = addMonths(disbDate, product.defaultTenor)
      setMatDate(newMat)
    }
  }

  // Preview state
  const [preview, setPreview] = useState<UnifiedPreview | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isFallback, setIsFallback] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null)
  const abortRef = useRef<AbortController>(null)

  // Derived tenor
  const tenorDays = useMemo(() => {
    const d = new Date(disbDate)
    const m = new Date(matDate)
    return Math.max(0, Math.round((m.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)))
  }, [disbDate, matDate])

  const tenorMonths = useMemo(() => Math.round(tenorDays / 30.4375), [tenorDays])
  const computedPeriods = useMemo(() => periodsFromTenor(tenorMonths, paymentFrequency), [tenorMonths, paymentFrequency])

  // Conversion hint
  const conversionHint = rateFreq === 'PA'
    ? `${rateValue.toFixed(2)}% p.a. = ${convertRatePaToPm(rateValue).toFixed(4)}% p.m.`
    : `${rateValue.toFixed(4)}% p.m. = ${convertRatePmToPa(rateValue).toFixed(2)}% p.a.`

  // Valid inputs check. Periods (computedPeriods) is derived from tenor + frequency, so a
  // valid tenor always implies at least one period — no separate guard needed.
  const isValid = principal >= 1000 && rateValue > 0 && tenorDays >= 30 && computedPeriods >= 1

  // Annual nominal rate as decimal fraction (always converted to PA)
  const annualNominalRate = useMemo(() => {
    const rateDecimal = rateValue / 100
    return convertRateToAnnual(rateDecimal, rateFreq)
  }, [rateValue, rateFreq])

  // JS fallback calculation. Used when the backend preview endpoint is unreachable; produces
  // approximate numbers via the same product-engine logic the backend runs in Kotlin. Numbers
  // can drift slightly from API output when rounding rules diverge — surfaced via the "Offline
  // mode" banner and the Create CTA stays disabled in that mode.
  const computeJsFallback = useCallback((): UnifiedPreview | null => {
    if (!isValid) return null
    try {
      const jsResult: LoanPreviewResult = calculateProductPreview({
        principal,
        rate: rateValue / 100,
        rateFrequency: rateFreq,
        disbursementDate: disbDate,
        maturityDate: matDate,
        tenorMonths,
        interestMethod,
        compoundingFrequency: interestMethod === 'COMPOUND' ? compoundingFrequency : undefined,
        paymentFrequency,
        principalPaymentType,
      })

      // Portfolio impact only when the user has aggregate access AND the dashboard fetched.
      let portfolioImpact: PortfolioImpact | null = null
      if (canSeeAggregates && dashboard) {
        const kpis = dashboard.kpis
        const existingLoans: ExistingLoan[] = kpis.totalPrincipal > 0
          ? [{ principal: kpis.totalPrincipal, effectiveRate: kpis.blendedEffectiveRate / 100 }]
          : []
        portfolioImpact = calculatePortfolioImpact(existingLoans, dashboard.totalInterestCost.totalInterest, jsResult.loanCost, kpis.activeLoanCount)
      }

      return { loanCost: jsResult.loanCost, schedule: jsResult.schedule, portfolioImpact, source: 'fallback' }
    } catch {
      return null
    }
  }, [isValid, principal, rateValue, rateFreq, disbDate, matDate, dashboard, canSeeAggregates, interestMethod, compoundingFrequency, paymentFrequency, principalPaymentType, tenorMonths])

  // Debounced API call with JS fallback
  useEffect(() => {
    if (!isValid) {
      setPreview(null)
      setApiError(null)
      setIsFallback(false)
      return
    }

    setIsLoading(true)

    // Clear previous debounce
    if (debounceRef.current) clearTimeout(debounceRef.current)
    // Abort previous request
    if (abortRef.current) abortRef.current.abort()

    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController()
      abortRef.current = controller

      try {
        // Product-engine mode: backend dispatches to LoanCalculationEngine and produces
        // numbers that match the JS fallback engine row-for-row. Legacy `interestModel` is
        // omitted intentionally — the new request shape supersedes it.
        const { data } = await loansApi.preview({
          principal,
          annualNominalRate,
          disbursementDate: disbDate,
          maturityDate: matDate,
          repaymentPeriods: computedPeriods,
          interestMethod,
          compoundingFrequency: interestMethod === 'COMPOUND' ? compoundingFrequency : undefined,
          paymentFrequency,
          principalPaymentType,
        })

        if (controller.signal.aborted) return

        setPreview(apiResponseToUnified(data.data!))
        setIsFallback(false)
        setApiError(null)
      } catch (err) {
        if (controller.signal.aborted) return

        const axiosErr = err as AxiosError<{ message?: string }>
        const status = axiosErr.response?.status

        // 401/403 — never fall back, show access error. The 403 message used to say
        // "Admin role required" but the actual gate is `loans:read`; correct copy below
        // points the user at the real capability.
        if (status === 401 || status === 403) {
          setApiError(
            status === 401
              ? 'Session expired. Please log in again.'
              : 'You don\'t have permission to preview loans. Ask an admin to grant the Loans permission on your role.'
          )
          setPreview(null)
          setIsFallback(false)
          setIsLoading(false)
          return
        }

        // 400 — validation error from API, show it
        if (status === 400) {
          const msg = axiosErr.response?.data?.message || 'Invalid input'
          setApiError(msg)
          setPreview(null)
          setIsFallback(false)
          setIsLoading(false)
          return
        }

        // Network error, 500, timeout — fall back to JS
        const fallback = computeJsFallback()
        setPreview(fallback)
        setIsFallback(true)
        setApiError(null)
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 400)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [principal, annualNominalRate, disbDate, matDate, computedPeriods, interestMethod, compoundingFrequency, paymentFrequency, principalPaymentType, isValid, computeJsFallback])

  // Verdict — uses configurable thresholds from portfolio settings
  const verdict: VerdictLevel = preview
    ? getVerdict(preview.loanCost.effectiveAnnualRate, preview.loanCost.tenorMonths, benchmarkRate)
    : 'amber'

  // Freq toggle handler
  const handleFreqToggle = useCallback((newFreq: RateFrequency) => {
    if (newFreq === rateFreq) return
    const converted = newFreq === 'PM' ? convertRatePaToPm(rateValue) : convertRatePmToPa(rateValue)
    setRateValue(parseFloat(converted.toFixed(4)))
    setRateFreq(newFreq)
  }, [rateFreq, rateValue])

  // Tenor slider -> update maturity date
  const handleTenorChange = useCallback((months: number) => {
    setMatDate(addMonths(disbDate, months))
  }, [disbDate])

  const portfolioImpact = preview?.portfolioImpact ?? null

  return (
    <div className="flex flex-col">
      {/* Page header */}
      <div className="border-b bg-card px-6 py-5">
        <h1 className="text-lg font-semibold">Loan Calculator</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Punch in proposed loan terms — see the cost and portfolio impact instantly before creating the loan.
        </p>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-[420px_1fr] lg:divide-x">
        {/* ── LEFT PANEL: Inputs ── */}
        {/* Bottom padding on mobile clears the fixed summary card (~96px tall) — without
            it the lender selector at the bottom would sit underneath the sticky overlay. */}
        <div className="overflow-y-auto bg-card p-6 pb-32 lg:pb-6">
          {/* Product template */}
          {loanProducts && loanProducts.length > 0 && (
            <>
              <SectionLabel>Product template</SectionLabel>
              <div className="mb-4">
                <select value={selectedProductId ?? ''} onChange={(e) => { if (e.target.value) { applyProduct(e.target.value) } else { setSelectedProductId(null) } }} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-primary">
                  <option value="">Manual configuration</option>
                  {loanProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </>
          )}

          {/* Interest config */}
          <SectionLabel>Interest</SectionLabel>
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-muted-foreground">Method</label>
              <select value={interestMethod} onChange={(e) => { setInterestMethod(e.target.value as any) }} className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-primary">
                <option value="SIMPLE">Simple</option>
                <option value="COMPOUND">Compound</option>
              </select>
            </div>
            {interestMethod === 'COMPOUND' && (
              <div>
                <label className="mb-1 block text-[10px] text-muted-foreground">Compounding</label>
                <select value={compoundingFrequency} onChange={(e) => setCompoundingFrequency(e.target.value as any)} className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-primary">
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              </div>
            )}
          </div>

          {/* Repayment structure — frequency=BULLET implies principal-type=BULLET (no
              periods to amortize). The principal-type field hides accordingly; same rule
              as the wizard. Selecting BULLET frequency auto-couples the principal-type
              state below via onChange. */}
          <SectionLabel>Repayment</SectionLabel>
          <div className={cn('mb-5 grid gap-2', paymentFrequency !== 'BULLET' && 'grid-cols-2')}>
            <div>
              <label className="mb-1 block text-[10px] text-muted-foreground">Frequency</label>
              <select
                value={paymentFrequency}
                onChange={(e) => {
                  const next = e.target.value as PaymentFrequency
                  setPaymentFrequency(next)
                  // Auto-couple principal-type when switching to BULLET; reset to AMORTIZED
                  // (most common) when leaving BULLET so the user has a sensible default.
                  if (next === 'BULLET') setPrincipalPaymentType('BULLET')
                  else if (principalPaymentType === 'BULLET') setPrincipalPaymentType('AMORTIZED')
                  
                }}
                className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-primary"
              >
                <option value="WEEKLY">Weekly</option>
                <option value="BI_WEEKLY">Bi-Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="SEMI_ANNUALLY">Semi-Annually</option>
                <option value="ANNUALLY">Annually</option>
                <option value="BULLET">One payment at maturity</option>
              </select>
              {paymentFrequency === 'BULLET' && (
                <p className="mt-1 text-[10px] text-muted-foreground">One combined payment at maturity. No periodic payments.</p>
              )}
            </div>
            {paymentFrequency !== 'BULLET' && (
              <div>
                <label className="mb-1 block text-[10px] text-muted-foreground">Principal Type</label>
                <select value={principalPaymentType === 'BULLET' ? 'INTEREST_ONLY' : principalPaymentType} onChange={(e) => { setPrincipalPaymentType(e.target.value as PrincipalPaymentType) }} className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-primary">
                  <option value="AMORTIZED">Amortized</option>
                  <option value="EQUAL_PRINCIPAL">Equal Principal</option>
                  <option value="INTEREST_ONLY">Interest Only</option>
                </select>
              </div>
            )}
          </div>

          {/* Principal */}
          <SectionLabel>Loan amount</SectionLabel>
          <div className="mb-3">
            <label className="mb-1.5 block text-xs text-muted-foreground">Principal amount</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currency.substring(0, 1)}</span>
              <input
                type="number"
                value={principal}
                min={1000}
                step={1000}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-border bg-background pl-6 pr-3 font-mono text-sm outline-none focus:border-primary"
              />
            </div>
          </div>
          <div className="mb-5 flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                onClick={() => setPrincipal(amt)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                  principal === amt
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-muted hover:bg-accent'
                )}
              >
                {amt >= 1000 ? `${amt / 1000}k` : amt}
              </button>
            ))}
          </div>

          {/* Interest rate */}
          <SectionLabel>Interest rate</SectionLabel>
          <div className="mb-3 flex gap-0.5 rounded-full border border-border p-0.5">
            {(['PA', 'PM'] as const).map((f) => (
              <button
                key={f}
                onClick={() => handleFreqToggle(f)}
                className={cn(
                  'flex-1 rounded-full py-1.5 text-xs font-medium transition-colors',
                  rateFreq === f
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted'
                )}
              >
                {f === 'PA' ? 'Per annum (p.a.)' : 'Per month (p.m.)'}
              </button>
            ))}
          </div>
          <div className="mb-2">
            <span className="font-mono text-sm font-medium">{rateValue.toFixed(rateFreq === 'PM' ? 4 : 2)}% {rateFreq === 'PA' ? 'per annum' : 'per month'}</span>
          </div>
          <input
            type="range"
            min={rateFreq === 'PA' ? 0.1 : 0.01}
            max={rateFreq === 'PA' ? 30 : 5}
            step={rateFreq === 'PA' ? 0.1 : 0.01}
            value={rateValue}
            onChange={(e) => setRateValue(parseFloat(e.target.value))}
            className="mb-1 w-full accent-primary"
          />
          <div className="mb-3 flex justify-between text-[10px] font-mono text-muted-foreground">
            <span>{rateFreq === 'PA' ? '0.1%' : '0.01%'}</span>
            <span>{rateFreq === 'PA' ? '30%' : '5%'}</span>
          </div>
          <div className="mb-1">
            <label className="mb-1.5 block text-xs text-muted-foreground">
              Enter rate (% {rateFreq === 'PA' ? 'p.a.' : 'p.m.'})
            </label>
            <input
              type="number"
              value={rateValue}
              min={0.01}
              max={200}
              step={0.01}
              onChange={(e) => setRateValue(parseFloat(e.target.value) || 0)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="mb-5 flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-[11px] text-primary">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono font-medium">{conversionHint}</span>
          </div>

          {/* Loan duration */}
          <SectionLabel>Loan duration</SectionLabel>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-disb-date" className="mb-1.5 block text-xs text-muted-foreground">Disbursement date</label>
              <input
                id="calc-disb-date"
                type="date"
                value={disbDate}
                min={MIN_DISB_DATE()}
                max={MAX_DISB_DATE()}
                onChange={(e) => {
                  setDisbDate(e.target.value)
                  setMatDate(addMonths(e.target.value, tenorMonths || 12))
                }}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label htmlFor="calc-mat-date" className="mb-1.5 block text-xs text-muted-foreground">Maturity date</label>
              <input
                id="calc-mat-date"
                type="date"
                value={matDate}
                min={disbDate}
                onChange={(e) => setMatDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>
          <div className="mb-2">
            <span className="font-mono text-sm font-medium">{tenorMonths} months ({tenorDays} days)</span>
          </div>
          <input
            type="range"
            min={1}
            max={60}
            step={1}
            value={tenorMonths}
            onChange={(e) => handleTenorChange(parseInt(e.target.value))}
            className="mb-1 w-full accent-primary"
          />
          <div className="mb-5 flex justify-between text-[10px] font-mono text-muted-foreground">
            <span>1 mo</span>
            <span>60 mo</span>
          </div>

          {/* Computed periods */}
          <div className="mb-5 rounded-lg border-l-[3px] border-primary/30 bg-primary/5 px-3 py-2.5 text-[11px] text-primary">
            {tenorMonths} months × {paymentFrequency.replace(/_/g, ' ').toLowerCase()} = <strong>{computedPeriods} payments</strong>
          </div>

          {/* Optional lender selector — only used to pre-fill the create-loan wizard when
              the user clicks "Create this loan". The previous version also rendered a
              "Lender Exposure" panel, but it relied on a `dashboard.lenderExposure` field
              that doesn't exist on the AdminDashboard response (the actual field is
              `investorConcentration` and only carries names, not lender IDs). So the
              exposure block was always silently empty. Removed; revisit if/when the
              backend exposes per-lender exposure with stable IDs. */}
          <SectionLabel>Lender (optional)</SectionLabel>
          <label htmlFor="calc-lender" className="sr-only">Lender</label>
          <select
            id="calc-lender"
            value={selectedLenderId ?? ''}
            onChange={(e) => setSelectedLenderId(e.target.value || null)}
            className="mb-3 h-9 w-full rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-primary"
          >
            <option value="">No lender selected</option>
            {lenders.map((l) => (
              <option key={l.id} value={l.id}>{l.firstName} {l.surname} — {l.lenderCode}</option>
            ))}
          </select>
        </div>

        {/* ── RIGHT PANEL: Results ── */}
        <div className="overflow-y-auto p-6">
          {/* Fallback warning banner */}
          {isFallback && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Offline mode</strong> — calculations are indicative. Connect to RepayIntel to get authoritative figures.
              </div>
            </div>
          )}

          {/* API error banner */}
          {apiError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 p-3.5 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>{apiError}</div>
            </div>
          )}

          {/* Loading state */}
          {isLoading && !preview && (
            <div className="flex h-64 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}

          {!preview && !isLoading && !apiError && (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              Enter valid loan terms to see the preview.
            </div>
          )}

          {preview && (
            <>
              {/* Verdict banner */}
              <VerdictBanner verdict={verdict} preview={preview} currency={currency} />

              {/* Loan cost cards */}
              <div className="mb-4 rounded-xl border bg-card p-4">
                <h3 className="mb-3 text-sm font-medium">This loan — cost breakdown</h3>
                <div className="mb-2.5 grid grid-cols-2 gap-2.5 lg:grid-cols-3">
                  <ResultCard
                    label="Principal"
                    value={fc(preview.loanCost.principal)}
                    sub="Amount borrowed"
                    accent="neutral"
                  />
                  <ResultCard
                    label="Total interest"
                    value={fc(preview.loanCost.totalInterest)}
                    sub={`${preview.loanCost.interestAsPctOfPrincipal.toFixed(1)}% of principal`}
                    accent="amber"
                  />
                  <ResultCard
                    label="Maturity amount"
                    value={fc(preview.loanCost.maturityAmount)}
                    sub="Total repayable"
                    accent="purple"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <ResultCard
                    label="Periodic repayment"
                    value={fc(preview.loanCost.monthlyRepayment)}
                    sub={`Over ${computedPeriods} period${computedPeriods !== 1 ? 's' : ''}`}
                    accent="green"
                  />
                  <ResultCard
                    label="Effective rate"
                    value={fmtPct4(preview.loanCost.effectiveAnnualRate)}
                    sub="True annual cost"
                    accent="neutral"
                  />
                </div>
              </div>

              {/* Portfolio impact — only for users with aggregate-data access. Shows
                  tenant-wide blended rate and total interest cost, which Loan Officer
                  roles probably shouldn't see by default. */}
              {canSeeAggregates && portfolioImpact && (
                <div className="mb-4 rounded-xl border bg-card p-4">
                  <h3 className="mb-3 text-sm font-medium">Portfolio impact — before vs after this loan</h3>
                  <ImpactRow
                    label="Total principal under management"
                    before={fc(portfolioImpact.existingPrincipal)}
                    after={fc(portfolioImpact.newTotalPrincipal)}
                    delta={`+${fc(preview.loanCost.principal)}`}
                    deltaType="up"
                  />
                  <ImpactRow
                    label="Blended effective cost of capital"
                    before={fmtPct(portfolioImpact.existingBlendedRate)}
                    after={fmtPct(portfolioImpact.newBlendedRate)}
                    delta={`${portfolioImpact.newBlendedRate >= portfolioImpact.existingBlendedRate ? '+' : ''}${((portfolioImpact.newBlendedRate - portfolioImpact.existingBlendedRate) * 100).toFixed(2)}%`}
                    deltaType={
                      portfolioImpact.newBlendedRate > portfolioImpact.existingBlendedRate + 0.005
                        ? 'bad'
                        : portfolioImpact.newBlendedRate < portfolioImpact.existingBlendedRate - 0.005
                          ? 'good'
                          : 'neutral'
                    }
                  />
                  <ImpactRow
                    label="Total interest cost (portfolio)"
                    before={fc(portfolioImpact.existingTotalInterest)}
                    after={fc(portfolioImpact.newTotalInterest)}
                    delta={`+${fc(preview.loanCost.totalInterest)}`}
                    deltaType="up"
                  />
                  <ImpactRow
                    label="Number of active loans"
                    before={`${portfolioImpact.loanCountBefore} loans`}
                    after={`${portfolioImpact.loanCountAfter} loans`}
                    delta="+1"
                    deltaType="neutral"
                    isLast
                  />
                </div>
              )}

              {/* Current health score context — same gate as portfolio impact. */}
              {canSeeAggregates && dashboard && (
                <div className="mb-4 rounded-xl border bg-card p-4">
                  <h3 className="mb-3 text-sm font-medium">Current portfolio health</h3>
                  <div className="flex items-center gap-4">
                    <span className={cn(
                      'text-5xl font-light',
                      dashboard.healthScore.score >= 85 ? 'text-emerald-700 dark:text-emerald-400' :
                      dashboard.healthScore.score >= 70 ? 'text-amber-700 dark:text-amber-400' : 'text-red-700 dark:text-red-400'
                    )}>
                      {dashboard.healthScore.score}
                    </span>
                    <div className="flex-1">
                      <div className="mb-2 h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            dashboard.healthScore.score >= 85 ? 'bg-emerald-500' :
                            dashboard.healthScore.score >= 70 ? 'bg-amber-500' : 'bg-red-500'
                          )}
                          style={{ width: `${dashboard.healthScore.score}%` }}
                        />
                      </div>
                      <p className="text-xs font-medium">
                        {dashboard.healthScore.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Health score tracks collection rate, overdue repayments, diversification, and task completion — it updates as payments are made, not when loans are added.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Repayment schedule chart (SVG bars) */}
              <div className="mb-4 rounded-xl border bg-card p-4">
                <h3 className="mb-3 text-sm font-medium">Repayment schedule — visual</h3>
                <ScheduleChart schedule={preview.schedule} />
              </div>

              {/* Repayment schedule table */}
              <div className="rounded-xl border bg-card p-4">
                <h3 className="mb-3 text-sm font-medium">Repayment schedule — detail</h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b text-left">
                        <th className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">#</th>
                        <th className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
                        <th className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Amount due</th>
                        <th className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Outstanding balance</th>
                        <th className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.schedule.map((row) => (
                        <tr
                          key={row.periodNumber}
                          className={cn(
                            'border-b last:border-0',
                            row.isFinalPeriod && 'bg-amber-50 dark:bg-amber-950/20'
                          )}
                        >
                          <td className="px-2.5 py-2 font-mono font-medium">{row.periodNumber}</td>
                          <td className="px-2.5 py-2 font-mono text-muted-foreground">
                            {new Date(row.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                          <td className="px-2.5 py-2 font-mono font-medium">{fc(row.amountDue)}</td>
                          <td className="px-2.5 py-2 font-mono text-muted-foreground">{fc(row.outstandingBalance)}</td>
                          <td className={cn(
                            'px-2.5 py-2 font-mono',
                            row.isFinalPeriod ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
                          )}>
                            {row.isFinalPeriod ? 'Final / maturity' : 'Instalment'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Create this loan — gated by `loans:Create` and disabled in fallback mode
              (numbers may differ from the authoritative backend math; the user shouldn't
              create a loan from indicative figures). Stashes the modelled inputs in
              sessionStorage so the wizard can pre-fill instead of forcing the user to
              re-type. */}
          {preview && !isLoading && canCreateLoan && (
            <div className="mt-6 rounded-lg border bg-card p-4">
              <p className="mb-2 text-sm text-muted-foreground">Happy with these terms?</p>
              <button
                onClick={() => {
                  const prefill: CalculatorPrefill = {
                    principal,
                    interestRate: rateValue,
                    rateFrequency: rateFreq,
                    disbursementDate: disbDate,
                    tenorMonths,
                    interestMethod,
                    compoundingFrequency: interestMethod === 'COMPOUND' ? compoundingFrequency : undefined,
                    paymentFrequency,
                    principalPaymentType,
                    loanProductId: selectedProductId ?? undefined,
                    lenderId: selectedLenderId ?? undefined,
                  }
                  sessionStorage.setItem(CALCULATOR_PREFILL_KEY, JSON.stringify(prefill))
                  navigate('/loans/new')
                }}
                disabled={isFallback}
                title={isFallback ? "Connect to RepayIntel to create — offline numbers are indicative" : undefined}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Create this loan
              </button>
              {isFallback && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Numbers above are an offline estimate. Reconnect to RepayIntel before creating to ensure the wizard reflects authoritative math.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sticky bottom summary — mobile-only. Below lg the inputs and results are stacked
          (inputs first), so changing a slider used to require scrolling down to see how the
          numbers moved. This card pins the headline figures to the viewport while the user
          edits inputs — a far smaller change than reflowing the whole page into tabs. */}
      {preview && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur-sm lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    verdict === 'green' && 'bg-emerald-500',
                    verdict === 'amber' && 'bg-amber-500',
                    verdict === 'red' && 'bg-red-500',
                  )}
                  aria-hidden="true"
                />
                <p className="truncate text-[11px] uppercase tracking-wider text-muted-foreground">
                  {verdict === 'green' ? 'Favourable' : verdict === 'amber' ? 'Moderate' : 'High cost'}
                </p>
              </div>
              <p className="mt-0.5 truncate font-mono text-base font-semibold leading-tight">
                {fc(preview.loanCost.monthlyRepayment)}
                <span className="ml-1 text-[11px] font-normal text-muted-foreground">/period</span>
              </p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Interest</p>
              <p className="truncate font-mono text-sm font-medium tabular-nums">{fc(preview.loanCost.totalInterest)}</p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Principal</p>
              <p className="truncate font-mono text-sm font-medium tabular-nums">{fc(preview.loanCost.principal)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Sub-components ──

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
      {children}
    </p>
  )
}

function ResultCard({ label, value, sub, accent }: {
  label: string
  value: string
  sub: string
  accent: 'green' | 'amber' | 'red' | 'purple' | 'neutral'
}) {
  const accentColors = {
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    purple: 'bg-violet-500',
    neutral: 'bg-primary',
  }

  return (
    <div className="relative overflow-hidden rounded-xl border p-3.5">
      <div className={cn('absolute left-0 right-0 top-0 h-0.5', accentColors[accent])} />
      <p className="mb-1.5 text-[11px] text-muted-foreground">{label}</p>
      <p className="text-xl font-light leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
    </div>
  )
}

function ImpactRow({ label, before, after, delta, deltaType, isLast }: {
  label: string
  before: string
  after: string
  delta: string
  deltaType: 'up' | 'bad' | 'good' | 'neutral'
  isLast?: boolean
}) {
  const deltaStyles = {
    up: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
    bad: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
    good: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
    neutral: 'bg-muted text-muted-foreground',
  }

  return (
    <div className={cn('py-2.5', !isLast && 'border-b')}>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">{label}</span>
        <span className={cn('shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium', deltaStyles[deltaType])}>
          {delta}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">{before}</span>
        <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground/50" />
        <span className="font-mono text-xs font-medium">{after}</span>
      </div>
    </div>
  )
}

function VerdictBanner({ verdict, preview, currency }: {
  verdict: VerdictLevel
  preview: UnifiedPreview
  currency: string
}) {
  const styles = {
    green: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    red: 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300',
  }

  const dotStyles = {
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  }

  const { loanCost, portfolioImpact } = preview
  const blendedStr = portfolioImpact ? fmtPct(portfolioImpact.newBlendedRate) : 'N/A'

  const messages = {
    green: `<strong>Favourable terms.</strong> This loan carries a ${fmtPct4(loanCost.effectiveAnnualRate)} effective rate over ${loanCost.tenorMonths.toFixed(0)} months. Total cost is ${fmt(loanCost.totalInterest, currency)} — ${loanCost.interestAsPctOfPrincipal.toFixed(1)}% of principal. Adding this loan brings blended portfolio rate to ${blendedStr}.`,
    amber: `<strong>Moderate cost.</strong> At ${fmtPct4(loanCost.effectiveAnnualRate)} effective rate, this loan will cost ${fmt(loanCost.totalInterest, currency)} in interest over ${loanCost.tenorMonths.toFixed(0)} months. The blended portfolio rate moves to ${blendedStr}. Consider negotiating a lower rate if possible.`,
    red: `<strong>High cost loan.</strong> The effective rate of ${fmtPct4(loanCost.effectiveAnnualRate)} is above the portfolio's risk thresholds. Total interest of ${fmt(loanCost.totalInterest, currency)} is ${loanCost.interestAsPctOfPrincipal.toFixed(1)}% of principal.`,
  }

  return (
    <div className={cn('mb-4 flex items-start gap-2.5 rounded-lg p-3.5 text-sm', styles[verdict])}>
      <div className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', dotStyles[verdict])} />
      <div className="flex-1 leading-relaxed">
        <div dangerouslySetInnerHTML={{ __html: messages[verdict] }} />
        {verdict === 'red' && (
          <div className="mt-2 text-xs">
            <strong>Try:</strong> a lower interest rate, a shorter tenor, or a different repayment frequency. Risk thresholds are configured in <em>Portfolio Settings → Risk Thresholds</em>.
          </div>
        )}
      </div>
    </div>
  )
}

function ScheduleChart({ schedule }: { schedule: UnifiedPreview['schedule'] }) {
  if (schedule.length === 0) return null

  const maxAmount = Math.max(...schedule.map((s) => s.amountDue))
  const barWidth = Math.max(8, Math.min(40, 600 / schedule.length - 4))
  const chartHeight = 160
  const chartWidth = schedule.length * (barWidth + 4)

  return (
    <div className="overflow-x-auto">
      <svg width={Math.max(chartWidth, 300)} height={chartHeight + 30} className="block">
        {schedule.map((entry, i) => {
          const barHeight = maxAmount > 0 ? (entry.amountDue / maxAmount) * chartHeight : 0
          const x = i * (barWidth + 4) + 2
          const y = chartHeight - barHeight
          const fill = entry.isFinalPeriod ? '#ef4444' : '#22c55e'
          return (
            <g key={entry.periodNumber}>
              <rect x={x} y={y} width={barWidth} height={barHeight} rx={3} fill={fill} opacity={0.85} />
              {schedule.length <= 24 && (
                <text
                  x={x + barWidth / 2}
                  y={chartHeight + 14}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[9px]"
                >
                  {entry.periodNumber}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
