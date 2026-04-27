package com.credilink.enums

/**
 * Why a task ended in COMPLETED or CANCELLED state.
 * Set by whichever code path closed the task; reads as a chip in lists/audit reports.
 */
enum class TaskClosureReason {
    /** Auto-closed because the linked repayment schedule entry was fully settled. */
    REPAYMENT_RECORDED,

    /** A user explicitly clicked "Complete task" — typically for non-repayment tasks, or admin override. */
    MANUALLY_COMPLETED,

    /** Auto-closed because the parent loan was closed. */
    AUTO_LOAN_CLOSED,

    /** A user explicitly cancelled the task. */
    CANCELLED,
}
