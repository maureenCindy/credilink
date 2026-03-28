package com.credilink.service

import com.credilink.entity.LoanMovement
import com.credilink.enums.AuditAction
import com.credilink.enums.RepaymentStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.LoanMovementRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.RepaymentScheduleRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LoanMovementService(
    private val loanRepository: LoanRepository,
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val loanMovementRepository: LoanMovementRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val auditService: AuditService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun moveLoan(
        loanId: UUID,
        fromPortfolioId: UUID,
        toPortfolioId: UUID,
        movedBy: UUID,
        tenantId: UUID,
        reason: String? = null
    ) {
        // Validate loan exists in source portfolio
        val loan = loanRepository.findByIdAndTenantIdAndPortfolioId(loanId, tenantId, fromPortfolioId)
            ?: throw ResourceNotFoundException("Loan not found in source portfolio")

        // Validate target portfolio exists
        val targetPortfolio = portfolioRepository.findByIdAndTenantId(toPortfolioId, tenantId)
            ?: throw ResourceNotFoundException("Target portfolio not found")

        // Validate user has access to target portfolio
        if (!portfolioMemberRepository.existsByPortfolioIdAndUserId(toPortfolioId, movedBy)) {
            throw IllegalStateException("You do not have access to the target portfolio")
        }

        // Validate no overdue repayments
        val overdueCount = repaymentScheduleRepository.countByLoanIdAndStatus(loanId, RepaymentStatus.OVERDUE)
        if (overdueCount > 0) {
            throw IllegalStateException("Cannot move loan with $overdueCount overdue repayment(s)")
        }

        // Execute move
        loan.portfolio = targetPortfolio
        loanRepository.save(loan)

        // Record movement audit trail
        val movement = LoanMovement().apply {
            this.loanId = loanId
            this.fromPortfolioId = fromPortfolioId
            this.toPortfolioId = toPortfolioId
            this.movedBy = movedBy
            this.reason = reason
        }
        loanMovementRepository.save(movement)

        auditService.log(
            tenantId = tenantId,
            userId = movedBy,
            action = AuditAction.UPDATE,
            entityType = "Loan",
            entityId = loanId,
            description = "Moved loan ${loan.loanCode} from portfolio $fromPortfolioId to $toPortfolioId"
        )

        log.info("Moved loan {} from portfolio {} to {}", loanId, fromPortfolioId, toPortfolioId)
    }

    @Transactional
    fun moveBatch(
        loanIds: List<UUID>,
        fromPortfolioId: UUID,
        toPortfolioId: UUID,
        movedBy: UUID,
        tenantId: UUID,
        reason: String? = null
    ): Int {
        var moved = 0
        for (loanId in loanIds) {
            try {
                moveLoan(loanId, fromPortfolioId, toPortfolioId, movedBy, tenantId, reason)
                moved++
            } catch (e: Exception) {
                log.warn("Failed to move loan {}: {}", loanId, e.message)
            }
        }
        return moved
    }

    @Transactional(readOnly = true)
    fun getMovementHistory(loanId: UUID): List<LoanMovement> {
        return loanMovementRepository.findByLoanId(loanId)
    }
}
