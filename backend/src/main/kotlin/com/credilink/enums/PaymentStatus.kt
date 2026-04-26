package com.credilink.enums

enum class PaymentStatus {
    /** Default for borrower self-recorded repayments. No verification flow in v1. */
    RECORDED,
    /** Legacy: payment awaiting verification. */
    PENDING_VERIFICATION,
    /** Legacy: payment was verified. Treated equivalently to RECORDED for paid totals. */
    VERIFIED,
    DISPUTED
}
