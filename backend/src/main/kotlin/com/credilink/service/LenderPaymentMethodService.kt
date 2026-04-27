package com.credilink.service

import com.credilink.dto.request.CreateLenderPaymentMethodRequest
import com.credilink.dto.request.UpdateLenderPaymentMethodRequest
import com.credilink.dto.response.LenderPaymentMethodResponse
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.entity.LenderPaymentMethod
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LenderPaymentMethodRepository
import com.credilink.repository.LenderRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LenderPaymentMethodService(
    private val paymentMethodRepository: LenderPaymentMethodRepository,
    private val lenderRepository: LenderRepository
) {

    @Transactional(readOnly = true)
    fun getPaymentMethods(lenderId: UUID, tenantId: UUID): List<LenderPaymentMethodResponse> {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")
        return paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            .map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun getPaymentMethod(id: UUID, tenantId: UUID): LenderPaymentMethodResponse {
        val method = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")
        return method.toResponse()
    }

    @Transactional
    fun createPaymentMethod(
        lenderId: UUID,
        tenantId: UUID,
        request: CreateLenderPaymentMethodRequest
    ): LenderPaymentMethodResponse {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        if (request.isDefault) {
            clearDefaultFlag(lenderId, tenantId)
        }

        val entity = LenderPaymentMethod().apply {
            this.tenantId = tenantId
            this.lenderId = lenderId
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
        request: UpdateLenderPaymentMethodRequest
    ): LenderPaymentMethodResponse {
        val entity = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")

        if (request.isDefault && !entity.isDefault) {
            clearDefaultFlag(entity.lenderId ?: throw IllegalStateException("Payment method lenderId must not be null"), tenantId)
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

    /**
     * Append a new payment method and set it as the lender's default. The previous default
     * is preserved (record kept) but its `isDefault` flag is cleared. Used by the task-scoped
     * "Update payment details" flow — the caller doesn't need to know about lender ids or
     * which methods already exist.
     */
    @Transactional
    fun upsertDefaultPaymentMethod(
        lenderId: UUID,
        tenantId: UUID,
        request: CreateLenderPaymentMethodRequest,
    ): LenderPaymentMethodResponse {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        clearDefaultFlag(lenderId, tenantId)

        val entity = LenderPaymentMethod().apply {
            this.tenantId = tenantId
            this.lenderId = lenderId
            method = request.method
            label = request.label
            accountName = request.accountName
            accountNumber = request.accountNumber
            bankName = request.bankName
            branchCode = request.branchCode
            mobileProvider = request.mobileProvider
            currency = request.currency
            isDefault = true
        }
        return paymentMethodRepository.save(entity).toResponse()
    }

    @Transactional
    fun deletePaymentMethod(id: UUID, tenantId: UUID) {
        val entity = paymentMethodRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment method not found")
        paymentMethodRepository.delete(entity)
    }

    @Transactional(readOnly = true)
    fun getPaymentInstructions(lenderId: UUID, tenantId: UUID): PaymentInstructionsResponse? {
        val lender = lenderRepository.findByIdAndTenantId(lenderId, tenantId) ?: return null
        val methods = paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            .map { it.toResponse() }

        return PaymentInstructionsResponse(
            lenderName = "${lender.firstName} ${lender.surname}",
            lenderEmail = lender.email,
            lenderPhone = lender.phone,
            paymentMethods = methods
        )
    }

    private fun clearDefaultFlag(lenderId: UUID, tenantId: UUID) {
        val existing = paymentMethodRepository.findByLenderIdAndTenantIdAndIsDefaultTrue(lenderId, tenantId)
        if (existing != null) {
            existing.isDefault = false
            paymentMethodRepository.save(existing)
        }
    }
}
