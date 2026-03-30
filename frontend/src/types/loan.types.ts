export type LoanStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'AWAITING_AGREEMENT' | 'ACTIVE' | 'RESTRUCTURED' | 'DEFAULTED' | 'WRITTEN_OFF' | 'MATURED' | 'CLOSED'
export type DocumentState = 'NOT_REQUIRED' | 'DRAFT_GENERATED' | 'AWAITING_SIGNED_DOC' | 'SIGNED_DOC_UPLOADED'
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
  documentState?: DocumentState
  notes?: string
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
