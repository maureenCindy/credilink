export type LoanStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED'
export type RiskState = 'HEALTHY' | 'AT_RISK' | 'DELINQUENT'
export type ClosureReason = 'FULLY_REPAID' | 'EARLY_SETTLEMENT' | 'REFINANCED' | 'WRITTEN_OFF' | 'CANCELLED'
export type DocumentState = 'NOT_REQUIRED' | 'PENDING' | 'SIGNED'
export type InterestModel = 'COMPOUNDED_BULLET' | 'NON_COMPOUND_MONTHLY' | 'NON_COMPOUND_BULLET'
export type RepaymentStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'OVERDUE' | 'WAIVED'

export interface Loan {
  id: string
  loanCode: string
  lenderId: string
  lenderCode?: string
  lenderName: string
  lenderInitials?: string
  interestModel?: InterestModel
  currency: string
  proceeds: string
  principalAmount: string
  interestRate: string
  effectiveRate?: string
  disbursementDate: string
  maturityDate: string
  repaymentPeriods: number
  tenorMonths?: string
  tenorDays?: number
  totalInterest?: string
  maturityAmount?: string
  monthlyRepayment?: string
  status: LoanStatus
  riskState?: RiskState
  closureReason?: ClosureReason
  refinancedByLoanId?: string | null
  documentState?: DocumentState
  notes?: string
  assetClass?: string
  assignedOfficerId?: string
  assignedOfficerName?: string
  loanProductId?: string
  loanProductName?: string
  paymentFrequency?: string
  rateFrequency?: string
  interestModelSnapshot?: Record<string, unknown>
  repaymentModelSnapshot?: Record<string, unknown>
  createdBy?: string
  submittedForApprovalAt?: string
  projectedCost?: ProjectedCost
  verdict?: 'green' | 'amber' | 'red'
  benchmarkRate?: string
  createdAt: string
}

export interface ExposureSnapshot {
  lenderPrincipal: string
  lenderLoanCount: number
  portfolioTotalPrincipal: string
  lenderPctOfPortfolio: string
}

export interface LoanExposure {
  lenderId: string
  lenderName: string
  portfolioCurrency: string
  concentrationThresholdPct: number
  isHighConcentration: boolean
  current: ExposureSnapshot
  projected: ExposureSnapshot
}

export interface ProjectedCost {
  totalInterest: string
  maturityAmount: string
  periodicRepayment?: string
  effectiveRate?: string
  schedule: ProjectedScheduleEntry[]
}

export interface ProjectedScheduleEntry {
  periodNumber: number
  dueDate: string
  principalDue: string
  interestDue: string
  totalDue: string
  outstandingBalance: string
  isGracePeriod: boolean
}

/**
 * One entry in a loan's correspondence thread (UI-labelled "Correspondence" but
 * code/API-side it's a comment — the same shape as TaskComment).
 */
export interface LoanComment {
  id: string
  loanId: string
  authorId: string
  authorName: string | null
  content: string
  createdAt: string
  updatedAt: string
  edited: boolean
}

export interface RepaymentScheduleEntry {
  id: string
  loanId: string
  periodNumber: number
  dueDate: string
  expectedAmount: number
  actualAmountPaid?: number
  paymentDate?: string
  variance?: number
  outstandingBalance: number
  principalDue?: number
  interestDue?: number
  status: RepaymentStatus
}
