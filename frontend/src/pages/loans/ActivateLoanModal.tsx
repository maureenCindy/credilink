import { useState, useMemo } from 'react'
import { X, Calendar, AlertCircle } from 'lucide-react'
import { useActivateLoan } from '@/hooks/useLoans'
import { calculateLoanPreview, calculateProductPreview, type InterestModel, type RateFrequency } from '@/lib/interest-calculator'
import type { PaymentFrequency, PrincipalPaymentType } from '@/types/loan-product.types'
import type { Loan } from '@/types/loan.types'

// Snapshot fields are JSONB so they come through as Record<string, unknown>; this narrows
// once at the read site so the preview gets the real configured values rather than the
// previously-hardcoded SIMPLE/AMORTIZED defaults (which silently diverged from the schedule
// the backend actually generated at activation).
type InterestMethod = 'SIMPLE' | 'COMPOUND'
type CompoundingFrequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY'

function readSnapshotValue<T extends string>(
  snap: Record<string, unknown> | undefined,
  key: string,
): T | undefined {
  const v = snap?.[key]
  return typeof v === 'string' ? (v as T) : undefined
}

const PRINCIPAL_TYPE_LABELS: Record<PrincipalPaymentType, string> = {
  AMORTIZED: 'Amortized',
  EQUAL_PRINCIPAL: 'Equal principal',
  INTEREST_ONLY: 'Interest-only',
  BULLET: 'Lump sum at maturity',
}

const FREQUENCY_LABELS: Record<PaymentFrequency, { adj: string; noun: string }> = {
  WEEKLY:        { adj: 'Weekly',         noun: 'weekly payments' },
  BI_WEEKLY:     { adj: 'Bi-weekly',      noun: 'bi-weekly payments' },
  MONTHLY:       { adj: 'Monthly',        noun: 'monthly payments' },
  QUARTERLY:     { adj: 'Quarterly',      noun: 'quarterly payments' },
  SEMI_ANNUALLY: { adj: 'Semi-annual',    noun: 'semi-annual payments' },
  ANNUALLY:      { adj: 'Annual',         noun: 'annual payments' },
  BULLET:        { adj: 'One-time',       noun: 'lump-sum payment at maturity' },
}

interface ActivateLoanModalProps {
  loan: Loan
  onClose: () => void
}

