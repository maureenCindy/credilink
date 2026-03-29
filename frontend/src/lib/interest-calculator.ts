export type InterestModel = 'COMPOUNDED_BULLET' | 'NON_COMPOUND_MONTHLY' | 'NON_COMPOUND_BULLET'
export type RateFrequency = 'PA' | 'PM'

export interface LoanPreviewInputs {
  interestModel: InterestModel
  principal: number
  rate: number
  rateFrequency: RateFrequency
  disbursementDate: string
  maturityDate: string
  repaymentPeriods: number
}

export interface LoanCostResult {
  principal: number
  totalInterest: number
  interestAsPctOfPrincipal: number
  maturityAmount: number
  monthlyRepayment: number
  effectiveAnnualRate: number
  tenorMonths: number
  tenorDays: number
}

export interface ScheduleEntry {
  periodNumber: number
  dueDate: string
  amountDue: number
  outstandingBalance: number
  isFinalPeriod: boolean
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

// ── Rate conversion ──

export function convertRateToAnnual(rate: number, frequency: RateFrequency): number {
  return frequency === 'PM' ? rate * 12 : rate
}

export function convertRatePmToPa(pm: number): number {
  return pm * 12
}

export function convertRatePaToPm(pa: number): number {
  return pa / 12
}

// ── Tenor ──

function calcTenorDays(disbursement: string, maturity: string): number {
  const d = new Date(disbursement)
  const m = new Date(maturity)
  return Math.round((m.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
}

function calcTenorMonths(tenorDays: number): number {
  return tenorDays / 30.4375
}

// ── Round to 2dp HALF_UP ──

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000
}

// ── Core calculation ──

export function calculateLoanPreview(inputs: LoanPreviewInputs): LoanPreviewResult {
  const annualRate = convertRateToAnnual(inputs.rate, inputs.rateFrequency)
  const tenorDays = calcTenorDays(inputs.disbursementDate, inputs.maturityDate)
  const tenorMonths = calcTenorMonths(tenorDays)
  const monthlyRate = annualRate / 12
  const { principal, repaymentPeriods, interestModel } = inputs

  let totalInterest: number
  let maturityAmount: number
  let monthlyRepayment: number
  let effectiveAnnualRate: number

  if (interestModel === 'COMPOUNDED_BULLET') {
    effectiveAnnualRate = Math.pow(1 + monthlyRate, 12) - 1
    maturityAmount = principal * Math.pow(1 + monthlyRate, tenorMonths)
    totalInterest = maturityAmount - principal
    monthlyRepayment = maturityAmount / repaymentPeriods
  } else if (interestModel === 'NON_COMPOUND_MONTHLY') {
    effectiveAnnualRate = annualRate
    const monthlyInterest = principal * monthlyRate
    totalInterest = monthlyInterest * tenorMonths
    maturityAmount = principal + totalInterest
    monthlyRepayment = maturityAmount / repaymentPeriods
  } else {
    // NON_COMPOUND_BULLET
    effectiveAnnualRate = annualRate
    totalInterest = principal * annualRate * (tenorMonths / 12)
    maturityAmount = principal + totalInterest
    monthlyRepayment = maturityAmount / repaymentPeriods
  }

  const interestAsPctOfPrincipal = (totalInterest / principal) * 100

  const loanCost: LoanCostResult = {
    principal: round2(principal),
    totalInterest: round2(totalInterest),
    interestAsPctOfPrincipal: round2(interestAsPctOfPrincipal),
    maturityAmount: round2(maturityAmount),
    monthlyRepayment: round2(monthlyRepayment),
    effectiveAnnualRate: round4(effectiveAnnualRate),
    tenorMonths: round2(tenorMonths),
    tenorDays,
  }

  const schedule = buildSchedule(inputs, round2(maturityAmount), round2(monthlyRepayment), tenorMonths)

  return { loanCost, schedule }
}

// ── Schedule generation ──

function buildSchedule(
  inputs: LoanPreviewInputs,
  maturityAmount: number,
  monthlyRepayment: number,
  tenorMonths: number,
): ScheduleEntry[] {
  const schedule: ScheduleEntry[] = []
  let balance = maturityAmount
  const disb = new Date(inputs.disbursementDate)

  for (let i = 1; i <= inputs.repaymentPeriods; i++) {
    const fractionComplete = i / inputs.repaymentPeriods
    const monthsOffset = tenorMonths * fractionComplete
    const dueDate = new Date(disb)
    dueDate.setMonth(dueDate.getMonth() + Math.round(monthsOffset))

    balance -= monthlyRepayment
    const isFinal = i === inputs.repaymentPeriods

    schedule.push({
      periodNumber: i,
      dueDate: dueDate.toISOString().split('T')[0],
      amountDue: round2(monthlyRepayment),
      outstandingBalance: round2(Math.max(balance, 0)),
      isFinalPeriod: isFinal,
    })
  }

  return schedule
}

// ── Portfolio impact ──

export interface ExistingLoan {
  principal: number
  effectiveRate: number
}

export function calculatePortfolioImpact(
  existingLoans: ExistingLoan[],
  existingTotalInterest: number,
  newLoanCost: LoanCostResult,
  actualLoanCount?: number,
): PortfolioImpact {
  const existingPrincipal = existingLoans.reduce((s, l) => s + l.principal, 0)
  const existingWeightedSum = existingLoans.reduce((s, l) => s + l.principal * l.effectiveRate, 0)
  const existingBlendedRate = existingPrincipal > 0 ? existingWeightedSum / existingPrincipal : 0

  const newTotalPrincipal = existingPrincipal + newLoanCost.principal
  const newWeightedSum = existingWeightedSum + newLoanCost.principal * newLoanCost.effectiveAnnualRate
  const newBlendedRate = newTotalPrincipal > 0 ? newWeightedSum / newTotalPrincipal : 0

  const loanCount = actualLoanCount ?? existingLoans.length

  return {
    existingPrincipal: round2(existingPrincipal),
    newTotalPrincipal: round2(newTotalPrincipal),
    existingBlendedRate: round4(existingBlendedRate),
    newBlendedRate: round4(newBlendedRate),
    existingTotalInterest: round2(existingTotalInterest),
    newTotalInterest: round2(existingTotalInterest + newLoanCost.totalInterest),
    loanCountBefore: loanCount,
    loanCountAfter: loanCount + 1,
  }
}

// ── Verdict logic ──

export type VerdictLevel = 'green' | 'amber' | 'red'

export interface VerdictThresholds {
  greenMaxRate: number  // e.g. 6 (percent, not decimal)
  greenMaxTenor: number // months
  amberMaxRate: number
  amberMaxTenor: number
}

export const DEFAULT_VERDICT_THRESHOLDS: VerdictThresholds = {
  greenMaxRate: 6,
  greenMaxTenor: 12,
  amberMaxRate: 10,
  amberMaxTenor: 24,
}

export function getVerdict(effectiveRate: number, tenorMonths: number, thresholds?: VerdictThresholds): VerdictLevel {
  const t = thresholds ?? DEFAULT_VERDICT_THRESHOLDS
  // effectiveRate is a decimal (e.g. 0.06 = 6%), thresholds are in percent
  const ratePct = effectiveRate * 100
  if (ratePct <= t.greenMaxRate && tenorMonths <= t.greenMaxTenor) return 'green'
  if (ratePct <= t.amberMaxRate && tenorMonths <= t.amberMaxTenor) return 'amber'
  return 'red'
}
