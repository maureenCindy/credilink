export type LoanStatus = 'DRAFT' | 'ACTIVE' | 'MATURED' | 'DEFAULTED' | 'CLOSED' | 'RESTRUCTURED'
export type InterestModel = 'COMPOUNDED_BULLET' | 'NON_COMPOUND_MONTHLY' | 'NON_COMPOUND_BULLET'
export type RepaymentStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'OVERDUE' | 'WAIVED'

export interface Loan {
  id: string
  loanCode: string
  investorId: string
  investorName: string
  interestModel: InterestModel
  currency: string
  proceeds: number
  principalAmount: number
  interestRate: number
  effectiveRate?: number
  disbursementDate: string
  maturityDate: string
  repaymentPeriods: number
  tenorMonths?: number
  tenorDays?: number
  totalInterest?: number
  maturityAmount?: number
  monthlyRepayment?: number
  status: LoanStatus
  assetClass?: string
  assignedOfficerId?: string
  assignedOfficerName?: string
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
  status: RepaymentStatus
}
