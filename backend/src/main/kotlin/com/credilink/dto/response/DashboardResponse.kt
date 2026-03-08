package com.credilink.dto.response

import java.math.BigDecimal

data class AdminDashboardResponse(
    val totalInvestors: Long,
    val totalActiveLoans: Long,
    val totalPortfolioValue: BigDecimal,
    val totalRepaymentsDue: Long,
    val overdueLoans: Long,
    val collectionRate: Double,
    val recentLoans: List<LoanResponse>
)

data class LoanOfficerDashboardResponse(
    val myActiveLoans: Long,
    val myTotalLoans: Long,
    val myOverdueLoans: Long,
    val myCollectionRate: Double,
    val recentLoans: List<LoanResponse>
)
