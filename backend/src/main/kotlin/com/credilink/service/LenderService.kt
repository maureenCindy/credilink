package com.credilink.service

import com.credilink.dto.request.CreateLenderRequest
import com.credilink.dto.request.UpdateLenderRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.entity.Lender
import com.credilink.entity.LenderPaymentMethod
import com.credilink.entity.NextOfKin
import com.credilink.enums.AuditAction
import com.credilink.enums.LenderStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LenderPaymentMethodRepository
import com.credilink.repository.LenderRepository
import com.credilink.repository.NextOfKinRepository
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
    fun createLender(tenantId: UUID, request: CreateLenderRequest, createdBy: UUID): LenderResponse {
        planEnforcementService.checkCanCreateLender(tenantId)

        var code = com.credilink.util.LenderCodeGenerator.generate(request.firstName, request.surname)
        var counter = 1
        while (lenderRepository.existsByLenderCodeAndTenantId(code, tenantId)) {
            code = "${code}${counter++}"
        }

        val lender = Lender().apply {
            this.tenantId = tenantId
            lenderCode = code
            lenderType = request.lenderType
            surname = request.surname
            firstName = request.firstName
            companyName = request.companyName
            idNumber = request.idNumber
            email = request.email
            phone = request.phone
            address = request.address
            preferredCurrency = request.preferredCurrency
            notificationChannel = request.notificationChannel
            this.createdBy = createdBy
        }
        val savedLender = lenderRepository.save(lender)

        // Create next of kin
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
        request.preferredCurrency?.let { lender.preferredCurrency = it }
        request.notificationChannel?.let { lender.notificationChannel = it }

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
        lenderRepository.delete(lender)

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
    fun getNextOfKin(lenderId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse {
        val nok = nextOfKinRepository.findByLenderId(lenderId)
            ?: throw ResourceNotFoundException("Next of kin not found")
        return nok.toResponse(masker)
    }

    @Transactional(readOnly = true)
    fun getNextOfKinOrNull(lenderId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse? {
        val nok = nextOfKinRepository.findByLenderId(lenderId) ?: return null
        return nok.toResponse(masker)
    }

    @Transactional
    fun updateNextOfKin(lenderId: UUID, request: UpdateNextOfKinRequest): NextOfKinResponse {
        val lender = lenderRepository.findById(lenderId).orElseThrow {
            ResourceNotFoundException("Lender not found")
        }

        val nok = nextOfKinRepository.findByLenderId(lenderId)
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
}
