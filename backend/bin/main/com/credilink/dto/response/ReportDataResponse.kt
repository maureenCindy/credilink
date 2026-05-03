package com.credilink.dto.response

import java.math.BigDecimal

// ── Lender Statement ──

data class LenderStatementResponse(
    val lenderName: String,
    val lenderCode: String,
    val periodFrom: String,
    val periodTo: String,
    val summary: LenderStatementSummary,
    val loans: List<LenderStatementLoan>
)

data class LenderStatementSummary(
    val totalFunded: BigDecimal,
    val totalRepaid: BigDecimal,
    val totalOutstanding: BigDecimal,
    val activeLoans: Int,
    val onTimeRate: Double
)

data class LenderStatementLoan(
    val loanCode: String,
    val loanId: String,
    val status: String,
    val currency: String,
    val principal: BigDecimal,
    val interestRate: BigDecimal,
    val disbursementDate: String?,
    val maturityDate: String?,
    val totalRepaid: BigDecimal,
    val outstanding: BigDecimal,
    val nextDueDate: String?,
    val nextDueAmount: BigDecimal?
)

// ── Portfolio Summary ──

data class PortfolioSummaryResponse(
    val totalExposure: BigDecimal,
    val totalLenders: Int,
    val activeLoans: Int,
    val overallOnTimeRate: Double,
    val lenders: List<PortfolioLenderRow>
)

data class PortfolioLenderRow(
    val lenderName: String,
    val lenderCode: String,
    val activeLoans: Int,
    val totalExposure: BigDecimal,
    val exposurePercent: Double,
    val totalRepaid: BigDecimal,
    val outstanding: BigDecimal,
    val onTimeRate: Double
)

// ── Repayment Schedule Report ──

data class RepaymentScheduleReportResponse(
    val totalDue: BigDecimal,
    val totalPaid: BigDecimal,
    val totalOutstanding: BigDecimal,
    val entries: List<RepaymentScheduleReportRow>
)

data class RepaymentScheduleReportRow(
    val loanCode: String,
    val lenderName: String,
    val periodNumber: Int,
    val dueDate: String,
    val currency: String,
    val expectedAmount: BigDecimal,
    val actualPaid: BigDecimal,
    val outstanding: BigDecimal,
    val status: String
)

// ── Collections Report ──

data class CollectionsReportResponse(
    val periodFrom: String,
    val periodTo: String,
    val totalExpected: BigDecimal,
    val totalCollected: BigDecimal,
    val shortfall: BigDecimal,
    val collectionRate: Double,
    val entries: List<CollectionsReportRow>
)

data class CollectionsReportRow(
    val loanCode: String,
    val lenderName: String,
    val currency: String,
    val periodNumber: Int,
    val dueDate: String,
    val expected: BigDecimal,
    val collected: BigDecimal,
    val shortfall: BigDecimal,
    val status: String
)

// ── Overdue/Aging Report ──

data class OverdueAgingReportResponse(
    val totalOverdue: BigDecimal,
    val overdueCount: Int,
    val buckets: List<AgingBucket>,
    val entries: List<OverdueAgingRow>
)

data class AgingBucket(
    val label: String,
    val count: Int,
    val amount: BigDecimal
)

data class OverdueAgingRow(
    val loanCode: String,
    val lenderName: String,
    val currency: String,
    val dueDate: String,
    val expectedAmount: BigDecimal,
    val outstanding: BigDecimal,
    val daysOverdue: Int,
    val bucket: String
)

// ── Loan Book Report ──

data class LoanBookReportResponse(
    val totalLoans: Int,
    val totalBorrowed: BigDecimal,
    val totalRepaid: BigDecimal,
    val totalOutstanding: BigDecimal,
    val activeLoans: Int,
    val overduePayments: Int,
    val statusBreakdown: List<LoanBookStatusGroup>,
    val loans: List<LoanBookRow>
)

data class LoanBookStatusGroup(
    val status: String,
    val count: Int,
    val principal: BigDecimal
)

data class LoanBookRow(
    val loanCode: String,
    val lenderCode: String,
    val status: String,
    val currency: String,
    val principal: BigDecimal,
    val interestRate: BigDecimal,
    val monthlyRepayment: BigDecimal?,
    val totalRepaid: BigDecimal,
    val outstanding: BigDecimal,
    val disbursementDate: String?,
    val maturityDate: String?,
    val totalPeriods: Int,
    val completedPeriods: Int,
    val remainingPeriods: Int,
    val nextDueDate: String?,
    val nextDueAmount: BigDecimal?
)

// ── Payment History Report ──

data class PaymentHistoryReportResponse(
    val totalAmount: BigDecimal,
    val paymentCount: Int,
    val methodBreakdown: List<PaymentMethodBreakdown>,
    val payments: List<PaymentHistoryRow>
)

data class PaymentMethodBreakdown(
    val method: String,
    val count: Int,
    val amount: BigDecimal
)

data class PaymentHistoryRow(
    val paymentDate: String,
    val loanCode: String,
    val lenderName: String,
    val amount: BigDecimal,
    val currency: String,
    val method: String,
    val reference: String?,
    val status: String,
    val recordedBy: String?,
    val recordedAt: String
)

// ── Task Performance Report ──

data class TaskPerformanceReportResponse(
    val totalTasks: Int,
    val completedCount: Int,
    val overdueCount: Int,
    val completionRate: Double,
    val avgResolutionDays: Double?,
    val statusBreakdown: List<TaskStatusBreakdown>,
    val categoryBreakdown: List<TaskCategoryBreakdown>,
    val tasks: List<TaskPerformanceRow>
)

data class TaskStatusBreakdown(
    val status: String,
    val count: Int
)

data class TaskCategoryBreakdown(
    val category: String,
    val count: Int,
    val completedCount: Int
)

data class TaskPerformanceRow(
    val title: String,
    val category: String?,
    val assignedTo: String?,
    val status: String,
    val priority: String,
    val dueDate: String?,
    val completedAt: String?,
    val daysToComplete: Int?,
    val isOverdue: Boolean
)

// ── Disbursement Report ──

data class DisbursementReportResponse(
    val totalDisbursed: BigDecimal,
    val disbursementCount: Int,
    val disbursements: List<DisbursementRow>
)

data class DisbursementRow(
    val loanCode: String,
    val lenderName: String,
    val currency: String,
    val principal: BigDecimal,
    val interestRate: BigDecimal,
    val interestModel: String,
    val disbursementDate: String,
    val maturityDate: String?,
    val repaymentPeriods: Int,
    val status: String
)

// ── Audit Trail Report ──

data class AuditTrailReportResponse(
    val totalEntries: Int,
    val entries: List<AuditTrailRow>
)

data class AuditTrailRow(
    val timestamp: String,
    val userEmail: String?,
    val action: String,
    val entityType: String,
    val entityId: String?,
    val description: String?
)
