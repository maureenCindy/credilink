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
import com.credilink.tenant.PlanEnforcementService
import com.credilink.util.InterestCalculator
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
    private val lifecycleStageService: LifecycleStageService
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

        // Create loan as DRAFT — no dates, no schedule yet
        val loan = Loan().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            loanCode = code
            this.lender = lender
            interestModel = request.interestModel
            currency = request.currency
            proceeds = request.proceeds
            principalAmount = request.principalAmount
            interestRate = request.interestRate
            repaymentPeriods = request.repaymentPeriods
            status = LoanStatus.DRAFT
            notes = request.notes
            assignedTo = request.assignedOfficerId?.let { UUID.fromString(it) }
            this.createdBy = createdBy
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

        val annualRateDecimal = loan.interestRate!!.divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)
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

        // Complete current workflow tasks
        if (auth != null) completeWorkflowTasks(loan.id!!, tenantId, auth.userId)

        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val agreementMode = loan.portfolio?.agreementMode ?: "NONE"

        // Check if AWAITING_AGREEMENT stage is enabled and agreement is needed
        val awaitingEnabled = portfolioId != null && lifecycleStageService.isStageEnabled(portfolioId, "AWAITING_AGREEMENT")

        return when {
            awaitingEnabled && (agreementMode == "TEMPLATE" || agreementMode == "UPLOAD") -> {
                val fromStatus = loan.status.name
                loan.status = LoanStatus.AWAITING_AGREEMENT
                loan.documentState = if (agreementMode == "TEMPLATE") "DRAFT_GENERATED" else "AWAITING_SIGNED_DOC"
                val savedLoan = loanRepository.save(loan)
                if (auth != null) recordStatusChange(savedLoan.id!!, fromStatus, LoanStatus.AWAITING_AGREEMENT.name, auth.userId, null)

                if (agreementMode == "TEMPLATE") {
                    agreementGenerationService.generateForLoan(savedLoan, tenant)
                }
                auditLog(tenantId, auth?.userId ?: loan.createdBy!!, savedLoan,
                    "Loan moved to awaiting agreement: ${savedLoan.loanCode}")

                createWorkflowTask(savedLoan, tenantId, auth?.userId ?: loan.createdBy!!,
                    "Upload signed agreement for ${savedLoan.loanCode}",
                    "Upload the signed loan agreement document to proceed with activation.")

                savedLoan.toResponse()
            }
            else -> {
                loan.documentState = "NOT_REQUIRED"
                performActivation(loan, tenantId, auth)
            }
        }
    }

    @Transactional
    fun confirmAgreement(id: UUID, tenantId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.AWAITING_AGREEMENT) {
            throw BadRequestException("Loan is not awaiting agreement confirmation")
        }

        // Verify a signed AGREEMENT document has been uploaded
        val hasAgreement = loanDocumentRepository.existsByLoanIdAndDocumentType(loan.id!!, LoanDocumentType.AGREEMENT)
        if (!hasAgreement) {
            throw BadRequestException("A signed agreement document must be uploaded before activation")
        }

        loan.documentState = "SIGNED_DOC_UPLOADED"
        val auth = try { AuthContext.current() } catch (_: IllegalStateException) { null }

        return performActivation(loan, tenantId, auth)
    }

    private fun performActivation(loan: Loan, tenantId: UUID, auth: AuthContext?): LoanResponse {
        val fromStatus = loan.status?.name ?: "DRAFT"
        loan.status = LoanStatus.ACTIVE
        val savedLoan = loanRepository.save(loan)
        if (auth != null) recordStatusChange(savedLoan.id!!, fromStatus, LoanStatus.ACTIVE.name, auth.userId, "Activated")

        // Generate repayment schedule
        repaymentService.generateSchedule(savedLoan)

        // Auto-create repayment tasks for each schedule entry
        if (auth != null) {
            createRepaymentTasks(savedLoan, auth.userId)
        }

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

        if (loan.status != LoanStatus.DRAFT && loan.status != LoanStatus.AWAITING_AGREEMENT) {
            throw BadRequestException("Only DRAFT or AWAITING_AGREEMENT loans can be deleted")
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
    fun closeLoan(id: UUID, tenantId: UUID, userId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.MATURED && loan.status != LoanStatus.ACTIVE) {
            throw BadRequestException("Only ACTIVE or MATURED loans can be closed")
        }

        loan.status = LoanStatus.CLOSED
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

    // ── Granular lifecycle transitions ──

    @Transactional
    fun submitForApproval(id: UUID, tenantId: UUID, userId: UUID): LoanResponse {
        val loan = findAndValidateStatus(id, tenantId, LoanStatus.DRAFT, "Only DRAFT loans can be submitted for approval")
        val portfolioId = loan.portfolio?.id

        // Check if PENDING_APPROVAL stage is enabled
        if (portfolioId == null || !lifecycleStageService.isStageEnabled(portfolioId, "PENDING_APPROVAL")) {
            throw BadRequestException("Approval stage is not enabled for this portfolio. Use Activate instead.")
        }

        val from = loan.status.name
        loan.status = LoanStatus.PENDING_APPROVAL
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, from, LoanStatus.PENDING_APPROVAL.name, userId, null)
        auditLog(tenantId, userId, saved, "Submitted loan ${saved.loanCode} for approval")

        completeWorkflowTasks(saved.id!!, tenantId, userId)
        createWorkflowTask(saved, tenantId, userId,
            "Review loan ${saved.loanCode} — approve or reject",
            "This loan has been submitted for approval. Review the terms and approve or reject.")

        return saved.toResponse()
    }

    @Transactional
    fun approveLoan(id: UUID, tenantId: UUID, userId: UUID): LoanResponse {
        val loan = findAndValidateStatus(id, tenantId, LoanStatus.PENDING_APPROVAL, "Only PENDING_APPROVAL loans can be approved")
        val from = loan.status.name
        val portfolioId = loan.portfolio?.id
        val agreementMode = loan.portfolio?.agreementMode ?: "NONE"

        completeWorkflowTasks(loan.id!!, tenantId, userId)

        val awaitingEnabled = portfolioId != null && lifecycleStageService.isStageEnabled(portfolioId, "AWAITING_AGREEMENT")

        return if (agreementMode == "NONE" || !awaitingEnabled) {
            loan.documentState = "NOT_REQUIRED"
            // Need dates for activation — use defaults
            if (loan.disbursementDate == null) loan.disbursementDate = LocalDate.now()
            if (loan.maturityDate == null) loan.maturityDate = loan.disbursementDate!!.plusMonths(loan.repaymentPeriods?.toLong() ?: 12)
            calculateLoanFields(loan)
            val result = performActivation(loan, tenantId, try { AuthContext.current() } catch (_: Exception) { null })
            recordStatusChange(loan.id!!, from, LoanStatus.ACTIVE.name, userId, "Approved and activated")
            result
        } else {
            loan.status = LoanStatus.AWAITING_AGREEMENT
            loan.documentState = if (agreementMode == "TEMPLATE") "DRAFT_GENERATED" else "AWAITING_SIGNED_DOC"
            val saved = loanRepository.save(loan)
            if (agreementMode == "TEMPLATE") {
                agreementGenerationService.generateForLoan(saved, tenantRepository.findById(tenantId).orElseThrow())
            }
            recordStatusChange(saved.id!!, from, LoanStatus.AWAITING_AGREEMENT.name, userId, "Approved — awaiting agreement")
            auditLog(tenantId, userId, saved, "Approved loan ${saved.loanCode} — awaiting agreement")

            createWorkflowTask(saved, tenantId, userId,
                "Upload signed agreement for ${saved.loanCode}",
                "Loan approved. Upload the signed agreement document to proceed with activation.")

            saved.toResponse()
        }
    }

    @Transactional
    fun rejectLoan(id: UUID, tenantId: UUID, userId: UUID, reason: String?): LoanResponse {
        val loan = findAndValidateStatus(id, tenantId, LoanStatus.PENDING_APPROVAL, "Only PENDING_APPROVAL loans can be rejected")
        val from = loan.status.name
        loan.status = LoanStatus.DRAFT
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, from, LoanStatus.DRAFT.name, userId, reason ?: "Rejected")
        auditLog(tenantId, userId, saved, "Rejected loan ${saved.loanCode}: ${reason ?: "No reason provided"}")

        completeWorkflowTasks(saved.id!!, tenantId, userId)
        createWorkflowTask(saved, tenantId, userId,
            "Revise and resubmit loan ${saved.loanCode}",
            "Loan was rejected: ${reason ?: "No reason provided"}. Revise terms and resubmit.")

        return saved.toResponse()
    }

    @Transactional
    fun markDefaulted(id: UUID, tenantId: UUID, userId: UUID, reason: String?): LoanResponse {
        val loan = findAndValidateStatus(id, tenantId, LoanStatus.ACTIVE, "Only ACTIVE loans can be marked as defaulted")
        val portfolioId = loan.portfolio?.id
        if (portfolioId != null && !lifecycleStageService.isStageEnabled(portfolioId, "DEFAULTED")) {
            throw BadRequestException("Defaulted stage is not enabled for this portfolio")
        }
        val from = loan.status.name
        loan.status = LoanStatus.DEFAULTED
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, from, LoanStatus.DEFAULTED.name, userId, reason)
        auditLog(tenantId, userId, saved, "Marked loan ${saved.loanCode} as defaulted: ${reason ?: ""}")
        return saved.toResponse()
    }

    @Transactional
    fun markRestructured(id: UUID, tenantId: UUID, userId: UUID, reason: String?): LoanResponse {
        val loan = findAndValidateStatus(id, tenantId, LoanStatus.ACTIVE, "Only ACTIVE loans can be restructured")
        val portfolioId = loan.portfolio?.id
        if (portfolioId != null && !lifecycleStageService.isStageEnabled(portfolioId, "RESTRUCTURED")) {
            throw BadRequestException("Restructured stage is not enabled for this portfolio")
        }
        val from = loan.status.name
        loan.status = LoanStatus.RESTRUCTURED
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, from, LoanStatus.RESTRUCTURED.name, userId, reason)
        auditLog(tenantId, userId, saved, "Restructured loan ${saved.loanCode}: ${reason ?: ""}")
        return saved.toResponse()
    }

    @Transactional
    fun writeOff(id: UUID, tenantId: UUID, userId: UUID, reason: String?): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId) ?: throw ResourceNotFoundException("Loan not found")
        if (loan.status != LoanStatus.DEFAULTED) throw BadRequestException("Only DEFAULTED loans can be written off")
        val portfolioId = loan.portfolio?.id
        if (portfolioId != null && !lifecycleStageService.isStageEnabled(portfolioId, "WRITTEN_OFF")) {
            throw BadRequestException("Write-off stage is not enabled for this portfolio")
        }
        val from = loan.status.name
        loan.status = LoanStatus.WRITTEN_OFF
        val saved = loanRepository.save(loan)
        recordStatusChange(saved.id!!, from, LoanStatus.WRITTEN_OFF.name, userId, reason)
        auditLog(tenantId, userId, saved, "Wrote off loan ${saved.loanCode}: ${reason ?: ""}")
        return saved.toResponse()
    }

    fun getLoanStatusHistory(loanId: UUID): List<LoanStatusHistory> {
        return loanStatusHistoryRepository.findByLoanIdOrderByChangedAtDesc(loanId)
    }

    // ── Helpers ──

    /** Calculate tenor and interest fields from dates — called at activation */
    private fun calculateLoanFields(loan: Loan) {
        val disbDate = loan.disbursementDate ?: return
        val matDate = loan.maturityDate ?: return
        val tenorDays = ChronoUnit.DAYS.between(disbDate, matDate).toInt()
        val tenorMonths = BigDecimal(tenorDays).divide(BigDecimal("30.44"), 2, java.math.RoundingMode.HALF_UP)
        loan.tenorDays = tenorDays
        loan.tenorMonths = tenorMonths
        val annualRateDecimal = loan.interestRate!!.divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)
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

    private fun createRepaymentTasks(loan: Loan, createdBy: UUID) {
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loan.id!!)
        if (schedules.isEmpty()) return

        val tenantIdValue = loan.tenantId ?: throw IllegalStateException("Loan tenantId must not be null")
        val tenant = tenantRepository.findById(tenantIdValue).orElse(null)
        val reminderDays = tenant?.taskReminderDaysBefore?.toLong() ?: 3L
        val today = LocalDate.now()

        // Create parent task
        val parentTask = Task().apply {
            tenantId = loan.tenantId
            title = "Manage loan ${loan.loanCode}"
            description = "Parent task for all repayment tasks of loan ${loan.loanCode}"
            assignedTo = loan.assignedTo ?: createdBy
            assignedBy = createdBy
            loanId = loan.id
            priority = TaskPriority.MEDIUM
            status = TaskStatus.OPEN
            assignedGroupId = null
        }
        val savedParent = taskRepository.save(parentTask)

        // Create sub-tasks for each repayment schedule
        for (schedule in schedules) {
            val isDueSoon = schedule.dueDate?.let { !it.isAfter(today.plusDays(reminderDays)) } ?: false
            val task = Task().apply {
                tenantId = loan.tenantId
                title = "Process repayment for ${loan.loanCode} - Period ${schedule.periodNumber}"
                description = "Process repayment of ${schedule.expectedAmount} due on ${schedule.dueDate} for loan ${loan.loanCode}"
                assignedTo = loan.assignedTo ?: createdBy
                assignedBy = createdBy
                loanId = loan.id
                dueDate = schedule.dueDate
                priority = TaskPriority.MEDIUM
                status = if (isDueSoon) TaskStatus.OPEN else TaskStatus.PENDING
                assignedGroupId = null
                parentTaskId = savedParent.id
                category = TaskCategory.REPAYMENT
            }
            val savedTask = taskRepository.save(task)

            // Only create reminder for OPEN tasks (not PENDING — scheduler will handle those)
            if (savedTask.dueDate != null && savedTask.status == TaskStatus.OPEN) {
                taskService.createTaskReminder(savedTask, tenantIdValue)
            }
        }
    }
}
