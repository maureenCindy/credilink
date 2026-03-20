package com.credilink.dto.response

import java.math.BigDecimal

data class AdminDashboardResponse(
    val kpis: DashboardKpis,
    val cashFlowForecast: List<ForecastBand>,
    val maturingSoon: List<MaturityBand>,
    val statusBreakdown: List<StatusSegment>,
    val interestModelMix: List<ModelSegment>,
    val overdueSeverity: List<OverdueLoan>,
    val investorConcentration: List<InvestorExposure>,
    val collectionRate: CollectionRateMetric,
    val totalInterestCost: InterestCostMetric,
    val renewalCandidates: List<RenewalCandidate>,
    val healthScore: HealthScoreMetric,
    val portfolioTiming: PortfolioTimingMetric
)

data class DashboardKpis(
    val overdueAmount: BigDecimal,
    val overdueCount: Long,
    val dueThisMonth: BigDecimal,
    val dueThisMonthCount: Long,
    val totalPrincipal: BigDecimal,
    val activeLoanCount: Long,
    val investorCount: Long,
    val blendedEffectiveRate: Double
)

data class ForecastBand(
    val label: String,
    val amount: BigDecimal,
    val count: Int,
    val bulletMaturities: List<BulletMaturity>
)

data class BulletMaturity(
    val loanCode: String,
    val maturityAmount: BigDecimal
)

data class MaturityBand(
    val label: String,
    val loans: List<MaturityLoan>
)

data class MaturityLoan(
    val loanCode: String,
    val investorName: String,
    val maturityAmount: BigDecimal,
    val daysRemaining: Int,
    val isBullet: Boolean
)

data class StatusSegment(
    val status: String,
    val loanCount: Int,
    val principalTotal: BigDecimal,
    val percentage: Int
)

data class ModelSegment(
    val model: String,
    val loanCount: Int,
    val principalTotal: BigDecimal,
    val percentage: Int
)

data class OverdueLoan(
    val loanCode: String,
    val interestModel: String,
    val maturityAmount: BigDecimal,
    val daysOverdue: Int,
    val severity: String
)

data class InvestorExposure(
    val investorName: String,
    val principalTotal: BigDecimal,
    val percentage: Int
)

data class CollectionRateMetric(
    val rate: Double?,
    val activated: Boolean
)

data class InterestCostMetric(
    val totalInterest: BigDecimal,
    val interestAccrued: BigDecimal?,
    val interestRemaining: BigDecimal?,
    val activated: Boolean
)

data class RenewalCandidate(
    val loanCode: String,
    val investorName: String,
    val principalAmount: BigDecimal,
    val daysToMaturity: Int,
    val collectionRate: Double?
)

data class HealthScoreMetric(
    val score: Int,
    val label: String,
    val concerns: List<String>,
    val components: HealthScoreComponents
)

data class HealthScoreComponents(
    val collectionRateScore: Double,
    val overdueRepaymentScore: Double,
    val diversificationScore: Double,
    val taskCompletionScore: Double
)

data class PortfolioTimingMetric(
    val weightedAvgDaysRun: Int,
    val weightedAvgDaysToMaturity: Int,
    val oldestDisbursement: String?,
    val nearestMaturity: String?,
    val activeLoanCount: Int
)

data class LoanOfficerDashboardResponse(
    val myActiveLoans: Long,
    val myTotalLoans: Long,
    val myOverdueLoans: Long,
    val myCollectionRate: Double,
    val recentLoans: List<LoanResponse>
)

// ── Staff Dashboard (permission-aware sections) ──

data class StaffDashboardResponse(
    val tasks: StaffTaskSection?,
    val loans: StaffLoanSection?,
    val repayments: StaffRepaymentSection?,
    val investors: StaffInvestorSection?
)

data class StaffTaskSection(
    val myOpen: Long,
    val myInProgress: Long,
    val myOverdue: Long,
    val dueSoon: Long,
    val completedThisWeek: Long = 0,
    val claimableCount: Long = 0,
    val upcomingTasks: List<StaffTaskItem>
)

data class StaffTaskItem(
    val id: String,
    val title: String,
    val status: String,
    val priority: String,
    val dueDate: String?,
    val category: String?
)

data class StaffLoanSection(
    val myActiveLoans: Long,
    val myTotalLoans: Long,
    val recentLoans: List<LoanResponse>
)

data class StaffRepaymentSection(
    val overdueCount: Long,
    val overdueAmount: BigDecimal,
    val dueThisWeek: Long,
    val dueThisWeekAmount: BigDecimal
)

data class StaffInvestorSection(
    val totalInvestors: Long
)
