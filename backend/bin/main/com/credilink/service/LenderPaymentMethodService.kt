package com.credilink.service

import com.credilink.dto.request.CreateLenderPaymentMethodRequest
import com.credilink.dto.request.UpdateLenderPaymentMethodRequest
import com.credilink.dto.response.LenderPaymentMethodResponse
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.entity.LenderPaymentMethod
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.entity.LenderPaymentInstruction
import com.credilink.repository.LenderPaymentInstructionRepository
import com.credilink.repository.LenderPaymentMethodRepository
import com.credilink.repository.LenderRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LenderPaymentMethodService(
    private val paymentMethodRepository: LenderPaymentMethodRepository,
    private val lenderRepository: LenderRepository,
    private val instructionRepository: LenderPaymentInstructionRepository,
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

        val existing = paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
        if (existing.size >= MAX_METHODS_PER_LENDER) {
            throw com.credilink.exception.BadRequestException(
                "A lender can have at most $MAX_METHODS_PER_LENDER payment instructions. Delete one before adding another."
            )
        }

        // Invariant: exactly one default. The very first method is forced default;
        // otherwise honour the request. If isDefault, clear the existing default.
        val isFirst = existing.isEmpty()
        val makeDefault = isFirst || request.isDefault
        if (makeDefault && !isFirst) {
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
            isDefault = makeDefault
        }
        return paymentMethodRepository.save(entity).toResponse()
    }

    companion object {
        const val MAX_METHODS_PER_LENDER = 3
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

        val existing = paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
        if (existing.size >= MAX_METHODS_PER_LENDER) {
            throw com.credilink.exception.BadRequestException(
                "A lender can have at most $MAX_METHODS_PER_LENDER payment instructions. Delete one before adding another."
            )
        }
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
        val lenderId = entity.lenderId ?: throw IllegalStateException("Payment method lenderId must not be null")
        val wasDefault = entity.isDefault
        paymentMethodRepository.delete(entity)
        paymentMethodRepository.flush()

        // Preserve the "exactly one default" invariant: if the deleted record was the
        // default, promote the most recently-created remaining method to default.
        if (wasDefault) {
            val remaining = paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            val promote = remaining.maxByOrNull { it.createdAt ?: java.time.Instant.MIN }
            if (promote != null) {
                promote.isDefault = true
                paymentMethodRepository.save(promote)
            }
        }
    }

    /**
     * Returns the full payment-instruction envelope for use inside a repayment task.
     *
     * Contact fields (lenderName, lenderEmail, lenderPhone) are returned in full regardless of
     * the caller's `lenders` field-permission tier. This is intentional ("path A"): the lender
     * detail page is privacy-scoped via lender field tiers, but task execution wins over privacy
     * when something has actually gone wrong — a staff member running a repayment needs the
     * contact-fallback to escalate a bounced wire. Permission to *see this DTO at all* is gated
     * upstream by `repayments` / `payments` permissions; this method assumes that check passed.
     */
    @Transactional(readOnly = true)
    fun getPaymentInstructions(lenderId: UUID, tenantId: UUID): PaymentInstructionsResponse? {
        val lender = lenderRepository.findByIdAndTenantId(lenderId, tenantId) ?: return null
        val methods = paymentMethodRepository.findByLenderIdAndTenantId(lenderId, tenantId)
            .map { it.toResponse() }
        val instruction = instructionRepository.findByLenderIdAndTenantId(lenderId, tenantId)

        return PaymentInstructionsResponse(
            lenderName = "${lender.firstName} ${lender.surname}",
            lenderEmail = lender.email,
            lenderPhone = lender.phone,
            paymentMethods = methods,
            reference = instruction?.reference,
            notes = instruction?.notes,
        )
    }

    /**
     * Upsert the parent-level fields (reference, notes) on the lender's payment instruction.
     * Creates the row lazily on first edit. Passing blank strings clears the corresponding
     * field; passing null leaves it unchanged.
     */
    @Transactional
    fun upsertInstructionMeta(
        lenderId: UUID,
        tenantId: UUID,
        reference: String?,
        notes: String?,
    ): PaymentInstructionsResponse {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        val existing = instructionRepository.findByLenderIdAndTenantId(lenderId, tenantId)
        val entity = existing ?: LenderPaymentInstruction().apply {
            this.tenantId = tenantId
            this.lenderId = lenderId
        }
        if (reference != null) entity.reference = reference.takeIf { it.isNotBlank() }?.trim()
        if (notes != null)     entity.notes     = notes.takeIf { it.isNotBlank() }?.trim()
        instructionRepository.save(entity)

        return getPaymentInstructions(lenderId, tenantId)
            ?: throw IllegalStateException("Lender vanished mid-request")
    }

    private fun clearDefaultFlag(lenderId: UUID, tenantId: UUID) {
        val existing = paymentMethodRepository.findByLenderIdAndTenantIdAndIsDefaultTrue(lenderId, tenantId)
        if (existing != null) {
            existing.isDefault = false
            paymentMethodRepository.save(existing)
        }
    }
}
