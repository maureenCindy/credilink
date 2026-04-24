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
) {
    @Transactional(readOnly = true)
    fun getLoans(tenantId: UUID, search: String?, status: LoanStatus?, pageable: Pageable, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS, portfolioId: UUID? = null): Pair<List<LoanResponse>, PaginationInfo> {
        val spec = LoanSearchSpecification(tenantId, search, status, portfolioId = portfolioId).toSpec()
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
    fun getStatusCounts(tenantId: UUID): Map<String, Long> {
        return LoanStatus.entries.associate { status ->
            status.name to loanRepository.countByTenantIdAndStatus(tenantId, status)
        }
    }

    @Transactional(readOnly = true)
    fun getLoan(id: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        return loan.toResponse(masker = masker)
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
            status = LoanStatus.DRAFT
            notes = request.notes
            assignedRole = request.assignedRole
            assignedTo = request.assignedOfficerId?.let { UUID.fromString(it) }
            this.createdBy = createdBy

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

        return savedLoan.toResponse()
    }

    @Transactional
    fun activateLoan(id: UUID, tenantId: UUID, activateRequest: ActivateLoanRequest? = null): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can be activated")
        }

        val portfolioId = loan.portfolio?.id
        val auth = try { AuthContext.current() } catch (_: IllegalStateException) { null }

        // Set dates from request or defaults
        val disbursementDate = if (activateRequest?.disbursementDate != null)
            LocalDate.parse(activateRequest.disbursementDate) else LocalDate.now()
        val maturityDate = if (activateRequest?.maturityDate != null)
            LocalDate.parse(activateRequest.maturityDate)
        else disbursementDate.plusMonths(loan.repaymentPeriods?.toLong() ?: 12)

        if (!maturityDate.isAfter(disbursementDate)) {
            throw BadRequestException("Maturity date must be after disbursement date")
        }

        // Calculate tenor and interest with real dates
        loan.disbursementDate = disbursementDate
        loan.maturityDate = maturityDate
        val tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate).toInt()
        val tenorMonths = BigDecimal(tenorDays).divide(BigDecimal("30.44"), 2, java.math.RoundingMode.HALF_UP)
        loan.tenorDays = tenorDays
        loan.tenorMonths = tenorMonths

        // Calculate interest — legacy path only (product-based loans defer to performActivation)
        if (loan.loanProduct == null) {
            val annualRateDecimal = loan.interestRate!!.divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)
            @Suppress("DEPRECATION")
            val calcResult = InterestCalculator.calculate(
                model = loan.interestModel!!,
                principal = loan.principalAmount!!,
                annualRate = annualRateDecimal,
                tenorMonths = tenorMonths,
                repaymentPeriods = loan.repaymentPeriods!!
            )
            loan.effectiveRate = calcResult.effectiveRate
            loan.totalInterest = calcResult.totalInterest
            loan.maturityAmount = calcResult.maturityAmount
            loan.monthlyRepayment = calcResult.monthlyRepayment
        }

        // Complete current workflow tasks
        if (auth != null) completeWorkflowTasks(loan.id!!, tenantId, auth.userId)

        val agreementMode = loan.portfolio?.agreementMode ?: "NONE"

        // Check agreement requirement — block activation if agreement needed but not signed
        if (agreementMode != "NONE") {
            val hasAgreement = loanDocumentRepository.existsByLoanIdAndDocumentType(loan.id!!, LoanDocumentType.AGREEMENT)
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

        val hasAgreement = loanDocumentRepository.existsByLoanIdAndDocumentType(loan.id!!, LoanDocumentType.AGREEMENT)
        if (!hasAgreement) {
            throw BadRequestException("A signed agreement document must be uploaded first")
        }

        loan.documentState = "SIGNED"
        val saved = loanRepository.save(loan)
        return saved.toResponse()
    }

    private fun performActivation(loan: Loan, tenantId: UUID, auth: AuthContext?): LoanResponse {
        val fromStatus = loan.status?.name ?: "DRAFT"
        loan.status = LoanStatus.ACTIVE
        val savedLoan = loanRepository.save(loan)
        if (auth != null) recordStatusChange(savedLoan.id!!, fromStatus, LoanStatus.ACTIVE.name, auth.userId, "Activated")

        // Generate repayment schedule — dual path
        if (savedLoan.loanProduct != null && savedLoan.repaymentModelSnapshot != null) {
            // Product-based: use new engine
            val snapshot = savedLoan.repaymentModelSnapshot!!
            val interestSnapshot = savedLoan.interestModelSnapshot!!
            val annualRate = savedLoan.interestRate!!.divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)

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

            savedLoan.effectiveRate = output.effectiveRate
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

        return savedLoan.toResponse()
    }

    @Transactional
    fun deleteLoan(id: UUID, tenantId: UUID, deletedBy: UUID) {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can be deleted")
        }

        loanRepository.delete(loan)

        auditService.log(
            tenantId = tenantId,
            userId = deletedBy,
            action = AuditAction.DELETE,
            entityType = "Loan",
            entityId = id,
            description = "Deleted draft loan: ${loan.loanCode}"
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
    fun generateStatement(id: UUID, tenantId: UUID): Pair<ByteArray, String> {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val lender = loan.lender
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loan.id!!)

        val baos = ByteArrayOutputStream()
        val writer = OutputStreamWriter(baos)

        writer.write("Loan Statement\n")
        writer.write("Loan Code,${loan.loanCode}\n")
        writer.write("Lender,${lender?.firstName ?: "N/A"}\n")
        writer.write("Status,${loan.status}\n")
        writer.write("Principal,${loan.principalAmount}\n")
        writer.write("Interest Rate,${loan.interestRate}%\n")
        writer.write("Interest Model,${loan.interestModel}\n")
        writer.write("Disbursement Date,${loan.disbursementDate}\n")
        writer.write("Maturity Date,${loan.maturityDate}\n")
        writer.write("Maturity Amount,${loan.maturityAmount ?: "N/A"}\n")
        writer.write("Total Interest,${loan.totalInterest ?: "N/A"}\n")
        writer.write("\n")
        writer.write("Repayment Schedule\n")
        writer.write("Period,Due Date,Expected Amount,Status\n")

        for (s in schedules) {
            writer.write("${s.periodNumber},${s.dueDate},${s.expectedAmount ?: "0"},${s.status}\n")
        }

        writer.flush()
        val filename = "statement_${loan.loanCode}_${LocalDate.now()}.csv"
        return Pair(baos.toByteArray(), filename)
    }

    @Transactional
    fun closeLoan(id: UUID, tenantId: UUID, userId: UUID, reason: ClosureReason = ClosureReason.MATURED): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.ACTIVE) {
            throw BadRequestException("Only ACTIVE loans can be closed")
        }

        loan.status = LoanStatus.CLOSED
        loan.closureReason = reason
        val saved = loanRepository.save(loan)

        // Auto-complete parent task
        val parentTask = taskRepository.findByLoanIdAndTenantIdAndParentTaskIdIsNull(saved.id!!, tenantId)
        if (parentTask != null && parentTask.status != TaskStatus.COMPLETED) {
            val oldParentStatus = parentTask.status
            parentTask.status = TaskStatus.COMPLETED
            parentTask.completedAt = java.time.Instant.now()
            parentTask.completedBy = userId
            taskRepository.save(parentTask)
            taskStatusHistoryService.recordStatusChange(parentTask, oldParentStatus, TaskStatus.COMPLETED, userId)
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Loan",
            entityId = saved.id,
            description = "Closed loan ${saved.loanCode}"
        )

        val officerName = saved.assignedTo?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
    }

    fun getLoanStatusHistory(loanId: UUID): List<LoanStatusHistory> {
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
            this.assignedBy = createdBy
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
