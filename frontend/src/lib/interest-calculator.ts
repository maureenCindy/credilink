import type { PaymentFrequency, PrincipalPaymentType, InterestPaymentTiming, GracePeriodType } from '@/types/loan-product.types'

// ── Legacy types (kept for backward compat) ──

export type InterestModel = 'COMPOUNDED_BULLET' | 'NON_COMPOUND_MONTHLY' | 'NON_COMPOUND_BULLET'
export type RateFrequency = 'PA' | 'PM'

// ── Result types ──

export interface LoanCostResult {
  principal: number
  totalInterest: number
  interestAsPctOfPrincipal: number
  maturityAmount: number
  monthlyRepayment: number
  periodicRepayment: number
  effectiveAnnualRate: number
  tenorMonths: number
  tenorDays: number
  paymentFrequency?: string
}

export interface ScheduleEntry {
  periodNumber: number
  dueDate: string
  amountDue: number
  principalDue: number
  interestDue: number
  outstandingBalance: number
  isFinalPeriod: boolean
  isGracePeriod: boolean
}

export interface PortfolioImpact {
  existingPrincipal: number
  newTotalPrincipal: number
  existingBlendedRate: number
  newBlendedRate: number
  existingTotalInterest: number
  newTotalInterest: number
  loanCountBefore: number
  loanCountAfter: number
}

export interface LoanPreviewResult {
  loanCost: LoanCostResult
  schedule: ScheduleEntry[]
}

// ── New product-based input ──

export interface ProductPreviewInputs {
  principal: number
  rate: number
  rateFrequency: RateFrequency
  disbursementDate: string
  maturityDate: string
  tenorMonths: number
  interestMethod: 'SIMPLE' | 'COMPOUND'
  compoundingFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
  paymentFrequency: PaymentFrequency
  principalPaymentType: PrincipalPaymentType
  interestPaymentTiming?: InterestPaymentTiming
  gracePeriodType?: GracePeriodType
  gracePeriodDuration?: number
}

// ── Legacy input (kept for backward compat) ──

export interface LoanPreviewInputs {
  interestModel: InterestModel
  principal: number
  rate: number
  rateFrequency: RateFrequency
  disbursementDate: string
  maturityDate: string
  repaymentPeriods: number
}

// ── Rate conversion ──

export function convertRateToAnnual(rate: number, frequency: RateFrequency): number {
  return frequency === 'PM' ? rate * 12 : rate
}
export function convertRatePmToPa(pm: number): number { return pm * 12 }
export function convertRatePaToPm(pa: number): number { return pa / 12 }

// ── Tenor ──

