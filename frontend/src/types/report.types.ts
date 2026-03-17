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
}

// ── Investor Statement ──

export interface InvestorStatementResponse {
  investorName: string
  investorCode: string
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

// ── Portfolio Summary ──

export interface PortfolioSummaryResponse {
  totalExposure: number
  totalInvestors: number
  activeLoans: number
  overallOnTimeRate: number
  investors: PortfolioInvestorRow[]
}

export interface PortfolioInvestorRow {
  investorName: string
  investorCode: string
  activeLoans: number
  totalExposure: number
  exposurePercent: number
  totalRepaid: number
  outstanding: number
  onTimeRate: number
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
  investorName: string
  periodNumber: number
  dueDate: string
  currency: string
  expectedAmount: number
  actualPaid: number
  outstanding: number
  status: string
}

// ── Collections Report ──

export interface CollectionsReportResponse {
  periodFrom: string
  periodTo: string
  totalExpected: number
  totalCollected: number
  shortfall: number
  collectionRate: number
  entries: CollectionsReportRow[]
}

export interface CollectionsReportRow {
  loanCode: string
  investorName: string
  currency: string
  periodNumber: number
  dueDate: string
  expected: number
  collected: number
  shortfall: number
  status: string
}

// ── Overdue/Aging Report ──

export interface OverdueAgingReportResponse {
  totalOverdue: number
  overdueCount: number
  buckets: AgingBucket[]
  entries: OverdueAgingRow[]
}

export interface AgingBucket {
  label: string
  count: number
  amount: number
}

export interface OverdueAgingRow {
  loanCode: string
  investorName: string
  currency: string
  dueDate: string
  expectedAmount: number
  outstanding: number
  daysOverdue: number
  bucket: string
}

// ── Loan Book Report ──

export interface LoanBookReportResponse {
  totalLoans: number
  totalPrincipal: number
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
  investorName: string
  status: string
  currency: string
  principal: number
  interestRate: number
  interestModel: string
  disbursementDate?: string
  maturityDate?: string
  totalRepaid: number
  outstanding: number
  repaymentPeriods: number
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
  investorName: string
  amount: number
  currency: string
  method: string
  reference?: string
  status: string
  recordedBy?: string
  recordedAt: string
}

// ── Task Performance Report ──

export interface TaskPerformanceReportResponse {
  totalTasks: number
  completedCount: number
  overdueCount: number
  completionRate: number
  avgResolutionDays?: number
  statusBreakdown: TaskStatusBreakdown[]
  categoryBreakdown: TaskCategoryBreakdown[]
  tasks: TaskPerformanceRow[]
}

export interface TaskStatusBreakdown {
  status: string
  count: number
}

export interface TaskCategoryBreakdown {
  category: string
  count: number
  completedCount: number
}

export interface TaskPerformanceRow {
  title: string
  category?: string
  assignedTo?: string
  status: string
  priority: string
  dueDate?: string
  completedAt?: string
  daysToComplete?: number
  isOverdue: boolean
}

// ── Disbursement Report ──

export interface DisbursementReportResponse {
  totalDisbursed: number
  disbursementCount: number
  disbursements: DisbursementRow[]
}

export interface DisbursementRow {
  loanCode: string
  investorName: string
  currency: string
  principal: number
  interestRate: number
  interestModel: string
  disbursementDate: string
  maturityDate?: string
  repaymentPeriods: number
  status: string
}

// ── Audit Trail Report ──

export interface AuditTrailReportResponse {
  totalEntries: number
  entries: AuditTrailRow[]
}

export interface AuditTrailRow {
  timestamp: string
  userEmail?: string
  action: string
  entityType: string
  entityId?: string
  description?: string
}
