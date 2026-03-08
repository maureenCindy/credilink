package com.credilink.service

import com.credilink.dto.response.AdminDashboardResponse
import com.credilink.dto.response.LoanOfficerDashboardResponse
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Service
class DashboardService(
    private val investorRepository: InvestorRepository,
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository
) {

    @Transactional(readOnly = true)
    fun getAdminDashboard(tenantId: UUID): AdminDashboardResponse {
        val totalInvestors = investorRepository.countByTenantId(tenantId)
        val totalActiveLoans = loanRepository.countByTenantIdAndStatusNot(tenantId, LoanStatus.CLOSED)
        val totalPortfolioValue = loanRepository.sumPrincipalAmountByTenantIdAndStatusNot(tenantId, LoanStatus.CLOSED)
            ?: BigDecimal.ZERO
        val totalRepaymentsDue = repaymentScheduleRepository.countByTenantIdAndStatus(tenantId, RepaymentStatus.PENDING)
        val overdueLoans = repaymentScheduleRepository.countByTenantIdAndStatusAndDueDateBefore(
            tenantId, RepaymentStatus.PENDING, LocalDate.now()
        )
        val collectionRate = calculateCollectionRate(tenantId)
        val recentLoansPage = loanRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, PageRequest.of(0, 5))
        val recentLoans = recentLoansPage.content.map { it.toResponse() }

        return AdminDashboardResponse(
            totalInvestors = totalInvestors,
            totalActiveLoans = totalActiveLoans,
            totalPortfolioValue = totalPortfolioValue,
            totalRepaymentsDue = totalRepaymentsDue,
            overdueLoans = overdueLoans,
            collectionRate = collectionRate,
            recentLoans = recentLoans
        )
    }

    @Transactional(readOnly = true)
    fun getLoanOfficerDashboard(tenantId: UUID, userId: UUID): LoanOfficerDashboardResponse {
        val myTotalLoans = loanRepository.countByTenantIdAndCreatedBy(tenantId, userId)
        val myActiveLoans = loanRepository.countByTenantIdAndCreatedByAndStatusNot(tenantId, userId, LoanStatus.CLOSED)
        val myOverdueLoans = 0L // Simplified: would need a join query for user-specific overdue count
        val myCollectionRate = calculateCollectionRate(tenantId)
        val recentLoansPage = loanRepository.findByTenantIdAndCreatedByOrderByCreatedAtDesc(
            tenantId, userId, PageRequest.of(0, 5)
        )
        val recentLoans = recentLoansPage.content.map { it.toResponse() }

        return LoanOfficerDashboardResponse(
            myActiveLoans = myActiveLoans,
            myTotalLoans = myTotalLoans,
            myOverdueLoans = myOverdueLoans,
            myCollectionRate = myCollectionRate,
            recentLoans = recentLoans
        )
    }

    private fun calculateCollectionRate(tenantId: UUID): Double {
        val totalRepayments = repaymentScheduleRepository.countByTenantId(tenantId)
        if (totalRepayments == 0L) return 0.0
        val paidRepayments = repaymentScheduleRepository.countByTenantIdAndStatus(tenantId, RepaymentStatus.PAID)
        return (paidRepayments.toDouble() / totalRepayments.toDouble()) * 100.0
    }
}
