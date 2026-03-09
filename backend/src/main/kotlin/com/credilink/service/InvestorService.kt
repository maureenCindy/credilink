package com.credilink.service

import com.credilink.dto.request.CreateInvestorRequest
import com.credilink.dto.request.UpdateInvestorRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.entity.Investor
import com.credilink.entity.NextOfKin
import com.credilink.enums.AuditAction
import com.credilink.enums.InvestorStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorRepository
import com.credilink.repository.NextOfKinRepository
import com.credilink.security.CustomUserDetails
import com.credilink.specification.InvestorSearchSpecification
import com.credilink.tenant.PlanEnforcementService
import org.springframework.data.domain.Pageable
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.util.UUID

@Service
class InvestorService(
    private val investorRepository: InvestorRepository,
    private val nextOfKinRepository: NextOfKinRepository,
    private val planEnforcementService: PlanEnforcementService,
    private val auditService: AuditService
) {
    @Transactional(readOnly = true)
    fun getInvestors(
        tenantId: UUID,
        search: String?,
        status: InvestorStatus?,
        nationality: String?,
        pageable: Pageable
    ): Pair<List<InvestorResponse>, PaginationInfo> {
        val nationalities = nationality?.split(",")?.map { it.trim() }?.filter { it.isNotBlank() }
        val spec = InvestorSearchSpecification(tenantId, search, status, nationalities).toSpec()
        val page = investorRepository.findAll(spec, pageable)
        return Pair(
            page.content.map { it.toResponse() },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    @Transactional(readOnly = true)
    fun getInvestor(id: UUID, tenantId: UUID): InvestorResponse {
        val investor = investorRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")
        return investor.toResponse()
    }

    @Transactional
    fun createInvestor(tenantId: UUID, request: CreateInvestorRequest, createdBy: UUID): InvestorResponse {
        planEnforcementService.checkCanCreateInvestor(tenantId)

        var code = com.credilink.util.InvestorCodeGenerator.generate(request.firstName, request.surname)
        var counter = 1
        while (investorRepository.existsByInvestorCodeAndTenantId(code, tenantId)) {
            code = "${code}${counter++}"
        }

        val investor = Investor().apply {
            this.tenantId = tenantId
            investorCode = code
            surname = request.surname
            firstName = request.firstName
            nationalId = request.nationalId
            nationality = request.nationality
            dateOfBirth = request.dateOfBirth?.let { LocalDate.parse(it) }
            email = request.email
            phone = request.phone
            physicalAddress = request.physicalAddress
            preferredCurrencies = request.preferredCurrencies.joinToString(",")
            preferredChannels = request.preferredChannels.joinToString(",")
            bankName = request.bankName
            bankAccountNumber = request.bankAccountNumber
            bankBranchCode = request.bankBranchCode
            taxId = request.taxId
            this.createdBy = createdBy
        }
        val savedInvestor = investorRepository.save(investor)

        // Create next of kin
        val nok = NextOfKin().apply {
            this.tenantId = tenantId
            this.investor = savedInvestor
            fullName = request.nextOfKin.fullName
            relationship = request.nextOfKin.relationship
            this.phone = request.nextOfKin.phone
            this.email = request.nextOfKin.email
            this.physicalAddress = request.nextOfKin.physicalAddress
        }
        nextOfKinRepository.save(nok)

        auditService.log(
            tenantId = tenantId,
            userId = createdBy,
            action = AuditAction.CREATE,
            entityType = "Investor",
            entityId = savedInvestor.id,
            description = "Created investor: ${savedInvestor.firstName} ${savedInvestor.surname} (${savedInvestor.investorCode})"
        )

        return savedInvestor.toResponse()
    }

    @Transactional
    fun updateInvestor(id: UUID, tenantId: UUID, request: UpdateInvestorRequest): InvestorResponse {
        val investor = investorRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        investor.email = request.email
        investor.phone = request.phone
        investor.physicalAddress = request.physicalAddress
        investor.preferredCurrencies = request.preferredCurrencies.joinToString(",")
        investor.preferredChannels = request.preferredChannels.joinToString(",")
        investor.bankName = request.bankName
        investor.bankAccountNumber = request.bankAccountNumber
        investor.bankBranchCode = request.bankBranchCode
        investor.taxId = request.taxId

        val saved = investorRepository.save(investor)

        val currentUser = SecurityContextHolder.getContext().authentication?.principal as? CustomUserDetails
        if (currentUser != null) {
            auditService.log(
                tenantId = tenantId,
                userId = currentUser.id,
                action = AuditAction.UPDATE,
                entityType = "Investor",
                entityId = saved.id,
                description = "Updated investor: ${saved.firstName} ${saved.surname} (${saved.investorCode})"
            )
        }

        return saved.toResponse()
    }

    @Transactional
    fun batchUpdateStatus(tenantId: UUID, ids: List<UUID>, status: InvestorStatus, remarks: String?, userId: UUID): Int {
        val investors = investorRepository.findAllByIdInAndTenantId(ids, tenantId)
        investors.forEach { it.status = status }
        investorRepository.saveAll(investors)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Investor",
            entityId = null,
            description = "Batch updated ${investors.size} investor(s) status to $status${if (!remarks.isNullOrBlank()) " — $remarks" else ""}"
        )

        return investors.size
    }

    @Transactional
    fun deleteInvestor(id: UUID, tenantId: UUID, userId: UUID) {
        val investor = investorRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")
        investorRepository.delete(investor)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "Investor",
            entityId = id,
            description = "Deleted investor: ${investor.firstName} ${investor.surname} (${investor.investorCode})"
        )
    }

    @Transactional
    fun batchDeleteInvestors(tenantId: UUID, ids: List<UUID>, userId: UUID): Int {
        val investors = investorRepository.findAllByIdInAndTenantId(ids, tenantId)
        investorRepository.deleteAll(investors)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "Investor",
            entityId = null,
            description = "Batch deleted ${investors.size} investor(s)"
        )

        return investors.size
    }

    @Transactional(readOnly = true)
    fun getNextOfKin(investorId: UUID): NextOfKinResponse {
        val nok = nextOfKinRepository.findByInvestorId(investorId)
            ?: throw ResourceNotFoundException("Next of kin not found")
        return nok.toResponse()
    }

    @Transactional
    fun updateNextOfKin(investorId: UUID, request: UpdateNextOfKinRequest): NextOfKinResponse {
        val nok = nextOfKinRepository.findByInvestorId(investorId)
            ?: throw ResourceNotFoundException("Next of kin not found")
        nok.fullName = request.fullName
        nok.relationship = request.relationship
        nok.phone = request.phone
        nok.email = request.email
        nok.physicalAddress = request.physicalAddress
        val savedNok = nextOfKinRepository.save(nok)

        val currentUser = SecurityContextHolder.getContext().authentication?.principal as? CustomUserDetails
        if (currentUser != null) {
            auditService.log(
                tenantId = currentUser.tenantId,
                userId = currentUser.id,
                action = AuditAction.UPDATE,
                entityType = "NextOfKin",
                entityId = savedNok.id,
                description = "Updated next of kin for investor ${investorId}: ${savedNok.fullName}"
            )
        }

        return savedNok.toResponse()
    }
}
