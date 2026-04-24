package com.credilink.service

import com.credilink.dto.request.CreateLoanProductRequest
import com.credilink.dto.request.UpdateLoanProductRequest
import com.credilink.dto.response.LoanProductResponse
import com.credilink.entity.LoanProduct
import com.credilink.exception.DuplicateResourceException
import com.credilink.mapper.toResponse
import com.credilink.repository.LoanProductRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LoanProductService(
    private val repository: LoanProductRepository,
    private val portfolioRepository: PortfolioRepository,
    private val loanRepository: LoanRepository,
) {

    fun list(portfolioId: UUID, tenantId: UUID): List<LoanProductResponse> =
        repository.findByPortfolioIdAndTenantId(portfolioId, tenantId).map { it.toResponse() }

    fun listActive(portfolioId: UUID, tenantId: UUID): List<LoanProductResponse> =
        repository.findByPortfolioIdAndTenantIdAndIsActiveTrue(portfolioId, tenantId).map { it.toResponse() }

    fun getById(id: UUID, tenantId: UUID): LoanProductResponse =
        (repository.findByIdAndTenantId(id, tenantId)
            ?: throw NoSuchElementException("Loan product not found")).toResponse()

    @Transactional
    fun create(portfolioId: UUID, tenantId: UUID, request: CreateLoanProductRequest): LoanProductResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw NoSuchElementException("Portfolio not found")

        if (repository.existsByPortfolioIdAndNameAndTenantId(portfolioId, request.name, tenantId)) {
            throw DuplicateResourceException("Loan product '${request.name}' already exists")
        }

        val entity = LoanProduct().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.name = request.name
            this.description = request.description
            // Interest config
            this.interestMethod = request.interestMethod
            this.compoundingFrequency = request.compoundingFrequency
            this.rateFrequency = request.rateFrequency
            // Repayment config
            this.setAllowedFrequencyList(request.allowedPaymentFrequencies)
            this.defaultPaymentFrequency = request.defaultPaymentFrequency
            this.principalPaymentType = request.principalPaymentType
            this.interestPaymentTiming = request.interestPaymentTiming
            this.gracePeriodType = request.gracePeriodType
            this.gracePeriodDuration = request.gracePeriodDuration
            // Defaults & bounds
            this.defaultRate = request.defaultRate
            this.defaultTenor = request.defaultTenor
            this.minPrincipal = request.minPrincipal
            this.maxPrincipal = request.maxPrincipal
            this.minRate = request.minRate
            this.maxRate = request.maxRate
            this.minTenor = request.minTenor
            this.maxTenor = request.maxTenor
            this.currency = request.currency ?: portfolio.defaultCurrency
        }
        return repository.save(entity).toResponse()
    }

    @Transactional
    fun update(id: UUID, tenantId: UUID, request: UpdateLoanProductRequest): LoanProductResponse {
        val entity = repository.findByIdAndTenantId(id, tenantId)
            ?: throw NoSuchElementException("Loan product not found")

        request.name?.let { entity.name = it }
        request.description?.let { entity.description = it }
        request.interestMethod?.let { entity.interestMethod = it }
        request.compoundingFrequency?.let { entity.compoundingFrequency = it }
        request.rateFrequency?.let { entity.rateFrequency = it }
        request.allowedPaymentFrequencies?.let { entity.setAllowedFrequencyList(it) }
        request.defaultPaymentFrequency?.let { entity.defaultPaymentFrequency = it }
        request.principalPaymentType?.let { entity.principalPaymentType = it }
        request.interestPaymentTiming?.let { entity.interestPaymentTiming = it }
        request.gracePeriodType?.let { entity.gracePeriodType = it }
        request.gracePeriodDuration?.let { entity.gracePeriodDuration = it }
        request.defaultRate?.let { entity.defaultRate = it }
        request.defaultTenor?.let { entity.defaultTenor = it }
        request.minPrincipal?.let { entity.minPrincipal = it }
        request.maxPrincipal?.let { entity.maxPrincipal = it }
        request.minRate?.let { entity.minRate = it }
        request.maxRate?.let { entity.maxRate = it }
        request.minTenor?.let { entity.minTenor = it }
        request.maxTenor?.let { entity.maxTenor = it }
        request.currency?.let { entity.currency = it }

        return repository.save(entity).toResponse()
    }

    @Transactional
    fun activate(id: UUID, tenantId: UUID): LoanProductResponse {
        val entity = repository.findByIdAndTenantId(id, tenantId)
            ?: throw NoSuchElementException("Loan product not found")
        entity.isActive = true
        return repository.save(entity).toResponse()
    }

    @Transactional
    fun deactivate(id: UUID, tenantId: UUID): LoanProductResponse {
        val entity = repository.findByIdAndTenantId(id, tenantId)
            ?: throw NoSuchElementException("Loan product not found")
        entity.isActive = false
        return repository.save(entity).toResponse()
    }

    @Transactional
    fun delete(id: UUID, tenantId: UUID) {
        val entity = repository.findByIdAndTenantId(id, tenantId)
            ?: throw NoSuchElementException("Loan product not found")
        check(!loanRepository.existsByLoanProductId(id)) { "Loan product is in use by existing loans" }
        repository.delete(entity)
    }
}