export function ActivateLoanModal({ loan, onClose }: ActivateLoanModalProps) {
  const activateLoan = useActivateLoan()

  const today = new Date().toISOString().split('T')[0]
  const defaultMaturity = new Date()
  defaultMaturity.setMonth(defaultMaturity.getMonth() + (loan.repaymentPeriods ?? 12))
  const defaultMaturityStr = defaultMaturity.toISOString().split('T')[0]

  const [disbursementDate, setDisbursementDate] = useState(today)
  const [maturityDate, setMaturityDate] = useState(defaultMaturityStr)

  const dateError = useMemo(() => {
    if (!disbursementDate || !maturityDate) return null
    if (new Date(maturityDate) <= new Date(disbursementDate)) return 'Maturity date must be after disbursement date'
    return null
  }, [disbursementDate, maturityDate])

  // Pull the configured values out of the JSONB snapshots once. These are what the backend
  // will use to generate the schedule at activation time, so the preview must match.
  const interestMethod = readSnapshotValue<InterestMethod>(loan.interestModelSnapshot, 'interestMethod')
  const compoundingFrequency = readSnapshotValue<CompoundingFrequency>(loan.interestModelSnapshot, 'compoundingFrequency')
  const principalPaymentType = readSnapshotValue<PrincipalPaymentType>(loan.repaymentModelSnapshot, 'principalPaymentType')
  const paymentFrequency = (loan.paymentFrequency as PaymentFrequency | undefined)
  const rateFrequency = (loan.rateFrequency ?? 'PA') as RateFrequency
  const isProductBased = !!(paymentFrequency && loan.loanProductId)

  // Preview schedule with the selected dates
  const preview = useMemo(() => {
    if (!disbursementDate || !maturityDate || dateError) return null
    try {
      const rateDecimal = parseFloat(loan.interestRate) / 100
      const tenorDays = Math.round((new Date(maturityDate).getTime() - new Date(disbursementDate).getTime()) / (1000 * 60 * 60 * 24))
      const tenorMonths = tenorDays / 30.4375

      // Product engine — feed the actual snapshot values. Falling back to SIMPLE/AMORTIZED
      // when a snapshot field is missing is safe (legacy loans without snapshots use the
      // legacy path below), but the values should normally be present for product-based loans.
      if (isProductBased && paymentFrequency) {
        return calculateProductPreview({
          principal: parseFloat(loan.principalAmount),
          rate: rateDecimal,
          rateFrequency,
          disbursementDate,
          maturityDate,
          tenorMonths,
          interestMethod: interestMethod ?? 'SIMPLE',
          compoundingFrequency,
          paymentFrequency,
          principalPaymentType: principalPaymentType ?? 'AMORTIZED',
        })
      }

      // Legacy path
      return calculateLoanPreview({
        interestModel: loan.interestModel as InterestModel,
        principal: parseFloat(loan.principalAmount),
        rate: rateDecimal,
        rateFrequency,
        disbursementDate,
        maturityDate,
        repaymentPeriods: loan.repaymentPeriods ?? 12,
      })
    } catch {
      return null
    }
  }, [
    disbursementDate, maturityDate, loan, dateError, isProductBased,
    paymentFrequency, interestMethod, compoundingFrequency, principalPaymentType, rateFrequency,
  ])

  const handleActivate = () => {
    if (dateError) return
    activateLoan.mutate(
      { id: loan.id, dates: { disbursementDate, maturityDate } },
      { onSuccess: () => onClose() }
    )
  }

  const fmt = (val: number | string | undefined) => {
    const num = typeof val === 'string' ? parseFloat(val) : val
    if (num == null || isNaN(num)) return '—'
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-base font-semibold">Activate Loan</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Confirm dates and review before activating {loan.loanCode}</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dates */}
        <div className="space-y-4 px-6 py-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-sm font-medium">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Disbursement Date
              </label>
              <input
                type="date"
                value={disbursementDate}
                onChange={(e) => {
                  setDisbursementDate(e.target.value)
                  // Auto-adjust maturity if needed
                  const newDisb = new Date(e.target.value)
                  const newMat = new Date(newDisb)
                  newMat.setMonth(newMat.getMonth() + (loan.repaymentPeriods ?? 12))
                  setMaturityDate(newMat.toISOString().split('T')[0])
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
              <p className="text-[10px] text-muted-foreground">When the funds are/were disbursed</p>
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-sm font-medium">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Maturity Date
              </label>
              <input
                type="date"
                value={maturityDate}
                onChange={(e) => setMaturityDate(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
              <p className="text-[10px] text-muted-foreground">Auto-calculated from periods, adjustable</p>
            </div>
          </div>

          {dateError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {dateError}
            </div>
          )}

          {/* Summary — six fields chosen to answer "what am I committing to":
              terms (rate + method + repayment style), totals (interest + maturity), and
              schedule shape (payment size + period count). The rate carries its PA/PM suffix
              so it can't be misread as "1% per month" when it's 1% per annum. */}
          {preview && (() => {
            const freqLabels = paymentFrequency ? FREQUENCY_LABELS[paymentFrequency] : null
            const periodicLabel = freqLabels ? `${freqLabels.adj} payment` : 'Periodic payment'
            const isBullet = paymentFrequency === 'BULLET'
            const periodCount = preview.schedule?.length ?? loan.repaymentPeriods ?? 0
            const periodsLabel = freqLabels
              ? `${periodCount} ${freqLabels.noun}`
              : `${periodCount} payments`
            const rateSuffix = rateFrequency === 'PM' ? 'per month' : 'per annum'
            const methodLabel =
              interestMethod === 'COMPOUND'
                ? `Compound${compoundingFrequency ? ` · ${compoundingFrequency.toLowerCase()}` : ''}`
                : interestMethod === 'SIMPLE'
                  ? 'Simple'
                  : null
            const principalLabel = principalPaymentType ? PRINCIPAL_TYPE_LABELS[principalPaymentType] : null

            return (
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Loan Summary</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Principal</p>
                    <p className="font-semibold">{loan.currency} {fmt(loan.principalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Interest rate</p>
                    <p className="font-semibold">{loan.interestRate}% <span className="font-normal text-muted-foreground">{rateSuffix}</span></p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Interest method</p>
                    <p className="font-semibold">{methodLabel ?? <span className="text-muted-foreground">—</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Repayment style</p>
                    <p className="font-semibold">{principalLabel ?? <span className="text-muted-foreground">—</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total interest</p>
                    <p className="font-semibold">{loan.currency} {fmt(preview.loanCost.totalInterest)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Maturity amount</p>
                    <p className="font-semibold">{loan.currency} {fmt(preview.loanCost.maturityAmount)}</p>
                  </div>
                  {!isBullet && (
                    <div>
                      <p className="text-xs text-muted-foreground">{periodicLabel}</p>
                      <p className="font-semibold">{loan.currency} {fmt(preview.loanCost.monthlyRepayment)}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Schedule</p>
                    <p className="font-semibold">{periodsLabel}</p>
                  </div>
                </div>
              </div>
            )
          })()}

          <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/10 px-3 py-2">
            <p className="text-xs text-blue-700 dark:text-blue-400">
              Activating this loan will generate the repayment schedule, create repayment tasks, and move the loan to <strong>ACTIVE</strong> status.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t px-6 py-4">
          <button onClick={onClose} className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">
            Cancel
          </button>
          <button
            onClick={handleActivate}
            disabled={!!dateError || activateLoan.isPending}
            className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {activateLoan.isPending ? 'Activating...' : 'Confirm & Activate'}
          </button>
        </div>
      </div>
    </div>
  )
}