function calcTenorDays(disbursement: string, maturity: string): number {
  const d = new Date(disbursement)
  const m = new Date(maturity)
  return Math.round((m.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
}

function calcTenorMonths(tenorDays: number): number {
  return tenorDays / 30.4375
}

// ── Rounding ──

function round2(n: number): number { return Math.round((n + Number.EPSILON) * 100) / 100 }
function round4(n: number): number { return Math.round((n + Number.EPSILON) * 10000) / 10000 }

// ── Frequency helpers ──

const PERIODS_PER_YEAR: Record<PaymentFrequency, number> = {
  WEEKLY: 52, BI_WEEKLY: 26, MONTHLY: 12, QUARTERLY: 4,
  SEMI_ANNUALLY: 2, ANNUALLY: 1, BULLET: 1,
}

const MONTHS_PER_PERIOD: Record<PaymentFrequency, number> = {
  WEEKLY: 1 / 4.33, BI_WEEKLY: 1 / 2.17, MONTHLY: 1, QUARTERLY: 3,
  SEMI_ANNUALLY: 6, ANNUALLY: 12, BULLET: 0,
}

export function periodsFromTenor(tenorMonths: number, frequency: PaymentFrequency): number {
  if (frequency === 'BULLET') return 1
  const mpp = MONTHS_PER_PERIOD[frequency]
  return Math.max(1, Math.round(tenorMonths / mpp))
}

function advanceDate(date: Date, periods: number, frequency: PaymentFrequency): Date {
  const d = new Date(date)
  switch (frequency) {
    case 'WEEKLY': d.setDate(d.getDate() + periods * 7); break
    case 'BI_WEEKLY': d.setDate(d.getDate() + periods * 14); break
    case 'MONTHLY': d.setMonth(d.getMonth() + periods); break
    case 'QUARTERLY': d.setMonth(d.getMonth() + periods * 3); break
    case 'SEMI_ANNUALLY': d.setMonth(d.getMonth() + periods * 6); break
    case 'ANNUALLY': d.setFullYear(d.getFullYear() + periods); break
    case 'BULLET': break
  }
  return d
}

// ── Product-based calculation engine (mirrors backend LoanCalculationEngine) ──

export function calculateProductPreview(inputs: ProductPreviewInputs): LoanPreviewResult {
  const annualRate = convertRateToAnnual(inputs.rate, inputs.rateFrequency)
  const tenorDays = calcTenorDays(inputs.disbursementDate, inputs.maturityDate)
  const tenorMonths = inputs.tenorMonths || calcTenorMonths(tenorDays)
  const totalPeriods = periodsFromTenor(tenorMonths, inputs.paymentFrequency)
  const ppy = PERIODS_PER_YEAR[inputs.paymentFrequency]
  const periodRate = annualRate / ppy
  const timing = inputs.interestPaymentTiming ?? 'PERIODIC'
  const graceType = inputs.gracePeriodType ?? 'NONE'
  const graceDuration = inputs.gracePeriodDuration ?? 0
  const activePeriods = Math.max(1, totalPeriods - graceDuration)
  const disb = new Date(inputs.disbursementDate)

  // Capitalized: single payment at maturity
  if (timing === 'CAPITALIZED') {
    let maturityAmount: number
    let totalInterest: number
    if (inputs.interestMethod === 'COMPOUND') {
      maturityAmount = inputs.principal * Math.pow(1 + periodRate, totalPeriods)
      totalInterest = maturityAmount - inputs.principal
    } else {
      const tenorYears = totalPeriods / ppy
      totalInterest = inputs.principal * annualRate * tenorYears
      maturityAmount = inputs.principal + totalInterest
    }
    const ear = inputs.interestMethod === 'COMPOUND' ? Math.pow(1 + periodRate, ppy) - 1 : annualRate
    const entry: ScheduleEntry = {
      periodNumber: 1, dueDate: inputs.maturityDate,
      amountDue: round2(maturityAmount), principalDue: round2(inputs.principal),
      interestDue: round2(totalInterest), outstandingBalance: 0,
      isFinalPeriod: true, isGracePeriod: false,
    }
    return {
      loanCost: {
        principal: round2(inputs.principal), totalInterest: round2(totalInterest),
        interestAsPctOfPrincipal: round2((totalInterest / inputs.principal) * 100),
        maturityAmount: round2(maturityAmount), monthlyRepayment: round2(maturityAmount),
        periodicRepayment: round2(maturityAmount), effectiveAnnualRate: round4(ear),
        tenorMonths: round2(tenorMonths), tenorDays, paymentFrequency: inputs.paymentFrequency,
      },
      schedule: [entry],
    }
  }

  // Periodic / Upfront: build schedule
  const schedule: ScheduleEntry[] = []
  let balance = inputs.principal
  let totalInterest = 0

  for (let i = 1; i <= totalPeriods; i++) {
    const dueDate = advanceDate(disb, i, inputs.paymentFrequency)
    const isGrace = i <= graceDuration
    const isLast = i === totalPeriods

    let interestDue: number
    if (timing === 'UPFRONT') {
      interestDue = i === 1 ? inputs.principal * periodRate * totalPeriods : 0
    } else {
      interestDue = (isGrace && graceType === 'FULL') ? 0 : balance * periodRate
    }

    let principalDue: number
    if (isGrace) {
      principalDue = 0
    } else if (isLast) {
      principalDue = balance
    } else {
      principalDue = calcPrincipalForPeriod(inputs.principalPaymentType, inputs.principal, balance, periodRate, activePeriods, i - graceDuration)
    }

    const totalDue = principalDue + interestDue
    balance = Math.max(0, balance - principalDue)
    totalInterest += interestDue

    schedule.push({
      periodNumber: i, dueDate: dueDate.toISOString().split('T')[0],
      amountDue: round2(totalDue), principalDue: round2(principalDue),
      interestDue: round2(interestDue), outstandingBalance: round2(balance),
      isFinalPeriod: isLast, isGracePeriod: isGrace,
    })
  }

  const maturityAmount = inputs.principal + totalInterest
  const ear = inputs.interestMethod === 'COMPOUND' ? Math.pow(1 + periodRate, ppy) - 1 : annualRate
  const firstActive = schedule.find((e) => !e.isGracePeriod)
  const periodicRepayment = firstActive?.amountDue ?? 0

  return {
    loanCost: {
      principal: round2(inputs.principal), totalInterest: round2(totalInterest),
      interestAsPctOfPrincipal: round2((totalInterest / inputs.principal) * 100),
      maturityAmount: round2(maturityAmount), monthlyRepayment: round2(periodicRepayment),
      periodicRepayment: round2(periodicRepayment), effectiveAnnualRate: round4(ear),
      tenorMonths: round2(tenorMonths), tenorDays, paymentFrequency: inputs.paymentFrequency,
    },
    schedule,
  }
}

function calcPrincipalForPeriod(
  type: PrincipalPaymentType, originalPrincipal: number, balance: number,
  periodRate: number, activePeriods: number, _activePeriodNum: number,
): number {
  switch (type) {
    case 'AMORTIZED': {
      if (periodRate === 0) return originalPrincipal / activePeriods
      const r = periodRate
      const n = activePeriods
      const pmt = originalPrincipal * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1)
      return Math.max(0, pmt - balance * r)
    }
    case 'EQUAL_PRINCIPAL':
      return originalPrincipal / activePeriods
    case 'BULLET':
    case 'INTEREST_ONLY':
      return 0
  }
}

// ── Legacy calculator (backward compat — maps old enum to new engine) ──

export function calculateLoanPreview(inputs: LoanPreviewInputs): LoanPreviewResult {
  const tenorDays = calcTenorDays(inputs.disbursementDate, inputs.maturityDate)
  const tenorMonths = calcTenorMonths(tenorDays)

  // Map legacy model to product engine params
  const mapped: ProductPreviewInputs = {
    principal: inputs.principal,
    rate: inputs.rate,
    rateFrequency: inputs.rateFrequency,
    disbursementDate: inputs.disbursementDate,
    maturityDate: inputs.maturityDate,
    tenorMonths,
    ...mapLegacyModel(inputs.interestModel),
  }

  return calculateProductPreview(mapped)
}

function mapLegacyModel(model: InterestModel): Pick<ProductPreviewInputs, 'interestMethod' | 'compoundingFrequency' | 'paymentFrequency' | 'principalPaymentType' | 'interestPaymentTiming'> {
  switch (model) {
    case 'COMPOUNDED_BULLET':
      return { interestMethod: 'COMPOUND', compoundingFrequency: 'MONTHLY', paymentFrequency: 'BULLET', principalPaymentType: 'BULLET', interestPaymentTiming: 'CAPITALIZED' }
    case 'NON_COMPOUND_MONTHLY':
      return { interestMethod: 'SIMPLE', paymentFrequency: 'MONTHLY', principalPaymentType: 'INTEREST_ONLY', interestPaymentTiming: 'PERIODIC' }
    case 'NON_COMPOUND_BULLET':
      return { interestMethod: 'SIMPLE', paymentFrequency: 'BULLET', principalPaymentType: 'BULLET', interestPaymentTiming: 'CAPITALIZED' }
  }
}

// ── Portfolio impact ──

export interface ExistingLoan {
  principal: number
  effectiveRate: number
}

export function calculatePortfolioImpact(
  existingLoans: ExistingLoan[], existingTotalInterest: number,
  newLoanCost: LoanCostResult, actualLoanCount?: number,
): PortfolioImpact {
  const existingPrincipal = existingLoans.reduce((s, l) => s + l.principal, 0)
  const existingWeightedSum = existingLoans.reduce((s, l) => s + l.principal * l.effectiveRate, 0)
  const existingBlendedRate = existingPrincipal > 0 ? existingWeightedSum / existingPrincipal : 0
  const newTotalPrincipal = existingPrincipal + newLoanCost.principal
  const newWeightedSum = existingWeightedSum + newLoanCost.principal * newLoanCost.effectiveAnnualRate
  const newBlendedRate = newTotalPrincipal > 0 ? newWeightedSum / newTotalPrincipal : 0
  const loanCount = actualLoanCount ?? existingLoans.length

  return {
    existingPrincipal: round2(existingPrincipal), newTotalPrincipal: round2(newTotalPrincipal),
    existingBlendedRate: round4(existingBlendedRate), newBlendedRate: round4(newBlendedRate),
    existingTotalInterest: round2(existingTotalInterest),
    newTotalInterest: round2(existingTotalInterest + newLoanCost.totalInterest),
    loanCountBefore: loanCount, loanCountAfter: loanCount + 1,
  }
}

// ── Verdict logic (benchmark-based) ──

export type VerdictLevel = 'green' | 'amber' | 'red'

/**
 * Determines if a loan is cheap, fair, or expensive relative to a benchmark rate.
 * - Green: EIR ≤ 80% of benchmark (cheap)
 * - Amber: EIR ≤ 120% of benchmark (fair)
 * - Red: EIR > 120% of benchmark (expensive)
 * If no benchmark, defaults to 10% PA.
 */
export function getVerdict(effectiveRate: number, _tenorMonths: number, benchmarkRate?: number): VerdictLevel {
  const bench = benchmarkRate ?? 10
  const ratePct = effectiveRate * 100
  if (ratePct <= bench * 0.8) return 'green'
  if (ratePct <= bench * 1.2) return 'amber'
  return 'red'
}
