package com.credilink.util

import com.credilink.entity.Loan
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset

/**
 * Pure helpers shared by analytics endpoints. Lives outside the controller so we can unit
 * test them without spinning up the Spring context, and so the test never has to mirror
 * private logic.
 */
object AnalyticsHelpers {

    /**
     * Resolves "today" using the supplied IANA timezone (e.g. "Africa/Harare"). Falls back
     * to UTC when the timezone is null/blank or unparseable. Anchoring on the user's local
     * day (rather than the server clock, typically UTC) is what makes "due today",
     * "overdue by N days", and the 14-day chart's start point line up with the user's
     * expectation regardless of where they're sitting.
     */
    fun todayIn(zoneId: String?): LocalDate =
        runCatching { LocalDate.now(ZoneId.of(zoneId ?: "UTC")) }
            .getOrElse { LocalDate.now(ZoneOffset.UTC) }

    /**
     * Picks the currency to express scalar totals in. Priority:
     *   1. Portfolio's defaultCurrency (when present and non-blank)
     *   2. Most common currency across the loans, alphabetical tiebreak for determinism
     *   3. USD as a last-resort sentinel
     *
     * The alphabetical tiebreak matters: without it, two requests with equal-count
     * currencies could return different results, making mixed-currency analytics impossible
     * to reason about.
     */
    fun resolveDisplayCurrency(portfolioCurrency: String?, loans: List<Loan>): String {
        if (!portfolioCurrency.isNullOrBlank()) return portfolioCurrency
        val byCount = loans.mapNotNull { it.currency }.groupingBy { it }.eachCount()
        return byCount.entries.maxWithOrNull(compareBy({ it.value }, { it.key }))?.key ?: "USD"
    }

    /**
     * On-time rate over a [start, end) window — `start` inclusive, `end` exclusive. Returns
     * null when no schedules fall inside the window so callers can distinguish "no history"
     * from "0% on time" (a real failure vs. just no data to score).
     */
    fun onTimeRateForRange(
        schedules: List<com.credilink.entity.RepaymentSchedule>,
        start: LocalDate,
        end: LocalDate,
    ): Double? {
        val inRange = schedules.filter {
            val d = it.dueDate ?: return@filter false
            !d.isBefore(start) && d.isBefore(end)
        }
        if (inRange.isEmpty()) return null
        val paid = inRange.count { it.status == com.credilink.enums.RepaymentStatus.PAID }
        return java.math.BigDecimal(paid.toDouble() / inRange.size * 100)
            .setScale(1, java.math.RoundingMode.HALF_UP)
            .toDouble()
    }
}
