export type LoanStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED'
export type RiskState = 'HEALTHY' | 'AT_RISK' | 'DELINQUENT'
export type ClosureReason = 'MATURED' | 'WRITTEN_OFF' | 'DEFAULTED' | 'EARLY_SETTLEMENT'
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
  interestModel: InterestModel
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
  documentState?: DocumentState
  notes?: string
  assetClass?: string
  assignedOfficerId?: string
  assignedOfficerName?: string
  loanProductId?: string
  loanProductName?: string
  paymentFrequency?: string
  rateFrequency?: string
  createdAt: string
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
