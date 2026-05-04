package com.credilink.service

import com.credilink.dto.request.ActivateLoanRequest
import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.response.*
import com.credilink.entity.Loan
import com.credilink.entity.LoanStatusHistory
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.specification.LoanSearchSpecification
import com.credilink.entity.Task
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.enums.LoanDocumentType
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioDocumentTemplateRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.iam.AuthContext
import com.credilink.repository.LoanProductRepository
import com.credilink.tenant.PlanEnforcementService
import com.credilink.util.InterestCalculator
import com.credilink.util.LoanCalculationEngine
import com.credilink.util.DateAdvancer
import com.credilink.enums.*
import com.credilink.permission.ResponseShaper
import com.credilink.util.LoanCodeGenerator
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.io.ByteArrayOutputStream
import java.io.OutputStreamWriter
import java.math.BigDecimal
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

@Service
class LoanService(
    private val loanRepository: LoanRepository,
    private val lenderRepository: LenderRepository,
    private val repaymentService: RepaymentService,
    private val repaymentScheduleRepository: com.credilink.repository.RepaymentScheduleRepository,
    private val planEnforcementService: PlanEnforcementService,
    private val auditService: AuditService,
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val loanDocumentRepository: LoanDocumentRepository,
    private val agreementGenerationService: AgreementGenerationService,
    private val taskService: TaskService,
    private val taskStatusHistoryService: TaskStatusHistoryService,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val loanStatusHistoryRepository: com.credilink.repository.LoanStatusHistoryRepository,
    private val lifecycleStageService: LifecycleStageService,
    private val loanProductRepository: LoanProductRepository,
    private val loanApprovalService: LoanApprovalService,
    private val auditLogRepository: com.credilink.repository.AuditLogRepository,
    private val loanApprovalRepository: com.credilink.repository.LoanApprovalRepository,
    private val paymentRepository: com.credilink.repository.PaymentRepository,
    private val notificationEventPublisher: NotificationEventPublisher,
    private val portfolioDocumentTemplateRepository: PortfolioDocumentTemplateRepository,
    private val loanCommentRepository: com.credilink.repository.LoanCommentRepository,
    private val loanStatementPdfService: LoanStatementPdfService,
) {
    @Transactional(readOnly = true)
    fun getLoans(
        tenantId: UUID,
        search: String?,
        status: LoanStatus?,
        pageable: Pageable,
        masker: ResponseShaper = ResponseShaper.OWNER_BYPASS,
        portfolioId: UUID? = null,
        interestMethod: String? = null,
        paymentFrequency: String? = null,
        lenderId: UUID? = null,
        currency: String? = null,
        minPrincipal: java.math.BigDecimal? = null,
        maxPrincipal: java.math.BigDecimal? = null,
        maturingWithinDays: Int? = null,
    ): Pair<List<LoanResponse>, PaginationInfo> {
        val spec = LoanSearchSpecification(
            tenantId = tenantId,
            search = search,
            status = status,
            portfolioId = portfolioId,
            interestMethod = interestMethod,
            paymentFrequency = paymentFrequency,
            lenderId = lenderId,
            currency = currency,
            minPrincipal = minPrincipal,
            maxPrincipal = maxPrincipal,
            maturingWithinDays = maturingWithinDays,
        ).toSpec()
        val page = loanRepository.findAll(spec, pageable)

        // Resolve officer names in batch
        val officerIds = page.content.mapNotNull { it.assignedTo }.distinct()
        val officerNames = if (officerIds.isNotEmpty()) {
            userRepository.findAllById(officerIds).associate { it.id!! to "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }
        } else emptyMap()

        return Pair(
            page.content.map { it.toResponse(officerNames[it.assignedTo], masker) },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    @Transactional(readOnly = true)
    fun getStatusCounts(tenantId: UUID, portfolioId: UUID? = null): Map<String, Long> {
        // Portfolio scoping closes the inconsistency where the list filtered by portfolio but
        // the pill counts didn't, so "All (15)" could sit above a 10-row list.
        return LoanStatus.entries.associate { status ->
            val count = if (portfolioId != null) {
                loanRepository.countByTenantIdAndPortfolioIdAndStatus(tenantId, portfolioId, status)
            } else {
                loanRepository.countByTenantIdAndStatus(tenantId, status)
            }
            status.name to count
        }
    }

    @Transactional(readOnly = true)
    fun getLoan(id: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        return loan.toResponse(masker = masker)
    }

    @Transactional(readOnly = true)
    fun getLoanExposure(id: UUID, tenantId: UUID): com.credilink.dto.response.LoanExposureResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        val portfolio = loan.portfolio ?: throw BadRequestException("Loan is not in a portfolio")
        val lender = loan.lender ?: throw BadRequestException("Loan has no lender")
        val portfolioId = portfolio.id!!
        val lenderId = lender.id!!

        val currentLenderPrincipal = loanRepository
            .sumPrincipalByPortfolioIdAndLenderIdAndStatus(portfolioId, lenderId, LoanStatus.ACTIVE)
            ?: BigDecimal.ZERO
        val currentLenderLoanCount = loanRepository
            .countByPortfolioIdAndLenderIdAndStatus(portfolioId, lenderId, LoanStatus.ACTIVE)
            .toInt()
        val currentPortfolioPrincipal = loanRepository
            .sumPrincipalByPortfolioIdAndStatus(portfolioId, LoanStatus.ACTIVE)
            ?: BigDecimal.ZERO

        val isDraft = loan.status == LoanStatus.DRAFT
        val thisLoanPrincipal = loan.principalAmount ?: BigDecimal.ZERO
        val projectedLenderPrincipal = if (isDraft) currentLenderPrincipal.add(thisLoanPrincipal) else currentLenderPrincipal
        val projectedLenderLoanCount = if (isDraft) currentLenderLoanCount + 1 else currentLenderLoanCount
        val projectedPortfolioPrincipal = if (isDraft) currentPortfolioPrincipal.add(thisLoanPrincipal) else currentPortfolioPrincipal

        fun pct(numerator: BigDecimal, denominator: BigDecimal): String {
            if (denominator.compareTo(BigDecimal.ZERO) == 0) return "0"
            return numerator.multiply(BigDecimal("100"))
                .divide(denominator, 2, java.math.RoundingMode.HALF_UP)
                .toPlainString()
        }

        val threshold = 40
        val projectedPct = pct(projectedLenderPrincipal, projectedPortfolioPrincipal)
        val isHigh = projectedPct.toBigDecimal() > BigDecimal(threshold)

        return com.credilink.dto.response.LoanExposureResponse(
            lenderId = lenderId.toString(),
            lenderName = "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim(),
            portfolioCurrency = portfolio.defaultCurrency,
            concentrationThresholdPct = threshold,
            isHighConcentration = isHigh,
            current = com.credilink.dto.response.ExposureSnapshot(
                lenderPrincipal = currentLenderPrincipal.toPlainString(),
                lenderLoanCount = currentLenderLoanCount,
                portfolioTotalPrincipal = currentPortfolioPrincipal.toPlainString(),
                lenderPctOfPortfolio = pct(currentLenderPrincipal, currentPortfolioPrincipal),
            ),
            projected = com.credilink.dto.response.ExposureSnapshot(
                lenderPrincipal = projectedLenderPrincipal.toPlainString(),
                lenderLoanCount = projectedLenderLoanCount,
                portfolioTotalPrincipal = projectedPortfolioPrincipal.toPlainString(),
                lenderPctOfPortfolio = projectedPct,
            ),
        )
    }

    @Transactional(readOnly = true)
    fun getLoanActivity(id: UUID, tenantId: UUID): List<com.credilink.dto.response.LoanActivityEvent> {
        loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val events = mutableListOf<com.credilink.dto.response.LoanActivityEvent>()

        // 1. Status history (loan_status_history table)
        loanStatusHistoryRepository.findByLoanIdOrderByChangedAtDesc(id).forEach { entry ->
            events += com.credilink.dto.response.LoanActivityEvent(
                id = "status-${entry.id}",
                type = "STATUS_CHANGE",
                timestamp = entry.changedAt.toString(),
                title = if (entry.fromStatus.isNullOrBlank())
                    "Loan created as ${entry.toStatus}"
                else
                    "Status changed: ${entry.fromStatus} → ${entry.toStatus}",
                description = entry.reason,
                actorId = entry.changedBy?.toString(),
            )
        }

        // 2. Audit logs scoped to this loan
        val pageReq = org.springframework.data.domain.PageRequest.of(0, 200)
        val auditPage = auditLogRepository
            .findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(tenantId, "Loan", id, pageReq)
        auditPage.content.forEach { log ->
            val type = when (log.action?.name) {
                "CREATE" -> "CREATED"
                "UPDATE" -> "UPDATED"
                "APPROVE" -> "APPROVED"
                "REJECT" -> "REJECTED"
                "STATUS_CHANGE" -> "STATUS_CHANGE"
                else -> "OTHER"
            }
            // Skip duplicates: status changes already covered above
            if (type == "STATUS_CHANGE") return@forEach
            events += com.credilink.dto.response.LoanActivityEvent(
                id = "audit-${log.id}",
                type = type,
                timestamp = log.createdAt?.toString() ?: java.time.Instant.now().toString(),
                title = log.description ?: log.action?.name ?: "Activity",
                actorId = log.userId?.toString(),
            )
        }

        // 3. Payment audit logs (entityType=Payment, scoped to this loan's payment IDs)
        val paymentIds = paymentRepository.findByLoanId(id).mapNotNull { it.id }
        paymentIds.forEach { paymentId ->
            val pagePayments = auditLogRepository
                .findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(tenantId, "Payment", paymentId, pageReq)
            pagePayments.content.forEach { log ->
                events += com.credilink.dto.response.LoanActivityEvent(
                    id = "audit-${log.id}",
                    type = "PAYMENT",
                    timestamp = log.createdAt?.toString() ?: java.time.Instant.now().toString(),
                    title = log.description ?: "Payment activity",
                    actorId = log.userId?.toString(),
                )
            }
        }

        // Resolve actor name + email in a single batched lookup. Name is what the UI shows by
        // default (friendlier, matches every other surface); email is kept as the tooltip and
        // for audit-trail unambiguity. Falls through to email-only when first/last are blank.
        val userIds = events.mapNotNull { it.actorId }.mapNotNull { runCatching { UUID.fromString(it) }.getOrNull() }.distinct()
        val userById = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associateBy { it.id!! }
        } else emptyMap()

        return events
            .map { e ->
                val uuid = e.actorId?.let { runCatching { UUID.fromString(it) }.getOrNull() }
                val user = uuid?.let(userById::get)
                val email = user?.email
                val name = user?.let {
                    listOfNotNull(it.firstName?.takeIf { s -> s.isNotBlank() }, it.lastName?.takeIf { s -> s.isNotBlank() })
                        .joinToString(" ").ifBlank { email ?: "" }
                        .ifBlank { null }
                }
                e.copy(actorEmail = email, actorName = name)
            }
            .sortedByDescending { it.timestamp }
    }

    @Transactional
    fun createLoan(tenantId: UUID, request: CreateLoanRequest, createdBy: UUID, portfolioId: UUID? = null): LoanResponse {
        planEnforcementService.checkCanCreateLoan(tenantId)

        val lenderId = UUID.fromString(request.lenderId)
        val lender = lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")
        val portfolio = portfolioId?.let { portfolioRepository.findById(it).orElse(null) }

        // Generate unique loan code
        var code = LoanCodeGenerator.generate(
            lender.firstName ?: "X",
            lender.surname ?: "X"
        )
        var counter = 1
        while (loanRepository.existsByLoanCodeAndTenantId(code, tenantId)) {
            code = "${code}${counter++}"
        }

        // Resolve loan product if specified
        val product = request.loanProductId?.let {
            loanProductRepository.findByIdAndTenantId(UUID.fromString(it), tenantId)
                ?: throw ResourceNotFoundException("Loan product not found")
        }

        // Resolve interest rate — explicit > product default
        val resolvedRate = request.interestRate
            ?: product?.defaultRate
            ?: throw BadRequestException("Interest rate is required")

        // Resolve tenor in months and compute repayment periods from frequency
        val resolvedTenorMonths = request.tenorMonths
            ?: product?.defaultTenor
            ?: throw BadRequestException("Loan term (months) is required")

        val resolvedFrequency = request.paymentFrequency
            ?: product?.defaultPaymentFrequency

        val resolvedPeriods = request.repaymentPeriods
            ?: if (resolvedFrequency != null) {
                DateAdvancer.periodsFromTenor(resolvedTenorMonths, resolvedFrequency)
            } else {
                resolvedTenorMonths // fallback: assume monthly
            }

        // Resolve interest/repayment config — from request, product, or legacy enum
        val resolvedInterestMethod = request.interestMethod ?: product?.interestMethod
        val resolvedCompounding = request.compoundingFrequency ?: product?.compoundingFrequency
        val resolvedPaymentType = request.principalPaymentType ?: product?.principalPaymentType
        val resolvedRateFrequency = request.rateFrequency ?: product?.rateFrequency ?: "PA"
        val legacyInterestModel = request.interestModel

        // Validate: need either product, new fields, or legacy enum
        if (product == null && resolvedInterestMethod == null && legacyInterestModel == null) {
            throw BadRequestException("Either a loan product, interest method, or legacy interest model is required")
        }

        // Validate bounds if product defines them
        product?.let { p ->
            p.minPrincipal?.let { min -> if (request.principalAmount < min) throw BadRequestException("Principal amount must be at least $min") }
            p.maxPrincipal?.let { max -> if (request.principalAmount > max) throw BadRequestException("Principal amount must not exceed $max") }
            p.minRate?.let { min -> if (resolvedRate < min) throw BadRequestException("Interest rate must be at least $min%") }
            p.maxRate?.let { max -> if (resolvedRate > max) throw BadRequestException("Interest rate must not exceed $max%") }
            p.minTenor?.let { min -> if (resolvedTenorMonths < min) throw BadRequestException("Loan term must be at least $min months") }
            p.maxTenor?.let { max -> if (resolvedTenorMonths > max) throw BadRequestException("Loan term must not exceed $max months") }
        }

        // Build snapshots for product-engine path
        val isProductEngine = resolvedInterestMethod != null && resolvedFrequency != null && resolvedPaymentType != null
        val interestSnapshot = if (isProductEngine) mapOf(
            "interestMethod" to (resolvedInterestMethod?.name ?: ""),
            "compoundingFrequency" to (resolvedCompounding?.name ?: ""),
            "rateType" to "FIXED",
        ) else null
        val repaymentSnapshot = if (isProductEngine) mapOf(
            "paymentFrequency" to (resolvedFrequency?.name ?: ""),
            "principalPaymentType" to (resolvedPaymentType?.name ?: ""),
            "interestPaymentTiming" to (product?.interestPaymentTiming?.name ?: InterestPaymentTiming.PERIODIC.name),
            "gracePeriodType" to (product?.gracePeriodType?.name ?: GracePeriodType.NONE.name),
            "gracePeriodDuration" to (product?.gracePeriodDuration ?: 0),
        ) else null

        // Resolve disbursement + maturity. Disbursement defaults to today; maturity = disbursement + tenor.
        val resolvedDisbursementDate = request.disbursementDate?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val resolvedMaturityDate = resolvedDisbursementDate.plusMonths(resolvedTenorMonths.toLong())
        val resolvedTenorDays = ChronoUnit.DAYS.between(resolvedDisbursementDate, resolvedMaturityDate).toInt()

        // Create loan as DRAFT
        val loan = Loan().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            loanCode = code
            this.lender = lender
            interestModel = legacyInterestModel
            currency = request.currency
            proceeds = request.proceeds
            principalAmount = request.principalAmount
            interestRate = resolvedRate
            repaymentPeriods = resolvedPeriods
            disbursementDate = resolvedDisbursementDate
            maturityDate = resolvedMaturityDate
            tenorDays = resolvedTenorDays
            tenorMonths = BigDecimal(resolvedTenorMonths)
            status = LoanStatus.DRAFT
            notes = request.notes
            assignedTo = request.assignedOfficerId?.let { UUID.fromString(it) }
            this.createdBy = createdBy
            documentState = if (isLoanAgreementRequired(portfolio?.id)) "PENDING" else "NOT_REQUIRED"

            // Product engine fields
            if (product != null) loanProduct = product
            if (isProductEngine) {
                paymentFrequency = resolvedFrequency?.name
                rateFrequency = resolvedRateFrequency
                interestModelSnapshot = interestSnapshot
                repaymentModelSnapshot = repaymentSnapshot
            }
        }

        val savedLoan = loanRepository.save(loan)

        // Wizard-supplied notes flow into the correspondence thread as the first entry, so
        // users see them on the Correspondence tab without needing to retype. The legacy
        // loans.notes column is also populated above for backward compatibility — comments
        // are the new source of truth for the UI.
        if (!request.notes.isNullOrBlank()) {
            val firstComment = com.credilink.entity.LoanComment().apply {
                this.tenantId = tenantId
                this.loanId = savedLoan.id
                this.authorId = createdBy
                this.content = request.notes
            }
            loanCommentRepository.save(firstComment)
        }

        auditService.log(
            tenantId = tenantId, userId = createdBy, action = AuditAction.CREATE,
            entityType = "Loan", entityId = savedLoan.id,
            description = "Created loan: ${savedLoan.loanCode} for lender ${lender.lenderCode}"
        )

        // Auto-create first workflow task
        createWorkflowTask(savedLoan, tenantId, createdBy,
            "Submit loan ${savedLoan.loanCode} for approval",
            "Review loan terms and submit for approval when ready."
        )

        // Event-alert dispatch — runs in REQUIRES_NEW so a notification failure doesn't
        // unwind the loan create. Configured in Event Alerts; default seed sends to Owner.
        savedLoan.portfolio?.id?.let { pid ->
            notificationEventPublisher.publish(
                tenantId = tenantId,
                portfolioId = pid,
                eventType = NotificationEventType.LOAN_CREATED,
                title = "Loan ${savedLoan.loanCode} created",
                message = "A new loan was added to this portfolio for lender ${lender.firstName ?: lender.companyName ?: lender.lenderCode}.",
                referenceType = "Loan",
                referenceId = savedLoan.id,
                loanCreatedBy = savedLoan.createdBy,
                loanAssignedTo = savedLoan.assignedTo,
            )
        }

        return savedLoan.toResponse()
    }

    @Transactional
    fun updateDraftLoan(id: UUID, tenantId: UUID, request: com.credilink.dto.request.UpdateDraftLoanRequest): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can be edited")
        }
        val touchesAgreementTerms = touchesAgreementTerms(request)
        if (touchesAgreementTerms && hasSignedAgreement(loan.id!!, tenantId)) {
            throw BadRequestException("Loan terms cannot be changed after a signed agreement has been uploaded. Remove the signed agreement first.")
        }

        // Lender swap — allowed in DRAFTING phase only. Once approvals are AWAITING/READY,
        // approvers reviewed the original lender and silently swapping would invalidate their
        // decision. The UI gates Edit at AWAITING; this is the defensive backend check.
        request.lenderId?.let { newLenderIdStr ->
            val newLenderId = UUID.fromString(newLenderIdStr)
            if (newLenderId != loan.lender?.id) {
                val approvals = loanApprovalService.getApprovals(loan.id!!, tenantId)
                if (approvals.phase == "AWAITING" || approvals.phase == "READY") {
                    throw BadRequestException("Lender cannot be changed while approvals are pending. Recall the submission first.")
                }
                val newLender = lenderRepository.findByIdAndTenantId(newLenderId, tenantId)
                    ?: throw ResourceNotFoundException("Lender not found")
                loan.lender = newLender
            }
        }

        // Resolve product if changing
        val product = request.loanProductId?.let {
            loanProductRepository.findByIdAndTenantId(UUID.fromString(it), tenantId)
                ?: throw ResourceNotFoundException("Loan product not found")
        }
        if (product != null) loan.loanProduct = product

        // Apply scalars
        request.currency?.let { loan.currency = it }
        request.proceeds?.let { loan.proceeds = it }
        request.principalAmount?.let { loan.principalAmount = it }
        request.interestRate?.let { loan.interestRate = it }
        request.interestMethod?.let { /* tracked via snapshot below */ }
        request.notes?.let { loan.notes = it }
        request.assignedOfficerId?.let { loan.assignedTo = UUID.fromString(it) }
        request.rateFrequency?.let { loan.rateFrequency = it }
        request.paymentFrequency?.let { loan.paymentFrequency = it.name }

        // Tenor / dates — recompute as a unit when any of them change
        val newTenor = request.tenorMonths
        val newDisbStr = request.disbursementDate
        if (newTenor != null || newDisbStr != null) {
            val tenorMonths = newTenor ?: loan.tenorMonths?.toInt() ?: loan.repaymentPeriods ?: 12
            val disbursementDate = newDisbStr?.let { LocalDate.parse(it) } ?: loan.disbursementDate ?: LocalDate.now()
            val maturityDate = disbursementDate.plusMonths(tenorMonths.toLong())
            loan.disbursementDate = disbursementDate
            loan.maturityDate = maturityDate
            loan.tenorMonths = BigDecimal(tenorMonths)
            loan.tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate).toInt()

            // Recompute repayment periods from frequency
            val freq = request.paymentFrequency
                ?: loan.paymentFrequency?.let { runCatching { PaymentFrequency.valueOf(it) }.getOrNull() }
            if (freq != null) loan.repaymentPeriods = DateAdvancer.periodsFromTenor(tenorMonths, freq)
            else if (newTenor != null) loan.repaymentPeriods = newTenor
        }
        request.repaymentPeriods?.let { loan.repaymentPeriods = it }

        // Refresh snapshots if any product-engine field changed
        val touchesEngine = listOf(
            request.interestMethod, request.compoundingFrequency, request.paymentFrequency,
            request.principalPaymentType, product
        ).any { it != null }
        if (touchesEngine) {
            val method = request.interestMethod
                ?: (loan.interestModelSnapshot?.get("interestMethod") as? String)?.let { InterestMethod.valueOf(it) }
                ?: product?.interestMethod
            val compounding = request.compoundingFrequency
                ?: (loan.interestModelSnapshot?.get("compoundingFrequency") as? String)?.let { runCatching { CompoundingFrequency.valueOf(it) }.getOrNull() }
                ?: product?.compoundingFrequency
            val pType = request.principalPaymentType
                ?: (loan.repaymentModelSnapshot?.get("principalPaymentType") as? String)?.let { PrincipalPaymentType.valueOf(it) }
                ?: product?.principalPaymentType
            val freq = request.paymentFrequency
                ?: loan.paymentFrequency?.let { runCatching { PaymentFrequency.valueOf(it) }.getOrNull() }
                ?: product?.defaultPaymentFrequency
            if (method != null && pType != null && freq != null) {
                loan.interestModelSnapshot = mapOf(
                    "interestMethod" to method.name,
                    "compoundingFrequency" to (compounding?.name ?: ""),
                    "rateType" to "FIXED",
                )
                loan.repaymentModelSnapshot = mapOf(
                    "paymentFrequency" to freq.name,
                    "principalPaymentType" to pType.name,
                    "interestPaymentTiming" to (product?.interestPaymentTiming?.name ?: InterestPaymentTiming.PERIODIC.name),
                    "gracePeriodType" to (product?.gracePeriodType?.name ?: GracePeriodType.NONE.name),
                    "gracePeriodDuration" to (product?.gracePeriodDuration ?: 0),
                )
                loan.paymentFrequency = freq.name
            }
        }

        if (touchesAgreementTerms && isLoanAgreementRequired(loan.portfolio?.id)) {
            loan.documentState = "PENDING"
        }
        val saved = loanRepository.save(loan)
        if (touchesAgreementTerms) deleteGeneratedAgreements(saved)
        val auth = try { AuthContext.current() } catch (_: IllegalStateException) { null }
        if (auth != null) {
            auditService.log(
                tenantId = tenantId, userId = auth.userId, action = AuditAction.UPDATE,
                entityType = "Loan", entityId = saved.id,
                description = "Updated draft loan ${saved.loanCode}"
            )
        }
        return saved.toResponse()
    }

    @Transactional
    fun prepareAgreement(id: UUID, tenantId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can have agreements prepared")
        }

        val template = loan.portfolio?.id?.let {
            portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(it, "LOAN_AGREEMENT")
        } ?: throw BadRequestException("Loan agreement templates are disabled for this portfolio")

        if (template.handlingMode == "DISABLED") {
            throw BadRequestException("Loan agreement templates are disabled for this portfolio")
        }
        if (template.handlingMode == "EXTERNAL") {
            throw BadRequestException("This portfolio uses external agreements. Upload the signed agreement instead.")
        }
        if (template.templateFilePath.isNullOrBlank()) {
            throw BadRequestException("A loan agreement template must be uploaded before preparing an agreement")
        }

        loanApprovalService.assertActivatable(loan.id!!, tenantId)
        maybeGeneratePlatformAgreement(loan, tenantId, replaceExisting = true)
        val saved = loanRepository.save(loan)
        return saved.toResponse()
    }

    @Transactional
    fun activateLoan(id: UUID, tenantId: UUID, activateRequest: ActivateLoanRequest? = null): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can be activated")
        }

        // Approval gate — no-op when portfolio.requiredApprovers == 0
        loanApprovalService.assertActivatable(id, tenantId)

        val auth = try { AuthContext.current() } catch (_: IllegalStateException) { null }

        // Resolve dates: request override > existing draft values > today + tenor fallback
        val disbursementDate = activateRequest?.disbursementDate?.let { LocalDate.parse(it) }
            ?: loan.disbursementDate
            ?: LocalDate.now()
        val maturityDate = activateRequest?.maturityDate?.let { LocalDate.parse(it) }
            ?: loan.maturityDate
            ?: disbursementDate.plusMonths(loan.repaymentPeriods?.toLong() ?: 12)

        if (!maturityDate.isAfter(disbursementDate)) {
            throw BadRequestException("Maturity date must be after disbursement date")
        }

        loan.disbursementDate = disbursementDate
        loan.maturityDate = maturityDate
        val tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate).toInt()
        val tenorMonths = BigDecimal(tenorDays).divide(BigDecimal("30.44"), 2, java.math.RoundingMode.HALF_UP)
        loan.tenorDays = tenorDays
        loan.tenorMonths = tenorMonths

        // Calculate interest. Three creation paths produce three activation paths:
        //   1. Legacy: `loan.interestModel` (the old enum) populated → use the legacy InterestCalculator
        //   2. Product-template: `loan.loanProduct` set → defer to performActivation (new engine)
        //   3. Manual product-engine: `loan.interestModelSnapshot` set, no product → defer to performActivation
        //
        // The previous condition `loan.loanProduct == null` lumped manual product-engine loans
        // (which have a snapshot but no product FK) into the legacy branch and NPE'd on the
        // legacy `interestModel` field, which is null for those loans. Gate on the legacy field
        // directly instead.
        if (loan.interestModel != null) {
            val annualRateDecimal = loan.interestRate!!
                .divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)
                .let { if (loan.rateFrequency.equals("PM", ignoreCase = true)) it.multiply(BigDecimal("12")) else it }
            @Suppress("DEPRECATION")
            val calcResult = InterestCalculator.calculate(
                model = loan.interestModel!!,
                principal = loan.principalAmount!!,
                annualRate = annualRateDecimal,
                tenorMonths = tenorMonths,
                repaymentPeriods = loan.repaymentPeriods!!
            )
            // Engine returns effectiveRate as a fraction (0.72); persist as percent (72.00) — codebase convention.
            loan.effectiveRate = calcResult.effectiveRate?.multiply(BigDecimal("100"))
            loan.totalInterest = calcResult.totalInterest
            loan.maturityAmount = calcResult.maturityAmount
            loan.monthlyRepayment = calcResult.monthlyRepayment
        }

        // Complete current workflow tasks
        if (auth != null) completeWorkflowTasks(loan.id!!, tenantId, auth.userId)

        val agreementTemplate = loan.portfolio?.id?.let {
            portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(it, "LOAN_AGREEMENT")
        }
        val agreementMode = agreementTemplate?.handlingMode ?: "DISABLED"

        // Check agreement requirement — block activation if agreement needed but not signed
        if (agreementMode != "DISABLED") {
            if (agreementMode == "PLATFORM" && agreementTemplate?.templateFilePath.isNullOrBlank()) {
                throw BadRequestException("A loan agreement template must be uploaded before activating this loan")
            }
            val hasAgreement = loan.documentState == "SIGNED" && hasSignedAgreement(loan.id!!, tenantId)
            if (!hasAgreement) {
                throw BadRequestException("A signed agreement must be uploaded before activating this loan")
            }
            loan.documentState = "SIGNED"
        } else {
            loan.documentState = "NOT_REQUIRED"
        }

        return performActivation(loan, tenantId, auth)
    }

    @Transactional
    fun confirmAgreement(id: UUID, tenantId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can have agreements confirmed")
        }

        val hasAgreement = hasSignedAgreement(loan.id!!, tenantId)
        if (!hasAgreement) {
            throw BadRequestException("A signed agreement document must be uploaded first")
        }

        loan.documentState = "SIGNED"
        val saved = loanRepository.save(loan)
        return saved.toResponse()
    }

    private fun isLoanAgreementRequired(portfolioId: UUID?): Boolean {
        if (portfolioId == null) return false
        val template = portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(portfolioId, "LOAN_AGREEMENT")
        return template?.handlingMode != null && template.handlingMode != "DISABLED"
    }

    private fun hasSignedAgreement(loanId: UUID, tenantId: UUID): Boolean {
        return loanDocumentRepository.existsByLoanIdAndDocumentTypeInAndTenantId(
            loanId,
            listOf(LoanDocumentType.SIGNED_AGREEMENT, LoanDocumentType.AGREEMENT),
            tenantId,
        )
    }

    private fun touchesAgreementTerms(request: com.credilink.dto.request.UpdateDraftLoanRequest): Boolean {
        return listOf(
            request.loanProductId,
            request.currency,
            request.proceeds,
            request.principalAmount,
            request.interestRate,
            request.interestMethod,
            request.compoundingFrequency,
            request.rateFrequency,
            request.paymentFrequency,
            request.principalPaymentType,
            request.tenorMonths,
            request.repaymentPeriods,
            request.disbursementDate,
        ).any { it != null }
    }

    private fun deleteGeneratedAgreements(loan: Loan) {
        val loanId = loan.id ?: return
        // `loan.tenantId` is set on every persisted Loan — it gates the document fetch so
        // we can't accidentally pull in cross-tenant orphans even if loan IDs ever collided.
        val tenantId = loan.tenantId ?: return
        val generated = loanDocumentRepository.findByLoanIdAndDocumentTypeAndTenantId(
            loanId, LoanDocumentType.GENERATED_AGREEMENT, tenantId
        )
        generated.forEach { document ->
            document.filePath?.let { agreementGenerationService.deleteGeneratedFile(it) }
        }
        if (generated.isNotEmpty()) loanDocumentRepository.deleteAll(generated)
    }

    private fun maybeGeneratePlatformAgreement(loan: Loan, tenantId: UUID, replaceExisting: Boolean = false) {
        val portfolioId = loan.portfolio?.id ?: return
        val template = portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(portfolioId, "LOAN_AGREEMENT")
            ?: return
        if (template.handlingMode != "PLATFORM" || template.templateFilePath.isNullOrBlank()) return
        val tenant = tenantRepository.findById(tenantId).orElse(null) ?: return
        if (replaceExisting) {
            agreementGenerationService.regenerateForLoan(loan, tenant, template)
        } else {
            if (loanDocumentRepository.existsByLoanIdAndDocumentTypeAndTenantId(
                    loan.id!!, LoanDocumentType.GENERATED_AGREEMENT, tenantId
                )) return
            agreementGenerationService.generateForLoan(loan, tenant, template)
        }
    }

    private fun performActivation(loan: Loan, tenantId: UUID, auth: AuthContext?): LoanResponse {
        val fromStatus = loan.status?.name ?: "DRAFT"
        loan.status = LoanStatus.ACTIVE
        val savedLoan = loanRepository.save(loan)
        if (auth != null) recordStatusChange(savedLoan.id!!, fromStatus, LoanStatus.ACTIVE.name, auth.userId, "Activated")

        // Generate repayment schedule — three creation paths, two activation paths:
        //   • Product-template OR manual product-engine → new LoanCalculationEngine (snapshot-driven)
        //   • Legacy `interestModel` → old per-row generator
        // The previous gate required `loanProduct != null`, which excluded manual product-engine
        // loans (snapshot without a product FK) and silently routed them to the legacy generator.
        if (savedLoan.repaymentModelSnapshot != null && savedLoan.interestModelSnapshot != null) {
            val snapshot = savedLoan.repaymentModelSnapshot!!
            val interestSnapshot = savedLoan.interestModelSnapshot!!
            val annualRate = savedLoan.interestRate!!
                .divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)
                .let { if (savedLoan.rateFrequency.equals("PM", ignoreCase = true)) it.multiply(BigDecimal("12")) else it }

            val input = LoanCalculationEngine.Input(
                principal = savedLoan.principalAmount!!,
                annualRate = annualRate,
                disbursementDate = savedLoan.disbursementDate!!,
                maturityDate = savedLoan.maturityDate!!,
                totalPeriods = savedLoan.repaymentPeriods!!,
                interestMethod = InterestMethod.valueOf(interestSnapshot["interestMethod"] as String),
                compoundingFrequency = (interestSnapshot["compoundingFrequency"] as? String)
                    ?.takeIf { it.isNotBlank() }?.let { CompoundingFrequency.valueOf(it) },
                paymentFrequency = PaymentFrequency.valueOf(snapshot["paymentFrequency"] as String),
                principalPaymentType = PrincipalPaymentType.valueOf(snapshot["principalPaymentType"] as String),
                interestPaymentTiming = InterestPaymentTiming.valueOf(snapshot["interestPaymentTiming"] as String),
                gracePeriodType = GracePeriodType.valueOf(snapshot["gracePeriodType"] as String),
                gracePeriodDuration = (snapshot["gracePeriodDuration"] as Number).toInt(),
            )
            val output = LoanCalculationEngine.calculate(input)

            // Engine returns effectiveRate as a fraction (0.72); persist as percent (72.00) — codebase convention.
            savedLoan.effectiveRate = output.effectiveRate?.multiply(BigDecimal("100"))
            savedLoan.totalInterest = output.totalInterest
            savedLoan.maturityAmount = output.maturityAmount
            savedLoan.monthlyRepayment = output.periodicRepayment
            loanRepository.save(savedLoan)

            repaymentService.generateScheduleFromEngine(savedLoan, output.scheduleEntries)
        } else {
            // Legacy path
            repaymentService.generateSchedule(savedLoan)
        }

        // Repayment tasks are created by RuleBasedScheduler based on portfolio automation rules
        // — no upfront task creation needed here

        if (auth != null) {
            auditService.log(
                tenantId = tenantId,
                userId = auth.userId,
                action = AuditAction.UPDATE,
                entityType = "Loan",
                entityId = savedLoan.id,
                description = "Activated loan: ${savedLoan.loanCode} (status changed to ACTIVE)"
            )
        }

        savedLoan.portfolio?.id?.let { pid ->
            notificationEventPublisher.publish(
                tenantId = tenantId,
                portfolioId = pid,
                eventType = NotificationEventType.LOAN_ACTIVATED,
                title = "Loan ${savedLoan.loanCode} activated",
                message = "Status changed from $fromStatus to ACTIVE.",
                referenceType = "Loan",
                referenceId = savedLoan.id,
                loanCreatedBy = savedLoan.createdBy,
                loanAssignedTo = savedLoan.assignedTo,
            )
        }

        return savedLoan.toResponse()
    }

    @Transactional
    fun deleteLoan(id: UUID, tenantId: UUID, deletedBy: UUID) {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        // DRAFT — freely deletable. CLOSED — only when closure reason is CANCELLED (recorded in error).
        // ACTIVE or CLOSED with another reason — preserve history; user must re-open and edit instead.
        val isCancelledClosure = loan.status == LoanStatus.CLOSED && loan.closureReason == ClosureReason.CANCELLED
        if (loan.status != LoanStatus.DRAFT && !isCancelledClosure) {
            throw BadRequestException(
                "Only DRAFT loans, or CLOSED loans cancelled in error, can be deleted. " +
                "To remove an active or completed loan, re-open it first or change closure reason."
            )
        }

        loanRepository.delete(loan)

        val descriptor = if (loan.status == LoanStatus.DRAFT) "draft" else "cancelled"
        auditService.log(
            tenantId = tenantId,
            userId = deletedBy,
            action = AuditAction.DELETE,
            entityType = "Loan",
            entityId = id,
            description = "Deleted $descriptor loan: ${loan.loanCode}"
        )
    }

    @Transactional(readOnly = true)
    fun getLenderLoans(lenderId: UUID, tenantId: UUID): List<LoanResponse> {
        return loanRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            .map { it.toResponse() }
    }

    @Transactional
    fun updateNotes(id: UUID, tenantId: UUID, notes: String?, userId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        loan.notes = notes
        val saved = loanRepository.save(loan)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Loan",
            entityId = saved.id,
            description = "Updated notes for loan ${saved.loanCode}"
        )

        val officerName = saved.assignedTo?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
    }

    @Transactional(readOnly = true)
    /**
     * Render a loan statement in the requested format. PDF is the document format users share
     * with lenders/regulators; CSV is the data format for reconciliation. Both pull from the
     * same underlying data so the numbers reconcile across both artifacts.
     */
    fun generateStatement(id: UUID, tenantId: UUID, format: String = "pdf"): Pair<ByteArray, String> {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val lender = loan.lender
        // Use RepaymentService.getSchedule to get rows with paid/outstanding pre-computed —
        // matches the schedule shown in the UI exactly. The raw entity has only expectedAmount
        // and the principal/interest split; paid amounts come from joining payments + allocations.
        val scheduleRows = repaymentService.getSchedule(loan.id!!, tenantId)
        val payments = paymentRepository.findByLoanId(loan.id!!).sortedBy { it.paymentDate }
        val closureEvent = if (loan.status == LoanStatus.CLOSED) {
            loanStatusHistoryRepository.findByLoanIdOrderByChangedAtDesc(loan.id!!)
                .firstOrNull { it.toStatus == "CLOSED" }
        } else null

        // Computed labels and totals shared by both PDF and CSV — keep the formatting rules
        // in one place so the two artifacts stay in lockstep when terms change.
        val interestSnap = loan.interestModelSnapshot ?: emptyMap<String, Any>()
        val repaySnap = loan.repaymentModelSnapshot ?: emptyMap<String, Any>()
        val interestMethod = (interestSnap["interestMethod"] as? String)
        val compoundingFrequency = (interestSnap["compoundingFrequency"] as? String)
        val principalPaymentType = (repaySnap["principalPaymentType"] as? String)
        val interestMethodLabel = when {
            interestMethod == "COMPOUND" -> "Compound" + (compoundingFrequency?.let { " (${it.lowercase()})" } ?: "")
            interestMethod == "SIMPLE" -> "Simple"
            loan.interestModel != null -> loan.interestModel.toString()
            else -> "—"
        }
        val frequencyLabel = loan.paymentFrequency?.replace("_", " ")?.lowercase()
            ?.replaceFirstChar { it.uppercase() } ?: "—"
        val principalPaymentTypeLabel = principalPaymentType
            ?.replace("_", " ")?.lowercase()?.replaceFirstChar { it.uppercase() } ?: "—"
        val tenorLabel = loan.tenorMonths?.let { "${it.toPlainString()} months" }
            ?: loan.tenorDays?.let { "$it days" } ?: "—"
        val currency = loan.currency ?: "—"

        // Settled payments (RECORDED + VERIFIED) are what credit toward the schedule.
        // DISPUTED and PENDING_VERIFICATION are excluded from totals — same rule the schedule-
        // status recompute uses.
        val settledPayments = payments.filter {
            it.status == PaymentStatus.RECORDED || it.status == PaymentStatus.VERIFIED
        }
        val totalPaid = settledPayments.fold(java.math.BigDecimal.ZERO) { acc, p ->
            acc.add(p.amount ?: java.math.BigDecimal.ZERO)
        }
        val maturity = loan.maturityAmount ?: java.math.BigDecimal.ZERO
        val outstanding = (maturity - totalPaid).coerceAtLeast(java.math.BigDecimal.ZERO)
        val now = java.time.ZonedDateTime.now(java.time.ZoneOffset.UTC)
        val nowLabel = now.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm 'UTC'"))

        return when (format.lowercase()) {
            "csv" -> renderStatementCsv(
                loan = loan, lender = lender, scheduleRows = scheduleRows, payments = payments,
                closureEvent = closureEvent, currency = currency,
                interestMethodLabel = interestMethodLabel, frequencyLabel = frequencyLabel,
                principalPaymentTypeLabel = principalPaymentTypeLabel, tenorLabel = tenorLabel,
                totalPaid = totalPaid.toPlainString(), outstanding = outstanding.toPlainString(),
                asOfDate = now.toLocalDate().toString(), nowLabel = nowLabel,
            )
            else -> {
                // PDF default — branded document for sharing.
                val input = LoanStatementPdfService.StatementInput(
                    loan = loan, lender = lender, portfolio = loan.portfolio,
                    scheduleRows = scheduleRows, payments = payments, closureEvent = closureEvent,
                    currency = currency, totalPaid = totalPaid.toPlainString(),
                    outstandingBalance = outstanding.toPlainString(),
                    asOfDate = now.toLocalDate().toString(), generatedAtLabel = nowLabel,
                    interestMethodLabel = interestMethodLabel, frequencyLabel = frequencyLabel,
                    principalPaymentTypeLabel = principalPaymentTypeLabel, tenorLabel = tenorLabel,
                )
                val bytes = loanStatementPdfService.build(input)
                val filename = "statement_${loan.loanCode}_${LocalDate.now()}.pdf"
                bytes to filename
            }
        }
    }

    /**
     * CSV writer for the loan statement. Same data shape as the PDF, machine-friendly format.
     * Kept private and inline rather than extracted to a service — it's a thin formatter and
     * extracting would require a parallel data-class for inputs that mirrors the PDF service.
     */
    private fun renderStatementCsv(
        loan: Loan,
        lender: com.credilink.entity.Lender?,
        scheduleRows: List<com.credilink.dto.response.RepaymentResponse>,
        payments: List<com.credilink.entity.Payment>,
        closureEvent: LoanStatusHistory?,
        currency: String,
        interestMethodLabel: String,
        frequencyLabel: String,
        principalPaymentTypeLabel: String,
        tenorLabel: String,
        totalPaid: String,
        outstanding: String,
        asOfDate: String,
        nowLabel: String,
    ): Pair<ByteArray, String> {

        val baos = ByteArrayOutputStream()
        val writer = OutputStreamWriter(baos)

        // CSV cells must escape commas and embedded quotes — lender names, payment references,
        // and closure notes are user-controlled and routinely contain them.
        fun esc(value: Any?): String {
            if (value == null) return ""
            val s = value.toString()
            val needsQuoting = s.contains(',') || s.contains('"') || s.contains('\n')
            return if (needsQuoting) "\"${s.replace("\"", "\"\"")}\"" else s
        }
        fun row(vararg cells: Any?) {
            writer.write(cells.joinToString(",") { esc(it) })
            writer.write("\n")
        }
        fun blank() { writer.write("\n") }

        val rateSuffix = if (loan.rateFrequency == "PM") "per month" else "per annum"
        val lenderName = listOfNotNull(lender?.firstName?.takeIf { it.isNotBlank() }, lender?.surname?.takeIf { it.isNotBlank() })
            .joinToString(" ").ifBlank { "—" }
        val portfolio = loan.portfolio

        // ── Header ──────────────────────────────────────────────────────────
        row("Loan Statement")
        row("Generated", nowLabel)
        if (portfolio != null) row("Portfolio", portfolio.name)
        row("Loan Code", loan.loanCode)
        row("Status", loan.status)
        if (closureEvent != null) {
            row("Closure Reason", loan.closureReason ?: "—")
            row("Closed On", closureEvent.changedAt.toString())
        }
        row("Currency", currency)
        blank()

        // ── Lender ──────────────────────────────────────────────────────────
        row("# Lender")
        row("Name", lenderName)
        if (lender?.lenderCode != null) row("Code", lender.lenderCode!!)
        if (!lender?.email.isNullOrBlank()) row("Email", lender!!.email!!)
        if (!lender?.phone.isNullOrBlank()) row("Phone", lender!!.phone!!)
        blank()

        // ── Loan Terms ──────────────────────────────────────────────────────
        row("# Loan Terms")
        row("Principal", loan.principalAmount?.toPlainString() ?: "—")
        row("Interest Rate", "${loan.interestRate?.toPlainString() ?: "—"}% $rateSuffix")
        row("Interest Method", interestMethodLabel)
        row("Repayment Frequency", frequencyLabel)
        row("Principal Payment Type", principalPaymentTypeLabel)
        row("Tenor", tenorLabel)
        row("Disbursement Date", loan.disbursementDate?.toString() ?: "—")
        row("Maturity Date", loan.maturityDate?.toString() ?: "—")
        row("Periodic Payment", loan.monthlyRepayment?.toPlainString() ?: "—")
        row("Total Interest", loan.totalInterest?.toPlainString() ?: "—")
        row("Maturity Amount", loan.maturityAmount?.toPlainString() ?: "—")
        blank()

        // ── Position ────────────────────────────────────────────────────────
        row("# Position")
        row("As of", asOfDate)
        row("Total Paid", totalPaid)
        row("Outstanding Balance", outstanding)
        blank()

        // ── Repayment Schedule ──────────────────────────────────────────────
        row("# Repayment Schedule")
        row("Period", "Due Date", "Principal Due", "Interest Due", "Total Due", "Paid Amount", "Outstanding", "Status")
        for (s in scheduleRows) {
            row(
                s.periodNumber,
                s.dueDate ?: "",
                s.principalDue ?: "",
                s.interestDue ?: "",
                s.expectedAmount,
                s.actualAmountPaid ?: "",
                s.outstandingBalance,
                s.status,
            )
        }
        blank()

        // ── Payment Activity ────────────────────────────────────────────────
        // Includes ALL payments regardless of status — DISPUTED rows are part of the audit
        // trail even though they don't credit the schedule. The Status column makes this
        // explicit so the reader knows which payments counted.
        row("# Payment Activity")
        if (payments.isEmpty()) {
            row("No payments recorded.")
        } else {
            row("Date", "Amount", "Currency", "Method", "Reference", "Proof Attached", "Status")
            for (p in payments) {
                row(
                    p.paymentDate?.toString() ?: "",
                    p.amount?.toPlainString() ?: "",
                    p.currency ?: currency,
                    p.paymentMethod ?: "",
                    p.paymentReference ?: "",
                    if (!p.proofOfPaymentPath.isNullOrBlank()) "Yes" else "No",
                    p.status,
                )
            }
        }
        blank()

        // ── Footer ──────────────────────────────────────────────────────────
        row("Generated by RepayIntel · $nowLabel")

        writer.flush()
        val filename = "statement_${loan.loanCode}_${LocalDate.now()}.csv"
        return Pair(baos.toByteArray(), filename)
    }

    @Transactional
    fun closeLoan(
        id: UUID,
        tenantId: UUID,
        userId: UUID,
        reason: ClosureReason = ClosureReason.FULLY_REPAID,
        note: String? = null,
        refinancedByLoanId: UUID? = null,
    ): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.ACTIVE) {
            throw BadRequestException("Only ACTIVE loans can be closed")
        }

        // Validate refinance linkage — only meaningful with REFINANCED reason. We accept the
        // field on other reasons as a no-op rather than rejecting, so a buggy frontend doesn't
        // 400; but we only persist it for REFINANCED.
        if (refinancedByLoanId != null && reason == ClosureReason.REFINANCED) {
            val replacement = loanRepository.findByIdAndTenantId(refinancedByLoanId, tenantId)
                ?: throw BadRequestException("Replacement loan not found in this tenant")
            if (replacement.id == loan.id) {
                throw BadRequestException("A loan cannot be its own replacement")
            }
        }

        val fromStatus = loan.status.name
        loan.status = LoanStatus.CLOSED
        loan.closureReason = reason
        if (reason == ClosureReason.REFINANCED) {
            loan.refinancedByLoanId = refinancedByLoanId
        }
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, fromStatus, LoanStatus.CLOSED.name, userId, note ?: "Closed: ${reason.name.lowercase().replace('_', ' ')}")

        // Reconcile remaining schedule rows. Any non-PAID, non-WAIVED row is now meaningless —
        // mark them WAIVED so reminder dispatch and reporting stop seeing them as obligations.
        // FULLY_REPAID closures usually have all rows already PAID, but tolerate the edge case
        // where someone closes manually before the last row processed; for EARLY_SETTLEMENT and
        // REFINANCED there are typically several future rows to clean up.
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(saved.id!!)
        val toWaive = schedules.filter { it.status != RepaymentStatus.PAID && it.status != RepaymentStatus.WAIVED }
        if (toWaive.isNotEmpty()) {
            toWaive.forEach { it.status = RepaymentStatus.WAIVED }
            repaymentScheduleRepository.saveAll(toWaive)
        }

        // Auto-complete any open root-level tasks for this loan (one per category: document/repayment/custom).
        val parentTasks = taskRepository.findByLoanIdAndTenantIdAndParentTaskIdIsNull(saved.id!!, tenantId)
        val now = java.time.Instant.now()
        parentTasks.filter { it.status != TaskStatus.COMPLETED }.forEach { parentTask ->
            val oldStatus = parentTask.status
            parentTask.status = TaskStatus.COMPLETED
            parentTask.completedAt = now
            parentTask.completedBy = userId
            parentTask.closureReason = com.credilink.enums.TaskClosureReason.AUTO_LOAN_CLOSED
            taskRepository.save(parentTask)
            taskStatusHistoryService.recordStatusChange(parentTask, oldStatus, TaskStatus.COMPLETED, userId)
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Loan",
            entityId = saved.id,
            description = "Closed loan ${saved.loanCode}: ${reason.name.lowercase().replace('_', ' ')}${note?.let { " — $it" } ?: ""}"
        )

        saved.portfolio?.id?.let { pid ->
            notificationEventPublisher.publish(
                tenantId = tenantId,
                portfolioId = pid,
                eventType = NotificationEventType.LOAN_CLOSED,
                title = "Loan ${saved.loanCode} closed",
                message = "Status changed from $fromStatus to CLOSED — ${reason.name.lowercase().replace('_', ' ')}.",
                referenceType = "Loan",
                referenceId = saved.id,
                loanCreatedBy = saved.createdBy,
                loanAssignedTo = saved.assignedTo,
            )
        }

        val officerName = saved.assignedTo?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
    }

    /** Re-open a CLOSED loan: status → ACTIVE, closureReason cleared. */
    @Transactional
    fun reopenLoan(id: UUID, tenantId: UUID, userId: UUID, note: String? = null): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.CLOSED) {
            throw BadRequestException("Only CLOSED loans can be re-opened")
        }

        val previousReason = loan.closureReason
        loan.status = LoanStatus.ACTIVE
        loan.closureReason = null
        // Refinance link is no longer accurate once we reopen — clear it. If the user really
        // meant to keep the linkage, they'll re-close with the same replacement loan.
        loan.refinancedByLoanId = null
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, "CLOSED", LoanStatus.ACTIVE.name, userId, note ?: "Re-opened (was: ${previousReason?.name?.lowercase()?.replace('_', ' ') ?: "—"})")

        // Restore schedule rows that were WAIVED by the close cascade. We can't perfectly
        // distinguish "waived by close" from "waived for some other reason" without a provenance
        // column, so the rule is: rows with no payment recorded against them flip back to a
        // live state (PENDING/OVERDUE depending on due date); rows with payments stay PAID/PARTIAL.
        // Edge case acknowledged: a row genuinely waived before close (with no payment) will be
        // un-waived here. Acceptable trade-off — the alternative is a new column we don't need yet.
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(saved.id!!)
        val today = LocalDate.now()
        val toRestore = schedules.filter { it.status == RepaymentStatus.WAIVED }
        for (entry in toRestore) {
            val expected = entry.expectedAmount ?: java.math.BigDecimal.ZERO
            val paid = paymentRepository.findByRepaymentScheduleId(entry.id!!)
                .filter { it.status == com.credilink.enums.PaymentStatus.RECORDED || it.status == com.credilink.enums.PaymentStatus.VERIFIED }
                .fold(java.math.BigDecimal.ZERO) { acc, p -> acc.add(p.amount ?: java.math.BigDecimal.ZERO) }
            entry.status = when {
                paid >= expected && expected > java.math.BigDecimal.ZERO -> RepaymentStatus.PAID
                paid > java.math.BigDecimal.ZERO -> RepaymentStatus.PARTIAL
                entry.dueDate != null && today.isAfter(entry.dueDate) -> RepaymentStatus.OVERDUE
                else -> RepaymentStatus.PENDING
            }
        }
        if (toRestore.isNotEmpty()) {
            repaymentScheduleRepository.saveAll(toRestore)
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Loan",
            entityId = saved.id,
            description = "Re-opened loan ${saved.loanCode}${note?.let { " — $it" } ?: ""}"
        )

        notificationEventPublisher.publish(
            tenantId = tenantId,
            portfolioId = saved.portfolio?.id,
            eventType = NotificationEventType.LOAN_REOPENED,
            title = "Loan ${saved.loanCode} reopened",
            message = "Status changed from CLOSED to ACTIVE.",
            referenceType = "Loan",
            referenceId = saved.id,
            loanCreatedBy = saved.createdBy,
            loanAssignedTo = saved.assignedTo,
        )

        val officerName = saved.assignedTo?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
    }

    fun getLoanStatusHistory(loanId: UUID, tenantId: UUID): List<LoanStatusHistory> {
        // Tenant gate: confirm the loan belongs to the caller's tenant before exposing its
        // lifecycle audit trail. Without this, /api/v1/loans/{id}/status-history was a
        // UUID-iteration leak across tenants.
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        return loanStatusHistoryRepository.findByLoanIdOrderByChangedAtDesc(loanId)
    }

    // ── Helpers ──

    /** Create a WORKFLOW task for a loan transition */
    private fun createWorkflowTask(loan: Loan, tenantId: UUID, createdBy: UUID, title: String, description: String) {
        val task = Task().apply {
            this.tenantId = tenantId
            this.title = title
            this.description = description
            this.loanId = loan.id
            this.category = TaskCategory.WORKFLOW
            this.status = TaskStatus.OPEN
            this.priority = TaskPriority.HIGH
            // Unassigned — anyone with the right permission can pick it up
            this.assignedTo = null
        }
        taskRepository.save(task)
    }

    /** Complete all open WORKFLOW tasks for a loan */
    private fun completeWorkflowTasks(loanId: UUID, tenantId: UUID, completedBy: UUID) {
        val tasks = taskRepository.findByLoanIdAndTenantIdAndCategoryAndStatusIn(
            loanId, tenantId, TaskCategory.WORKFLOW,
            listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.PENDING)
        )
        for (task in tasks) {
            val oldStatus = task.status
            task.status = TaskStatus.COMPLETED
            task.completedAt = java.time.Instant.now()
            task.completedBy = completedBy
            taskRepository.save(task)
            taskStatusHistoryService.recordStatusChange(task, oldStatus, TaskStatus.COMPLETED, completedBy)
        }
    }

    private fun findAndValidateStatus(id: UUID, tenantId: UUID, expected: LoanStatus, errorMsg: String): Loan {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId) ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != expected) throw BadRequestException(errorMsg)
        return loan
    }

    private fun recordStatusChange(loanId: UUID, from: String, to: String, changedBy: UUID, reason: String?) {
        loanStatusHistoryRepository.save(LoanStatusHistory().apply {
            this.loanId = loanId
            this.fromStatus = from
            this.toStatus = to
            this.changedBy = changedBy
            this.reason = reason
        })
    }

    private fun auditLog(tenantId: UUID, userId: UUID, loan: Loan, description: String) {
        auditService.log(tenantId = tenantId, userId = userId, action = AuditAction.UPDATE, entityType = "Loan", entityId = loan.id, description = description)
    }

}
