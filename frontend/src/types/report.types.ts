export interface ReportTypeInfo {
  type: string
  label: string
  description: string
}

export interface ReportTypesResponse {
  reportTypes: ReportTypeInfo[]
  allowedFormats: string[]
}

export interface GenerateReportRequest {
  type: string
  format: string
  dateFrom?: string
  dateTo?: string
  currency?: string
  fields?: string[]
}

export interface ReportJob {
  id: string
  reportType: string
  format: string
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  dateFrom: string | null
  dateTo: string | null
  fileName: string | null
  fileSize: number | null
  rowCount: number | null
  errorMessage: string | null
  queuedAt: string
  startedAt: string | null
  completedAt: string | null
}

// ── Lender Statement ──

export interface InvestorStatementResponse {
  lenderName: string
  lenderCode: string
  periodFrom: string
  periodTo: string
  summary: InvestorStatementSummary
  loans: InvestorStatementLoan[]
}

export interface InvestorStatementSummary {
  totalFunded: number
  totalRepaid: number
  totalOutstanding: number
  activeLoans: number
  onTimeRate: number
}

export interface InvestorStatementLoan {
  loanCode: string
  loanId: string
  status: string
  currency: string
  principal: number
  interestRate: number
  disbursementDate?: string
  maturityDate?: string
  totalRepaid: number
  outstanding: number
  nextDueDate?: string
  nextDueAmount?: number
}

// ── Repayment Schedule Report ──

export interface RepaymentScheduleReportResponse {
  totalDue: number
  totalPaid: number
  totalOutstanding: number
  entries: RepaymentScheduleReportRow[]
}

export interface RepaymentScheduleReportRow {
  loanCode: string
  lenderName: string
  periodNumber: number
  dueDate: string
  currency: string
  expectedAmount: number
  actualPaid: number
  outstanding: number
  status: string
}

// ── Loan Book Report ──

export interface LoanBookReportResponse {
  totalLoans: number
  totalBorrowed: number
  totalRepaid: number
  totalOutstanding: number
  activeLoans: number
  overduePayments: number
  statusBreakdown: LoanBookStatusGroup[]
  loans: LoanBookRow[]
}

export interface LoanBookStatusGroup {
  status: string
  count: number
  principal: number
}

export interface LoanBookRow {
  loanCode: string
  lenderCode: string
  status: string
  riskState?: string
  closureReason?: string
  currency: string
  principal: number
  interestRate: number
  monthlyRepayment?: number
  totalRepaid: number
  outstanding: number
  disbursementDate?: string
  maturityDate?: string
  totalPeriods: number
  completedPeriods: number
  remainingPeriods: number
  nextDueDate?: string
  nextDueAmount?: number
}

// ── Payment History Report ──

export interface PaymentHistoryReportResponse {
  totalAmount: number
  paymentCount: number
  methodBreakdown: PaymentMethodBreakdown[]
  payments: PaymentHistoryRow[]
}

export interface PaymentMethodBreakdown {
  method: string
  count: number
  amount: number
}

export interface PaymentHistoryRow {
  paymentDate: string
  loanCode: string
  lenderName: string
  amount: number
  currency: string
  method: string
  reference?: string
  status: string
  recordedBy?: string
  recordedAt: string
}
