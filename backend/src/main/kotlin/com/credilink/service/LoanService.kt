package com.credilink.service

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.response.*
import com.credilink.entity.Loan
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
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.tenant.PlanEnforcementService
import com.credilink.util.InterestCalculator
import com.credilink.permission.ResponseShaper
import com.credilink.util.LoanCodeGenerator
import org.springframework.data.domain.Pageable
import org.springframework.security.core.context.SecurityContextHolder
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
    private val investorRepository: InvestorRepository,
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
    private val taskStatusHistoryService: TaskStatusHistoryService
) {
    @Transactional(readOnly = true)
    fun getLoans(tenantId: UUID, search: String?, status: LoanStatus?, pageable: Pageable, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): Pair<List<LoanResponse>, PaginationInfo> {
        val spec = LoanSearchSpecification(tenantId, search, status).toSpec()
        val page = loanRepository.findAll(spec, pageable)

        // Resolve officer names in batch
        val officerIds = page.content.mapNotNull { it.assignedOfficerId }.distinct()
        val officerNames = if (officerIds.isNotEmpty()) {
            userRepository.findAllById(officerIds).associate { it.id!! to "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }
        } else emptyMap()

        return Pair(
            page.content.map { it.toResponse(officerNames[it.assignedOfficerId], masker) },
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
    fun createLoan(tenantId: UUID, request: CreateLoanRequest, createdBy: UUID): LoanResponse {
        planEnforcementService.checkCanCreateLoan(tenantId)

        val investorId = UUID.fromString(request.investorId)
        val investor = investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        val disbursementDate = LocalDate.parse(request.disbursementDate)
        val maturityDate = LocalDate.parse(request.maturityDate)

        if (disbursementDate.isBefore(LocalDate.now())) {
            throw BadRequestException("Disbursement date must not be in the past")
        }
        if (!maturityDate.isAfter(disbursementDate)) {
            throw BadRequestException("Maturity date must be after disbursement date")
        }
        if (maturityDate.isAfter(disbursementDate.plusYears(30))) {
            throw BadRequestException("Maturity date must not be more than 30 years from disbursement date")
        }

        val tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate).toInt()
        val tenorMonths = BigDecimal(tenorDays).divide(BigDecimal("30.44"), 2, java.math.RoundingMode.HALF_UP)

        // Convert percentage rate to decimal (e.g. 12.5% → 0.125)
        val annualRateDecimal = request.interestRate.divide(BigDecimal("100"), 10, java.math.RoundingMode.HALF_UP)

        // Calculate interest
        val calcResult = InterestCalculator.calculate(
            model = request.interestModel,
            principal = request.principalAmount,
            annualRate = annualRateDecimal,
            tenorMonths = tenorMonths,
            repaymentPeriods = request.repaymentPeriods
        )

        // Generate unique loan code
        var code = LoanCodeGenerator.generate(
            investor.firstName ?: throw IllegalStateException("Investor firstName is required for loan code generation"),
            investor.surname ?: throw IllegalStateException("Investor surname is required for loan code generation")
        )
        var counter = 1
        while (loanRepository.existsByLoanCodeAndTenantId(code, tenantId)) {
            code = "${code}${counter++}"
        }

        val loan = Loan().apply {
            this.tenantId = tenantId
            loanCode = code
            this.investor = investor
            interestModel = request.interestModel
            currency = request.currency
            proceeds = request.proceeds
            principalAmount = request.principalAmount
            interestRate = request.interestRate
            effectiveRate = calcResult.effectiveRate
            this.disbursementDate = disbursementDate
            this.maturityDate = maturityDate
            repaymentPeriods = request.repaymentPeriods
            this.tenorMonths = tenorMonths
            this.tenorDays = tenorDays
            totalInterest = calcResult.totalInterest
            this.maturityAmount = calcResult.maturityAmount
            monthlyRepayment = calcResult.monthlyRepayment
            status = LoanStatus.DRAFT
            assetClass = request.assetClass
            exchangeRateAtDisburse = request.exchangeRateAtDisburse
            notes = request.notes
            assignedOfficerId = request.assignedOfficerId?.let { UUID.fromString(it) }
            this.createdBy = createdBy
        }

        val savedLoan = loanRepository.save(loan)

        auditService.log(
            tenantId = tenantId,
            userId = createdBy,
            action = AuditAction.CREATE,
            entityType = "Loan",
            entityId = savedLoan.id,
            description = "Created loan: ${savedLoan.loanCode} for investor ${investor.firstName} ${investor.surname}"
        )

        return savedLoan.toResponse()
    }

    @Transactional
    fun activateLoan(id: UUID, tenantId: UUID): LoanResponse {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        if (loan.status != LoanStatus.DRAFT) {
            throw BadRequestException("Only DRAFT loans can be activated")
        }

        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val currentUser = SecurityContextHolder.getContext().authentication?.principal as? CustomUserDetails

        return when (tenant.agreementMode) {
            "TEMPLATE", "UPLOAD" -> {
                // Move to AWAITING_AGREEMENT — loan cannot go ACTIVE until signed doc is uploaded
                loan.status = LoanStatus.AWAITING_AGREEMENT
                loan.documentState = if (tenant.agreementMode == "TEMPLATE") "DRAFT_GENERATED" else "AWAITING_SIGNED_DOC"
                val savedLoan = loanRepository.save(loan)

                // For TEMPLATE mode, generate the pre-filled agreement document
                if (tenant.agreementMode == "TEMPLATE") {
                    agreementGenerationService.generateForLoan(savedLoan, tenant)
                }

                if (currentUser != null) {
                    auditService.log(
                        tenantId = tenantId,
                        userId = currentUser.id,
                        action = AuditAction.UPDATE,
                        entityType = "Loan",
                        entityId = savedLoan.id,
                        description = "Loan moved to awaiting agreement: ${savedLoan.loanCode} (agreement mode: ${tenant.agreementMode})"
                    )
                }

                savedLoan.toResponse()
            }
            else -> {
                // NONE mode — activate directly
                loan.documentState = "NOT_REQUIRED"
                performActivation(loan, tenantId, currentUser)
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
        val currentUser = SecurityContextHolder.getContext().authentication?.principal as? CustomUserDetails

        return performActivation(loan, tenantId, currentUser)
    }

    private fun performActivation(loan: Loan, tenantId: UUID, currentUser: CustomUserDetails?): LoanResponse {
        loan.status = LoanStatus.ACTIVE
        val savedLoan = loanRepository.save(loan)

        // Generate repayment schedule
        repaymentService.generateSchedule(savedLoan)

        // Auto-create repayment tasks for each schedule entry
        if (currentUser != null) {
            createRepaymentTasks(savedLoan, currentUser.id)
        }

        if (currentUser != null) {
            auditService.log(
                tenantId = tenantId,
                userId = currentUser.id,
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
    fun getInvestorLoans(investorId: UUID, tenantId: UUID): List<LoanResponse> {
        return loanRepository.findByInvestorIdAndTenantId(investorId, tenantId)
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

        val officerName = saved.assignedOfficerId?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
    }

    @Transactional(readOnly = true)
    fun generateStatement(id: UUID, tenantId: UUID): Pair<ByteArray, String> {
        val loan = loanRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val investor = loan.investor
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loan.id!!)

        val baos = ByteArrayOutputStream()
        val writer = OutputStreamWriter(baos)

        writer.write("Loan Statement\n")
        writer.write("Loan Code,${loan.loanCode}\n")
        writer.write("Investor,${investor?.firstName ?: "N/A"}\n")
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
        writer.write("Period,Due Date,Expected Amount,Actual Paid,Status,Variance\n")

        for (s in schedules) {
            writer.write("${s.periodNumber},${s.dueDate},${s.expectedAmount ?: "0"},${s.actualAmountPaid ?: "0"},${s.status},${s.variance ?: "0"}\n")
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

        val officerName = saved.assignedOfficerId?.let {
            userRepository.findById(it).orElse(null)?.let { u -> "${u.firstName ?: ""} ${u.lastName ?: ""}".trim() }
        }
        return saved.toResponse(officerName)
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
            assignedTo = loan.assignedOfficerId ?: createdBy
            assignedBy = createdBy
            loanId = loan.id
            priority = TaskPriority.MEDIUM
            status = TaskStatus.OPEN
            assignedGroupId = loan.assignedGroupId
        }
        val savedParent = taskRepository.save(parentTask)

        // Create sub-tasks for each repayment schedule
        for (schedule in schedules) {
            val isDueSoon = schedule.dueDate?.let { !it.isAfter(today.plusDays(reminderDays)) } ?: false
            val task = Task().apply {
                tenantId = loan.tenantId
                title = "Process repayment for ${loan.loanCode} - Period ${schedule.periodNumber}"
                description = "Process repayment of ${schedule.expectedAmount} due on ${schedule.dueDate} for loan ${loan.loanCode}"
                assignedTo = loan.assignedOfficerId ?: createdBy
                assignedBy = createdBy
                loanId = loan.id
                dueDate = schedule.dueDate
                priority = TaskPriority.MEDIUM
                status = if (isDueSoon) TaskStatus.OPEN else TaskStatus.PENDING
                assignedGroupId = loan.assignedGroupId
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
