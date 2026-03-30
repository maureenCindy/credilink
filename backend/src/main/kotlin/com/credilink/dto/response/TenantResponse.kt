package com.credilink.dto.response

data class TenantResponse(
    val id: String,
    val name: String,
    val slug: String,
    val subscriptionTier: String,
    val status: String,
    val country: String?,
    val timezone: String,
    val currency: String,
    val notificationChannel: String,
    val dateFormat: String,
    val numberFormat: String,
    val fiscalYearStartMonth: Int,
    val tagline: String?,
    val brandColor: String,
    val logoUrl: String?,
    val createdAt: String,
    // Account-level defaults
    val taskReminderDaysBefore: Int,
    val defaultVerdictGreenMaxRate: String,
    val defaultVerdictGreenMaxTenor: Int,
    val defaultVerdictAmberMaxRate: String,
    val defaultVerdictAmberMaxTenor: Int,
    val defaultQuietHoursStart: String,
    val defaultQuietHoursEnd: String,
    val defaultMaxRemindersPerLoan: Int,
)
