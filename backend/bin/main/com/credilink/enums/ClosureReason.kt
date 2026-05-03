package com.credilink.enums

enum class ClosureReason {
    /** Paid back in full as scheduled. */
    FULLY_REPAID,
    /** Paid off ahead of schedule. */
    EARLY_SETTLEMENT,
    /** Replaced by a new loan agreement. */
    REFINANCED,
    /** Lender forgave or stopped collecting the debt. */
    WRITTEN_OFF,
    /** Recorded in error or never actually disbursed. */
    CANCELLED,
}
