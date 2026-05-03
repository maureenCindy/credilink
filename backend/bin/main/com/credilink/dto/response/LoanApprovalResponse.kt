package com.credilink.dto.response

data class LoanApprovalResponse(
    val id: String,
    val approverId: String,
    val approverName: String?,
    val decision: String,
    val comment: String?,
    val decidedAt: String,
)

data class LoanApprovalSummary(
    val phase: String,                 // DISABLED | DRAFTING | AWAITING | READY | REJECTED | NOT_APPLICABLE
    val requiredApprovers: Int,
    val approvedCount: Int,
    val eligibleApproverRoles: List<String>,
    val enforceMakerChecker: Boolean,
    val submittedAt: String?,
    val decisions: List<LoanApprovalResponse>,
    /** Backend-computed flags using the viewer's portfolio role — single source of truth for UI gating. */
    val canCurrentUserDecide: Boolean = false,
    val canCurrentUserSubmit: Boolean = false,
    val canCurrentUserRecall: Boolean = false,
)
