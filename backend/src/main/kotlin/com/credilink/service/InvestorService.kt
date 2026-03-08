package com.credilink.service

import com.credilink.dto.request.CreateInvestorRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.entity.Investor
import com.credilink.entity.NextOfKin
import com.credilink.enums.AuditAction
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorRepository
import com.credilink.repository.NextOfKinRepository
import com.credilink.security.CustomUserDetails
import com.credilink.tenant.PlanEnforcementService
import com.credilink.tenant.TenantContext
import com.credilink.util.InvestorCodeGenerator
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
    fun getInvestors(tenantId: UUID, pageable: Pageable): Pair<List<InvestorResponse>, PaginationInfo> {
        val page = investorRepository.findByTenantId(tenantId, pageable)
        return Pair(
            page.content.map { it.toResponse() },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    fun getInvestor(id: UUID, tenantId: UUID): InvestorResponse {
        val investor = investorRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")
        return investor.toResponse()
    }

    @Transactional
    fun createInvestor(tenantId: UUID, request: CreateInvestorRequest, createdBy: UUID): InvestorResponse {
        planEnforcementService.checkCanCreateInvestor(tenantId)

        var code = InvestorCodeGenerator.generate(request.firstName, request.surname)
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
            preferredCurrency = request.preferredCurrency
            preferredChannel = request.preferredChannel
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
