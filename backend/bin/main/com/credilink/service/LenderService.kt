package com.credilink.service

import com.credilink.dto.request.CreateLenderRequest
import com.credilink.dto.request.UpdateLenderRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.dto.response.PaginationInfo
import com.credilink.entity.Lender
import com.credilink.entity.LenderPaymentMethod
import com.credilink.entity.NextOfKin
import com.credilink.enums.AuditAction
import com.credilink.enums.LenderStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LenderPaymentMethodRepository
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.NextOfKinRepository
import com.credilink.repository.PaymentRepository
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.iam.AuthContext
import com.credilink.specification.LenderSearchSpecification
import com.credilink.tenant.PlanEnforcementService
import com.credilink.permission.ResponseShaper
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LenderService(
    private val lenderRepository: LenderRepository,
    private val nextOfKinRepository: NextOfKinRepository,
    private val paymentMethodRepository: LenderPaymentMethodRepository,
    private val paymentInstructionRepository: com.credilink.repository.LenderPaymentInstructionRepository,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val loanRepository: LoanRepository,
    private val paymentRepository: PaymentRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val planEnforcementService: PlanEnforcementService,
    private val auditService: AuditService
) {
    @Transactional(readOnly = true)
    fun getStatusCounts(tenantId: UUID): Map<String, Long> {
        return LenderStatus.entries.associate { status ->
            status.name to lenderRepository.countByTenantIdAndStatus(tenantId, status)
        } + ("ALL" to lenderRepository.countByTenantId(tenantId))
    }

    @Transactional(readOnly = true)
    fun getLenders(
        tenantId: UUID,
        search: String?,
        status: LenderStatus?,
        pageable: Pageable,
        masker: ResponseShaper = ResponseShaper.OWNER_BYPASS,
        portfolioId: UUID? = null
    ): Pair<List<LenderResponse>, PaginationInfo> {
        val spec = LenderSearchSpecification(tenantId, search, status, portfolioId = portfolioId).toSpec()
        val page = lenderRepository.findAll(spec, pageable)
        return Pair(
            page.content.map { it.toResponse(masker) },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    @Transactional(readOnly = true)
    fun getLender(id: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): LenderResponse {
        val lender = lenderRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")
        return lender.toResponse(masker)
    }

    @Transactional
    fun createLender(tenantId: UUID, request: CreateLenderRequest, createdBy: UUID, portfolioId: UUID? = null): LenderResponse {
        planEnforcementService.checkCanCreateLender(tenantId)

        var code = com.credilink.util.LenderCodeGenerator.generate(request.firstName, request.surname)
        var counter = 1
        while (lenderRepository.existsByLenderCodeAndTenantId(code, tenantId)) {
            code = "${code}${counter++}"
        }

        val portfolio = portfolioId?.let { portfolioRepository.findById(it).orElse(null) }

        val lender = Lender().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            lenderCode = code
            lenderType = request.lenderType
            surname = request.surname
            firstName = request.firstName
            companyName = request.companyName
            idNumber = request.idNumber
            email = request.email
            phone = request.phone
            address = request.address
            this.createdBy = createdBy
        }
        val savedLender = lenderRepository.save(lender)

        // Eagerly create the payment-instruction parent only if reference or notes were provided.
        // Otherwise leave it null and let the lazy-on-first-edit path handle it later.
        val ref = request.paymentInstructionReference?.takeIf { it.isNotBlank() }?.trim()
        val notes = request.paymentInstructionNotes?.takeIf { it.isNotBlank() }?.trim()
        if (ref != null || notes != null) {
            val instruction = com.credilink.entity.LenderPaymentInstruction().apply {
                this.tenantId = tenantId
                this.lenderId = savedLender.id
                this.reference = ref
                this.notes = notes
            }
            paymentInstructionRepository.save(instruction)
        }

        // Create next of kin (optional)
        if (request.nextOfKin != null) {
            val nok = NextOfKin().apply {
                this.tenantId = tenantId
                this.lender = savedLender
                fullName = request.nextOfKin.fullName
                relationship = request.nextOfKin.relationship
                this.phone = request.nextOfKin.phone
                this.email = request.nextOfKin.email
                this.physicalAddress = request.nextOfKin.physicalAddress
            }
            nextOfKinRepository.save(nok)
        }

        // Create payment methods
        val paymentMethods = request.paymentMethods
        paymentMethods?.forEachIndexed { index, pm ->
            val method = LenderPaymentMethod().apply {
                this.tenantId = tenantId
                this.lenderId = savedLender.id
                this.method = pm.method
                this.label = pm.label
                this.accountName = pm.accountName
                this.accountNumber = pm.accountNumber
                this.bankName = pm.bankName
                this.branchCode = pm.branchCode
                this.mobileProvider = pm.mobileProvider
                this.currency = pm.currency
                this.isDefault = pm.isDefault || (index == 0 && paymentMethods.none { it.isDefault })
            }
            paymentMethodRepository.save(method)
        }

        auditService.log(
            tenantId = tenantId,
            userId = createdBy,
            action = AuditAction.CREATE,
            entityType = "Lender",
            entityId = savedLender.id,
            description = "Created lender: ${savedLender.firstName} ${savedLender.surname} (${savedLender.lenderCode})"
        )

        return savedLender.toResponse()
    }

    @Transactional
    fun updateLender(id: UUID, tenantId: UUID, request: UpdateLenderRequest): LenderResponse {
        val lender = lenderRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        request.firstName?.let { lender.firstName = it }
        request.surname?.let { lender.surname = it }
        request.companyName?.let { lender.companyName = it }
        request.email?.let { lender.email = it }
        request.phone?.let { lender.phone = it }
        request.address?.let { lender.address = it }
        request.idNumber?.let { lender.idNumber = it }

        val saved = lenderRepository.save(lender)

        try {
            val auth = AuthContext.current()
            auditService.log(
                tenantId = tenantId,
                userId = auth.userId,
                action = AuditAction.UPDATE,
                entityType = "Lender",
                entityId = saved.id,
                description = "Updated lender: ${saved.firstName} ${saved.surname} (${saved.lenderCode})"
            )
        } catch (_: IllegalStateException) { /* no auth context available */ }

        return saved.toResponse()
    }

    @Transactional
    fun batchUpdateStatus(tenantId: UUID, ids: List<UUID>, status: LenderStatus, remarks: String?, userId: UUID): Int {
        val lenders = lenderRepository.findAllByIdInAndTenantId(ids, tenantId)
        lenders.forEach { it.status = status }
        lenderRepository.saveAll(lenders)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Lender",
            entityId = null,
            description = "Batch updated ${lenders.size} lender(s) status to $status${if (!remarks.isNullOrBlank()) " — $remarks" else ""}"
        )

        return lenders.size
    }

    @Transactional
    fun deleteLender(id: UUID, tenantId: UUID, userId: UUID) {
        val lender = lenderRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        // Prevent deletion if lender has loans
        val loanCount = loanRepository.findByLenderIdAndTenantId(id, tenantId).size
        if (loanCount > 0) {
            throw com.credilink.exception.BadRequestException(
                "Cannot delete a lender with $loanCount active loan${if (loanCount > 1) "s" else ""}. Archive or reassign the loans first."
            )
        }

        // Soft delete
        lender.deletedAt = java.time.Instant.now()
        lenderRepository.save(lender)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "Lender",
            entityId = id,
            description = "Deleted lender: ${lender.firstName} ${lender.surname} (${lender.lenderCode})"
        )
    }

    @Transactional
    fun batchDeleteLenders(tenantId: UUID, ids: List<UUID>, userId: UUID): Int {
        val lenders = lenderRepository.findAllByIdInAndTenantId(ids, tenantId)
        lenderRepository.deleteAll(lenders)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "Lender",
            entityId = null,
            description = "Batch deleted ${lenders.size} lender(s)"
        )

        return lenders.size
    }

    @Transactional(readOnly = true)
    fun getNextOfKin(lenderId: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse {
        val nok = nextOfKinRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Next of kin not found")
        return nok.toResponse(masker)
    }

    @Transactional(readOnly = true)
    fun getNextOfKinOrNull(lenderId: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse? {
        val nok = nextOfKinRepository.findByLenderIdAndTenantId(lenderId, tenantId) ?: return null
        return nok.toResponse(masker)
    }

    @Transactional
    fun updateNextOfKin(lenderId: UUID, tenantId: UUID, request: UpdateNextOfKinRequest): NextOfKinResponse {
        // Tenant-scoped lender lookup — was previously findById(lenderId), allowing a caller
        // to point at a foreign tenant's lender by guessing its UUID.
        val lender = lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        val nok = nextOfKinRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            ?: NextOfKin().apply {
                this.tenantId = lender.tenantId
                this.lender = lender
            }

        nok.fullName = request.fullName
        nok.relationship = request.relationship
        nok.phone = request.phone
        nok.email = request.email
        nok.physicalAddress = request.physicalAddress
        val savedNok = nextOfKinRepository.save(nok)

        try {
            val auth = AuthContext.current()
            auditService.log(
                tenantId = auth.tenantId,
                userId = auth.userId,
                action = AuditAction.UPDATE,
                entityType = "NextOfKin",
                entityId = savedNok.id,
                description = "Updated next of kin for lender ${lenderId}: ${savedNok.fullName}"
            )
        } catch (_: IllegalStateException) { /* no auth context available */ }

        return savedNok.toResponse()
    }

    @Transactional(readOnly = true)
    fun getLenderLoans(lenderId: UUID, tenantId: UUID, pageable: Pageable): Pair<List<LenderLoanSummaryResponse>, PaginationInfo> {
        val page = loanRepository.findByLenderIdAndTenantId(lenderId, tenantId, pageable)
        val loanIds = page.content.mapNotNull { it.id }

        // Batch-fetch all schedules for the page in a single query — replaces a per-loan
        // countByLoanIdAndStatus call and gives us the next-payment lookup for free.
        val schedulesByLoan: Map<UUID, List<com.credilink.entity.RepaymentSchedule>> =
            if (loanIds.isNotEmpty()) {
                repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(loanIds)
                    .groupBy { it.loan?.id!! }
            } else emptyMap()

        val summaries = page.content.map { loan ->
            val loanId = loan.id!!
            val totalPeriods = loan.repaymentPeriods ?: 0
            val schedules = schedulesByLoan[loanId].orEmpty()

            val periodsCompleted = schedules.count { it.status == RepaymentStatus.PAID }

            // Sum recorded/verified payments. RECORDED is the v1 default (no verification flow);
            // VERIFIED is legacy and is treated equivalently for paid totals (per PaymentStatus.kt).
            // Filtering on VERIFIED only would miss the entire v1 dataset.
            val payments = paymentRepository.findByLoanId(loanId)
            val totalRepaid = payments
                .filter { it.status == PaymentStatus.RECORDED || it.status == PaymentStatus.VERIFIED }
                .sumOf { it.amount ?: java.math.BigDecimal.ZERO }

            // Outstanding = maturityAmount - totalRepaid (or principal + totalInterest - totalRepaid)
            val maturityAmount = loan.maturityAmount ?: loan.principalAmount ?: java.math.BigDecimal.ZERO
            val outstanding = (maturityAmount - totalRepaid).coerceAtLeast(java.math.BigDecimal.ZERO)

            // Next obligation: earliest non-PAID schedule entry by due date. Overdue (PENDING with
            // dueDate < today) sorts naturally to the front because it has the smallest dueDate.
            val nextPayment = schedules
                .filter { it.status != RepaymentStatus.PAID }
                .minByOrNull { it.dueDate ?: java.time.LocalDate.MAX }

            LenderLoanSummaryResponse(
                id = loanId.toString(),
                loanCode = loan.loanCode!!,
                status = loan.status!!.name,
                currency = loan.currency!!,
                principalAmount = loan.principalAmount!!.toPlainString(),
                interestRate = loan.interestRate!!.toPlainString(),
                maturityDate = loan.maturityDate.toString(),
                monthlyRepayment = loan.monthlyRepayment?.toPlainString(),
                totalPeriods = totalPeriods,
                periodsCompleted = periodsCompleted,
                periodsRemaining = (totalPeriods - periodsCompleted).coerceAtLeast(0),
                totalRepaid = totalRepaid.toPlainString(),
                outstandingBalance = outstanding.toPlainString(),
                nextPaymentAmount = nextPayment?.expectedAmount?.toPlainString(),
                nextPaymentDate = nextPayment?.dueDate?.toString(),
                createdAt = loan.createdAt.toString()
            )
        }

        val pagination = PaginationInfo(
            page = page.number,
            size = page.size,
            totalElements = page.totalElements,
            totalPages = page.totalPages,
            isFirst = page.isFirst,
            isLast = page.isLast
        )

        return Pair(summaries, pagination)
    }
}
