package com.credilink.dto.response

import java.math.BigDecimal

data class CalendarResponse(
    val events: Map<String, List<CalendarEvent>>
)

data class CalendarEvent(
    val id: String,
    val date: String,
    val type: String,
    val title: String,
    val category: String?,
    val priority: String?,
    val status: String,
    val loanCode: String?,
    val amount: BigDecimal?,
    val currency: String?,
    val isOverdue: Boolean,
    val alertAge: Int?
)
