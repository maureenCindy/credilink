package com.credilink.dto.response

/**
 * Projected loan cost for DRAFT loans, computed on-read by LoanCalculationEngine.
 * Not persisted — pure derivation from loan terms + snapshots.
 */
data class ProjectedCost(
    val totalInterest: String,
    val maturityAmount: String,
    val periodicRepayment: String?,
    val effectiveRate: String?,
    val schedule: List<ProjectedScheduleEntry>,
)

data class ProjectedScheduleEntry(
    val periodNumber: Int,
    val dueDate: String,
    val principalDue: String,
    val interestDue: String,
    val totalDue: String,
    val outstandingBalance: String,
    val isGracePeriod: Boolean,
)
