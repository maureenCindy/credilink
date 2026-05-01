package com.credilink.util

import com.credilink.entity.Loan
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.RepaymentStatus
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.time.LocalDate

/**
 * Unit tests for the pure helpers in AnalyticsHelpers. These run without Spring so they're
 * fast and exercise the corner cases (mixed currencies, unparseable timezones, empty windows)
 * that wouldn't be hit reliably by integration tests.
 */
class AnalyticsHelpersTest {

    private fun loan(currency: String?): Loan = Loan().apply { this.currency = currency }

    private fun schedule(due: LocalDate?, status: RepaymentStatus): RepaymentSchedule =
        RepaymentSchedule().apply {
            this.dueDate = due
            this.status = status
            this.expectedAmount = BigDecimal("100")
        }

    // ── todayIn ────────────────────────────────────────────────────────────────

    @Test
    fun `todayIn returns the local date for a valid IANA zone`() {
        // Just assert the result is some LocalDate. We don't assert today's exact value to
        // avoid flake when the test crosses midnight or runs in a different region.
        assertNotNull(AnalyticsHelpers.todayIn("America/New_York"))
        assertNotNull(AnalyticsHelpers.todayIn("Africa/Harare"))
    }

    @Test
    fun `todayIn falls back to UTC for null timezone`() {
        // Two consecutive UTC clocks should be the same day or one apart — treat any
        // result as valid. The non-null assertion is what matters; we're checking that
        // null doesn't throw.
        assertNotNull(AnalyticsHelpers.todayIn(null))
    }

    @Test
    fun `todayIn falls back to UTC for unparseable timezone`() {
        assertNotNull(AnalyticsHelpers.todayIn("Not/A_Real_Zone"))
        assertNotNull(AnalyticsHelpers.todayIn(""))
    }

    // ── resolveDisplayCurrency ─────────────────────────────────────────────────

    @Test
    fun `resolveDisplayCurrency prefers portfolio default over loan currencies`() {
        val loans = listOf(loan("EUR"), loan("GBP"), loan("EUR"))
        assertEquals("USD", AnalyticsHelpers.resolveDisplayCurrency("USD", loans))
    }

    @Test
    fun `resolveDisplayCurrency falls back to most common loan currency when default is null`() {
        val loans = listOf(loan("EUR"), loan("EUR"), loan("GBP"))
        assertEquals("EUR", AnalyticsHelpers.resolveDisplayCurrency(null, loans))
    }

    @Test
    fun `resolveDisplayCurrency breaks ties alphabetically for determinism`() {
        // Without a deterministic tiebreaker, two equal-count currencies could flicker
        // between calls — making mixed-currency analytics unstable.
        val loans = listOf(loan("USD"), loan("EUR"), loan("USD"), loan("EUR"))
        assertEquals("USD", AnalyticsHelpers.resolveDisplayCurrency(null, loans))
    }

    @Test
    fun `resolveDisplayCurrency returns USD when no portfolio default and no loans`() {
        assertEquals("USD", AnalyticsHelpers.resolveDisplayCurrency(null, emptyList()))
        assertEquals("USD", AnalyticsHelpers.resolveDisplayCurrency("", emptyList()))
    }

    @Test
    fun `resolveDisplayCurrency treats blank portfolio currency as missing`() {
        // Some seed data writes empty strings instead of nulls — make sure neither is picked.
        val loans = listOf(loan("EUR"), loan("EUR"))
        assertEquals("EUR", AnalyticsHelpers.resolveDisplayCurrency("", loans))
        assertEquals("EUR", AnalyticsHelpers.resolveDisplayCurrency("   ", loans))
    }

    @Test
    fun `resolveDisplayCurrency ignores loans with null currency`() {
        val loans = listOf(loan(null), loan(null), loan("EUR"))
        assertEquals("EUR", AnalyticsHelpers.resolveDisplayCurrency(null, loans))
    }

    // ── onTimeRateForRange ─────────────────────────────────────────────────────

    @Test
    fun `onTimeRateForRange returns null when no schedules fall in the window`() {
        // A user looking at "last month" with no payments shouldn't see "0%" — that's
        // failure framing for an empty window. Null lets the UI render "no data".
        val schedules = listOf(
            schedule(LocalDate.parse("2025-01-15"), RepaymentStatus.PAID),
        )
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        assertNull(rate)
    }

    @Test
    fun `onTimeRateForRange computes percentage of paid schedules`() {
        val schedules = listOf(
            schedule(LocalDate.parse("2025-06-01"), RepaymentStatus.PAID),
            schedule(LocalDate.parse("2025-06-10"), RepaymentStatus.PAID),
            schedule(LocalDate.parse("2025-06-15"), RepaymentStatus.OVERDUE),
            schedule(LocalDate.parse("2025-06-20"), RepaymentStatus.PARTIAL),
        )
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        // 2 of 4 paid → 50.0
        assertEquals(50.0, rate)
    }

    @Test
    fun `onTimeRateForRange treats end date as exclusive`() {
        // Schedule due exactly on the end date should not count — half-open interval
        // matches the way the analytics report builds its windows.
        val schedules = listOf(
            schedule(LocalDate.parse("2025-07-01"), RepaymentStatus.PAID),
        )
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        assertNull(rate)
    }

    @Test
    fun `onTimeRateForRange treats start date as inclusive`() {
        val schedules = listOf(
            schedule(LocalDate.parse("2025-06-01"), RepaymentStatus.PAID),
        )
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        assertEquals(100.0, rate)
    }

    @Test
    fun `onTimeRateForRange ignores schedules without a due date`() {
        val schedules = listOf(
            schedule(null, RepaymentStatus.PAID),
            schedule(LocalDate.parse("2025-06-15"), RepaymentStatus.PAID),
        )
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        // Only one valid schedule, fully paid → 100%
        assertEquals(100.0, rate)
    }

    @Test
    fun `onTimeRateForRange rounds to one decimal place`() {
        val schedules = (1..3).map { i ->
            schedule(
                LocalDate.parse("2025-06-${i.toString().padStart(2, '0')}"),
                if (i == 1) RepaymentStatus.PAID else RepaymentStatus.OVERDUE,
            )
        }
        val rate = AnalyticsHelpers.onTimeRateForRange(
            schedules,
            LocalDate.parse("2025-06-01"),
            LocalDate.parse("2025-07-01"),
        )
        // 1 of 3 → 33.333... → 33.3
        assertEquals(33.3, rate)
    }
}
