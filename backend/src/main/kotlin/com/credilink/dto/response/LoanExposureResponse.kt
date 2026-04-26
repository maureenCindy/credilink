package com.credilink.dto.response

/**
 * Lender-concentration projection for a single loan.
 * - "current" reflects ACTIVE loans for this lender in the portfolio (excludes the loan itself if DRAFT).
 * - "projected" reflects state if the DRAFT is activated. For ACTIVE/CLOSED loans, projected = current.
 */
data class LoanExposureResponse(
    val lenderId: String,
    val lenderName: String,
    val portfolioCurrency: String,
    val concentrationThresholdPct: Int,    // e.g. 40
    val isHighConcentration: Boolean,      // projectedPct > threshold
    val current: ExposureSnapshot,
    val projected: ExposureSnapshot,
)

data class ExposureSnapshot(
    val lenderPrincipal: String,
    val lenderLoanCount: Int,
    val portfolioTotalPrincipal: String,
    val lenderPctOfPortfolio: String,      // 0..100, plain decimal string
)
