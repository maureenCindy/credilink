package com.credilink.dto.response

/**
 * Unified activity timeline for a single loan, combining status changes,
 * audit-log entries scoped to the loan, and approval decisions.
 */
data class LoanActivityEvent(
    val id: String,
    val type: String,        // STATUS_CHANGE | CREATED | UPDATED | APPROVED | REJECTED | SUBMITTED | RECALLED | OTHER
    val timestamp: String,
    val title: String,
    val description: String? = null,
    val actorId: String? = null,
    val actorEmail: String? = null,
    // Resolved display name (first + last, falling back to email when names are blank). The
    // UI shows this as the primary attribution; email becomes the tooltip. Same pattern we
    // use for documents (uploadedByName).
    val actorName: String? = null,
)
