package com.credilink.service

import com.credilink.dto.request.CreateInvestorPaymentMethodRequest
import com.credilink.dto.request.UpdateInvestorPaymentMethodRequest
import com.credilink.dto.response.InvestorPaymentMethodResponse
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.entity.InvestorPaymentMethod
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorPaymentMethodRepository
import com.credilink.repository.InvestorRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class InvestorPaymentMethodService(
    private val paymentMethodRepository: InvestorPaymentMethodRepository,
    private val investorRepository: InvestorRepository
) {

    @Transactional(readOnly = true)
    fun getPaymentMethods(investorId: UUID, tenantId: UUID): List<InvestorPaymentMethodResponse> {
        investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")
        return paymentMethodRepository.findByInvestorIdAndTenantId(investorId, tenantId)
            .map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun getPaymentMethod(id: UUID, tenantId: UUID): InvestorPaymentMethodResponse {
        val method = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")
        return method.toResponse()
    }

    @Transactional
    fun createPaymentMethod(
        investorId: UUID,
        tenantId: UUID,
        request: CreateInvestorPaymentMethodRequest
    ): InvestorPaymentMethodResponse {
        investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        if (request.isDefault) {
            clearDefaultFlag(investorId, tenantId)
        }

        val entity = InvestorPaymentMethod().apply {
            this.tenantId = tenantId
            this.investorId = investorId
            method = request.method
            label = request.label
            accountName = request.accountName
            accountNumber = request.accountNumber
            bankName = request.bankName
            branchCode = request.branchCode
            mobileProvider = request.mobileProvider
            currency = request.currency
            isDefault = request.isDefault
        }
        return paymentMethodRepository.save(entity).toResponse()
    }

    @Transactional
    fun updatePaymentMethod(
        id: UUID,
        tenantId: UUID,
        request: UpdateInvestorPaymentMethodRequest
    ): InvestorPaymentMethodResponse {
        val entity = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")

        if (request.isDefault && !entity.isDefault) {
            clearDefaultFlag(entity.investorId ?: throw IllegalStateException("Payment method investorId must not be null"), tenantId)
        }

        entity.method = request.method
        entity.label = request.label
        entity.accountName = request.accountName
        entity.accountNumber = request.accountNumber
        entity.bankName = request.bankName
        entity.branchCode = request.branchCode
        entity.mobileProvider = request.mobileProvider
        entity.currency = request.currency
        entity.isDefault = request.isDefault

        return paymentMethodRepository.save(entity).toResponse()
    }

    @Transactional
    fun deletePaymentMethod(id: UUID, tenantId: UUID) {
        val entity = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")
        paymentMethodRepository.delete(entity)
    }

    @Transactional(readOnly = true)
    fun getPaymentInstructions(investorId: UUID, tenantId: UUID): PaymentInstructionsResponse? {
        val investor = investorRepository.findByIdAndTenantId(investorId, tenantId) ?: return null
        val methods = paymentMethodRepository.findByInvestorIdAndTenantId(investorId, tenantId)
            .map { it.toResponse() }

        return PaymentInstructionsResponse(
            investorName = "${investor.firstName} ${investor.surname}",
            investorEmail = investor.email,
            investorPhone = investor.phone,
            paymentMethods = methods
        )
    }

    private fun clearDefaultFlag(investorId: UUID, tenantId: UUID) {
        val existing = paymentMethodRepository.findByInvestorIdAndTenantIdAndIsDefaultTrue(investorId, tenantId)
        if (existing != null) {
            existing.isDefault = false
            paymentMethodRepository.save(existing)
        }
    }
}
