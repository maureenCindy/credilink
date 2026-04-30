package com.credilink.enums

enum class NotificationEventCategory {
    ALERT,
    REMINDER
}

enum class NotificationOffsetMode {
    NONE,
    BEFORE,
    AFTER
}

enum class NotificationEventType(
    val label: String,
    val category: NotificationEventCategory,
    val offsetMode: NotificationOffsetMode = NotificationOffsetMode.NONE,
    val defaultOffsetDays: Int? = null,
    val configurable: Boolean = true
) {

    // --- Loan lifecycle ---
    LOAN_CREATED("Loan created", NotificationEventCategory.ALERT),
    LOAN_ACTIVATED("Loan activated", NotificationEventCategory.ALERT),
    LOAN_CLOSED("Loan closed", NotificationEventCategory.ALERT),
    LOAN_REOPENED("Loan reopened", NotificationEventCategory.ALERT),
    LOAN_APPROVAL_REQUESTED("Loan approval requested", NotificationEventCategory.ALERT),
    LOAN_APPROVED("Loan approved", NotificationEventCategory.ALERT),
    LOAN_REJECTED("Loan rejected", NotificationEventCategory.ALERT),

    // --- Loan risk / alerts ---
    LOAN_OVERDUE("Loan overdue", NotificationEventCategory.REMINDER, NotificationOffsetMode.AFTER, 1),
    LOAN_AT_RISK("Loan at risk", NotificationEventCategory.ALERT),
    LOAN_MATURING_SOON("Loan maturing soon", NotificationEventCategory.REMINDER, NotificationOffsetMode.BEFORE, 14),

    // --- Repayments ---
    REPAYMENT_SCHEDULED("Repayment scheduled", NotificationEventCategory.ALERT, configurable = false),
    REPAYMENT_DUE_SOON("Repayment due soon", NotificationEventCategory.REMINDER, NotificationOffsetMode.BEFORE, 3),
    REPAYMENT_MISSED("Repayment missed", NotificationEventCategory.REMINDER, NotificationOffsetMode.AFTER, 1),
    REPAYMENT_COMPLETED("Repayment completed", NotificationEventCategory.ALERT),

    // --- Tasks ---
    TASK_CREATED("Task created", NotificationEventCategory.ALERT),
    TASK_ASSIGNED("Task assigned", NotificationEventCategory.ALERT),
    TASK_DUE_SOON("Task due soon", NotificationEventCategory.REMINDER, NotificationOffsetMode.BEFORE, 1),
    TASK_OVERDUE("Task overdue", NotificationEventCategory.REMINDER, NotificationOffsetMode.AFTER, 1),
    TASK_COMPLETED("Task completed", NotificationEventCategory.ALERT)
}
