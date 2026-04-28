package com.credilink.entity

import jakarta.persistence.*
import java.util.UUID

/**
 * Parent record holding cross-account fields for a lender's payment instructions.
 * The existing [LenderPaymentMethod] rows act as the "account details" of this
 * parent (still capped at 3 with exactly one default). This entity owns only the
 * fields that span all accounts: reference (e.g. "Use loan code as reference")
 * and free-form notes.
 *
 * 1:1 with Lender — row is created lazily on first edit, not eagerly with the lender.
 */
@Entity
@Table(name = "lender_payment_instructions")
class LenderPaymentInstruction : TenantAwareBaseEntity() {

    @Column(name = "lender_id", nullable = false, unique = true)
    var lenderId: UUID? = null

    @Column(name = "reference", length = 120)
    var reference: String? = null

    @Column(name = "notes", columnDefinition = "TEXT")
    var notes: String? = null
}
