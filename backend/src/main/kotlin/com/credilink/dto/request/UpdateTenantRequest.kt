package com.credilink.dto.request

import jakarta.validation.constraints.Size

data class UpdateTenantRequest(
    @field:Size(min = 2, max = 255, message = "Name must be between 2 and 255 characters")
    val name: String? = null,

    @field:Size(max = 100, message = "Slug must not exceed 100 characters")
    val slug: String? = null,

    @field:Size(max = 50, message = "Country must not exceed 50 characters")
    val country: String? = null,

    @field:Size(max = 50, message = "Timezone must not exceed 50 characters")
    val timezone: String? = null,

    @field:Size(max = 3, message = "Currency code must not exceed 3 characters")
    val preferredCurrency: String? = null,

    @field:Size(max = 50, message = "Notification channel must not exceed 50 characters")
    val notificationChannel: String? = null,

    @field:Size(max = 50, message = "Date format must not exceed 50 characters")
    val dateFormat: String? = null,

    @field:Size(max = 50, message = "Number format must not exceed 50 characters")
    val numberFormat: String? = null,

    val fiscalYearStartMonth: Int? = null,

    @field:Size(max = 255, message = "Tagline must not exceed 255 characters")
    val tagline: String? = null,

    @field:Size(max = 7, message = "Brand color must not exceed 7 characters")
    val brandColor: String? = null,

    @field:Size(max = 500, message = "Logo URL must not exceed 500 characters")
    val logoUrl: String? = null,

    // ── Account-level defaults (cascade to owned portfolios) ──

    val taskReminderDaysBefore: Int? = null,

    val defaultVerdictGreenMaxRate: java.math.BigDecimal? = null,
    val defaultVerdictGreenMaxTenor: Int? = null,
    val defaultVerdictAmberMaxRate: java.math.BigDecimal? = null,
    val defaultVerdictAmberMaxTenor: Int? = null,

    @field:Size(max = 5, message = "Time must be HH:MM format")
    val defaultQuietHoursStart: String? = null,
    @field:Size(max = 5, message = "Time must be HH:MM format")
    val defaultQuietHoursEnd: String? = null,
    val defaultMaxRemindersPerLoan: Int? = null,
)
