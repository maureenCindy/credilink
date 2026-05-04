package com.credilink.service

import com.credilink.dto.request.ApprovalDecisionRequest
import com.credilink.dto.response.LoanApprovalResponse
import com.credilink.dto.response.LoanApprovalSummary
import com.credilink.entity.Loan
import com.credilink.entity.LoanApproval
import com.credilink.enums.ApprovalDecision
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationType
import com.credilink.enums.LoanDocumentType
import com.credilink.exception.BadRequestException
import com.credilink.exception.ForbiddenException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.iam.AuthContext
import com.credilink.repository.LoanApprovalRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioDocumentTemplateRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class LoanApprovalService(
    private val loanRepository: LoanRepository,
    private val approvalRepository: LoanApprovalRepository,
    private val userRepository: UserRepository,
    private val auditService: AuditService,
    private val notificationService: NotificationService,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val notificationEventPublisher: NotificationEventPublisher,
    private val portfolioDocumentTemplateRepository: PortfolioDocumentTemplateRepository,
    private val loanDocumentRepository: LoanDocumentRepository,
    private val tenantRepository: TenantRepository,
    private val agreementGenerationService: AgreementGenerationService,
) {

    @Transactional(readOnly = true)
    fun getApprovals(loanId: UUID, tenantId: UUID): LoanApprovalSummary {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        val portfolio = loan.portfolio
            ?: throw BadRequestException("Loan is not in a portfolio")

        val approvals = approvalRepository.findByLoanIdOrderByDecidedAtDesc(loanId)
        val approverIds = approvals.map { it.approverId!! }.distinct()
        val names = if (approverIds.isNotEmpty()) {
            userRepository.findAllById(approverIds).associate {
                it.id!! to "${it.firstName ?: ""} ${it.lastName ?: ""}".trim().ifBlank { it.email ?: "—" }
            }
        } else emptyMap()

        val approvedCount = approvals.count { it.decision == ApprovalDecision.APPROVED }
        val rejected = approvals.firstOrNull { it.decision == ApprovalDecision.REJECTED }
        val required = portfolio.requiredApprovers
        val phase = derivePhase(loan.status, loan.submittedForApprovalAt, approvedCount, required, rejected != null)

        // Backend-computed UI gating — uses the viewer's portfolio role, matching what activate/decide enforces.
        val auth = try { AuthContext.current() } catch (_: IllegalStateException) { null }
        val viewerId = auth?.userId
        val viewerRole = auth?.role
        val isCreator = viewerId != null && loan.createdBy == viewerId
        val roleEligible = viewerRole != null && (
            portfolio.eligibleApproverRoles.isEmpty() || portfolio.eligibleApproverRoles.contains(viewerRole)
        )
        val alreadyApproved = viewerId != null && approvals.any { it.approverId == viewerId && it.decision == ApprovalDecision.APPROVED }
        val canDecide = phase == "AWAITING"
            && roleEligible
            && !(portfolio.enforceMakerChecker && isCreator)
            && !alreadyApproved
        val canSubmit = phase == "DRAFTING" && isCreator
        val canRecall = phase == "AWAITING" && isCreator && approvals.isEmpty()

        return LoanApprovalSummary(
            phase = phase,
            requiredApprovers = required,
            approvedCount = approvedCount,
            eligibleApproverRoles = portfolio.eligibleApproverRoles,
            enforceMakerChecker = portfolio.enforceMakerChecker,
            submittedAt = loan.submittedForApprovalAt?.toString(),
            decisions = approvals.map { it.toResponse(names[it.approverId]) },
            canCurrentUserDecide = canDecide,
            canCurrentUserSubmit = canSubmit,
            canCurrentUserRecall = canRecall,
        )
    }

    @Transactional
    fun submit(loanId: UUID, tenantId: UUID): LoanApprovalSummary {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DRAFT) throw BadRequestException("Only DRAFT loans can be submitted for approval")
        val portfolio = loan.portfolio ?: throw BadRequestException("Loan is not in a portfolio")
        if (portfolio.requiredApprovers <= 0) throw BadRequestException("Approval workflow is disabled for this portfolio")
        if (loan.submittedForApprovalAt != null) throw BadRequestException("Loan already submitted for approval")

        val auth = AuthContext.current()
        loan.submittedForApprovalAt = Instant.now()
        loanRepository.save(loan)

        auditService.log(
            tenantId = tenantId, userId = auth.userId, action = AuditAction.UPDATE,
            entityType = "Loan", entityId = loan.id,
            description = "Submitted loan ${loan.loanCode} for approval",
        )

        // Notify eligible approvers (excluding creator) — direct, unconditional
        notifyApprovers(loan, tenantId, portfolio.id!!, portfolio.eligibleApproverRoles, excludeUserId = auth.userId)

        // Configurable broadcast — Owner (or anyone they add to this event) gets a heads-up
        notificationEventPublisher.publish(
            tenantId = tenantId,
            portfolioId = portfolio.id,
            eventType = NotificationEventType.LOAN_APPROVAL_REQUESTED,
            title = "Loan ${loan.loanCode} submitted for approval",
            message = "${portfolio.requiredApprovers} approver(s) needed before activation.",
            referenceType = "Loan",
            referenceId = loan.id,
            loanCreatedBy = loan.createdBy,
            loanAssignedTo = loan.assignedTo,
        )
        return getApprovals(loanId, tenantId)
    }

    @Transactional
    fun recall(loanId: UUID, tenantId: UUID): LoanApprovalSummary {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DRAFT) throw BadRequestException("Only DRAFT loans can be recalled")
        if (loan.submittedForApprovalAt == null) throw BadRequestException("Loan has not been submitted")

        val auth = AuthContext.current()
        if (loan.createdBy != auth.userId) throw ForbiddenException("Only the creator can recall a submission")
        if (approvalRepository.findByLoanIdOrderByDecidedAtDesc(loanId).isNotEmpty()) {
            throw BadRequestException("Cannot recall — decisions already recorded. Address the rejection or wait for review.")
        }

        loan.submittedForApprovalAt = null
        loanRepository.save(loan)

        auditService.log(
            tenantId = tenantId, userId = auth.userId, action = AuditAction.UPDATE,
            entityType = "Loan", entityId = loan.id,
            description = "Recalled approval submission for loan ${loan.loanCode}",
        )
        return getApprovals(loanId, tenantId)
    }

    @Transactional
    fun approve(loanId: UUID, tenantId: UUID, request: ApprovalDecisionRequest): LoanApprovalSummary {
        return decide(loanId, tenantId, ApprovalDecision.APPROVED, request.comment)
    }

    @Transactional
    fun reject(loanId: UUID, tenantId: UUID, request: ApprovalDecisionRequest): LoanApprovalSummary {
        if (request.comment.isNullOrBlank()) throw BadRequestException("A reason is required to reject")
        return decide(loanId, tenantId, ApprovalDecision.REJECTED, request.comment)
    }

    private fun decide(loanId: UUID, tenantId: UUID, decision: ApprovalDecision, comment: String?): LoanApprovalSummary {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DRAFT) throw BadRequestException("Decisions can only be recorded on DRAFT loans")
        val portfolio = loan.portfolio ?: throw BadRequestException("Loan is not in a portfolio")
        if (loan.submittedForApprovalAt == null) throw BadRequestException("Loan has not been submitted for approval")

        val auth = AuthContext.current()

        // Maker-checker
        if (portfolio.enforceMakerChecker && loan.createdBy == auth.userId) {
            throw ForbiddenException("Maker-checker is enforced — the creator cannot decide on this loan")
        }

        // Role gating
        if (portfolio.eligibleApproverRoles.isNotEmpty() && !portfolio.eligibleApproverRoles.contains(auth.role)) {
            throw ForbiddenException("Your role (${auth.role}) is not eligible to decide on approvals")
        }

        // One decision per approver per loan
        if (decision == ApprovalDecision.APPROVED &&
            approvalRepository.existsByLoanIdAndApproverIdAndDecision(loanId, auth.userId, ApprovalDecision.APPROVED)
        ) {
            throw BadRequestException("You have already approved this loan")
        }

        // If rejecting, clear prior approvals and reset submission so creator can re-request
        if (decision == ApprovalDecision.REJECTED) {
            approvalRepository.deleteByLoanId(loanId)
            loan.submittedForApprovalAt = null
            loanRepository.save(loan)
        }

        val approval = LoanApproval().apply {
            this.tenantId = tenantId
            this.loanId = loanId
            this.portfolioId = portfolio.id
            this.approverId = auth.userId
            this.decision = decision
            this.comment = comment
            this.decidedAt = Instant.now()
        }
        approvalRepository.save(approval)

        auditService.log(
            tenantId = tenantId, userId = auth.userId,
            action = if (decision == ApprovalDecision.APPROVED) AuditAction.APPROVE else AuditAction.REJECT,
            entityType = "Loan", entityId = loan.id,
            description = "${decision.name} loan ${loan.loanCode}${if (!comment.isNullOrBlank()) ": $comment" else ""}",
        )

        // Notify creator of the decision (direct, unconditional)
        notifyCreator(loan, decision, comment, tenantId, portfolio.requiredApprovers)

        // Configurable broadcast — fires per decision; for APPROVED only the final approval
        // (quorum reached) fires the event so subscribers don't get pinged on every partial
        // signature.
        when (decision) {
            ApprovalDecision.APPROVED -> {
                val approvedCount = approvalRepository.countByLoanIdAndDecision(loan.id!!, ApprovalDecision.APPROVED).toInt()
                if (approvedCount >= portfolio.requiredApprovers) {
                    preparePlatformAgreement(loan, tenantId)
                    notificationEventPublisher.publish(
                        tenantId = tenantId,
                        portfolioId = portfolio.id,
                        eventType = NotificationEventType.LOAN_APPROVED,
                        title = "Loan ${loan.loanCode} fully approved",
                        message = "All ${portfolio.requiredApprovers} required approver(s) have signed off — ready to activate.",
                        referenceType = "Loan",
                        referenceId = loan.id,
                        loanCreatedBy = loan.createdBy,
                        loanAssignedTo = loan.assignedTo,
                    )
                }
            }
            ApprovalDecision.REJECTED -> {
                notificationEventPublisher.publish(
                    tenantId = tenantId,
                    portfolioId = portfolio.id,
                    eventType = NotificationEventType.LOAN_REJECTED,
                    title = "Loan ${loan.loanCode} rejected",
                    message = comment?.takeIf { it.isNotBlank() } ?: "No reason provided.",
                    referenceType = "Loan",
                    referenceId = loan.id,
                    loanCreatedBy = loan.createdBy,
                    loanAssignedTo = loan.assignedTo,
                )
            }
        }

        return getApprovals(loanId, tenantId)
    }

    private fun preparePlatformAgreement(loan: Loan, tenantId: UUID) {
        val portfolioId = loan.portfolio?.id ?: return
        val template = portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(portfolioId, "LOAN_AGREEMENT")
            ?: return
        if (template.handlingMode != "PLATFORM" || template.templateFilePath.isNullOrBlank()) return
        val loanId = loan.id ?: return
        val tenant = tenantRepository.findById(tenantId).orElse(null) ?: return
        val hasGenerated = loanDocumentRepository.existsByLoanIdAndDocumentTypeAndTenantId(
            loanId, LoanDocumentType.GENERATED_AGREEMENT, tenantId
        )
        if (hasGenerated) {
            agreementGenerationService.regenerateForLoan(loan, tenant, template)
        } else {
            agreementGenerationService.generateForLoan(loan, tenant, template)
        }
    }

    private fun notifyApprovers(
        loan: Loan,
        tenantId: UUID,
        portfolioId: UUID,
        eligibleRoles: List<String>,
        excludeUserId: UUID,
    ) {
        if (eligibleRoles.isEmpty()) return
        val approverIds = portfolioMemberRepository
            .findUserIdsByPortfolioIdAndRoleNames(portfolioId, eligibleRoles)
            .filter { it != excludeUserId }
        approverIds.forEach { userId ->
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = userId,
                type = NotificationType.LOAN_APPROVAL_REQUESTED,
                title = "Loan ${loan.loanCode} needs your approval",
                message = "A loan agreement is awaiting approval. Open it to review and decide.",
                referenceType = "Loan",
                referenceId = loan.id,
            )
        }
    }

    private fun notifyCreator(
        loan: Loan,
        decision: ApprovalDecision,
        comment: String?,
        tenantId: UUID,
        requiredApprovers: Int,
    ) {
        val creatorId = loan.createdBy ?: return
        val approvedCount = approvalRepository.countByLoanIdAndDecision(loan.id!!, ApprovalDecision.APPROVED).toInt()

        val (type, title, message) = when (decision) {
            ApprovalDecision.REJECTED -> Triple(
                NotificationType.LOAN_APPROVAL_REJECTED,
                "Loan ${loan.loanCode} was rejected",
                comment?.takeIf { it.isNotBlank() } ?: "Address the feedback and resubmit when ready.",
            )
            ApprovalDecision.APPROVED -> {
                if (approvedCount >= requiredApprovers) Triple(
                    NotificationType.LOAN_APPROVAL_GRANTED,
                    "Loan ${loan.loanCode} is ready to activate",
                    "All $requiredApprovers approver(s) have signed off. You can now activate this loan.",
                ) else Triple(
                    NotificationType.LOAN_APPROVAL_GRANTED,
                    "Loan ${loan.loanCode} approved ($approvedCount of $requiredApprovers)",
                    "${requiredApprovers - approvedCount} more approver(s) needed.",
                )
            }
        }

        notificationService.sendInApp(
            tenantId = tenantId, userId = creatorId, type = type,
            title = title, message = message,
            referenceType = "Loan", referenceId = loan.id,
        )
    }

    /** Used by LoanService.activateLoan to enforce the gate. */
    fun assertActivatable(loanId: UUID, tenantId: UUID) {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId) ?: return
        val portfolio = loan.portfolio ?: return
        val required = portfolio.requiredApprovers
        if (required <= 0) return

        if (loan.submittedForApprovalAt == null) {
            throw BadRequestException("Loan must be submitted for approval before activation")
        }
        val approved = approvalRepository.countByLoanIdAndDecision(loanId, ApprovalDecision.APPROVED)
        if (approved < required) {
            throw BadRequestException("Loan needs $required approver(s); $approved collected so far")
        }
    }

    private fun derivePhase(
        status: LoanStatus,
        submittedAt: Instant?,
        approvedCount: Int,
        required: Int,
        hasRejection: Boolean,
    ): String {
        if (status != LoanStatus.DRAFT) {
            // Loan has moved past DRAFT. Show history if any approvals were collected.
            return if (approvedCount > 0 || hasRejection) "COMPLETED" else "NOT_APPLICABLE"
        }
        if (required <= 0) return "DISABLED"
        if (hasRejection) return "REJECTED"
        if (submittedAt == null) return "DRAFTING"
        if (approvedCount >= required) return "READY"
        return "AWAITING"
    }
}

private fun LoanApproval.toResponse(approverName: String?) = LoanApprovalResponse(
    id = id?.toString() ?: "",
    approverId = approverId?.toString() ?: "",
    approverName = approverName,
    decision = decision.name,
    comment = comment,
    decidedAt = decidedAt.toString(),
)
