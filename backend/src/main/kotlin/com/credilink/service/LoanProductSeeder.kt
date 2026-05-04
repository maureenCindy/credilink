package com.credilink.service

import com.credilink.entity.LoanProduct
import com.credilink.entity.Portfolio
import com.credilink.enums.*
import com.credilink.repository.LoanProductRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Seeds default loan products for a new portfolio.
 *
 * The three products cover the most common shapes a v1 customer reaches for:
 *  - **Bullet Loan — Compound**: a single payoff at maturity with compounding interest.
 *    Common for short-term bridge finance.
 *  - **Monthly Repayment Loan**: equal periodic payments. The standard "loan you'd
 *    expect" shape — predictable, amortising over the term.
 *  - **Bullet Loan — Simple**: a single payoff at maturity with simple interest.
 *    Common for very short tenors where compounding doesn't add up to much.
 *
 * Names were chosen to be readable to a non-finance audience. Owners can rename / edit
 * any of them from Portfolio Settings → Loan Products.
 */
@Component
class LoanProductSeeder(
    private val loanProductRepo: LoanProductRepository,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun seedDefaults(portfolio: Portfolio) {
        val tenantId = portfolio.tenantId!!
        val portfolioId = portfolio.id!!

        if (loanProductRepo.findByPortfolioIdAndTenantId(portfolioId, tenantId).isNotEmpty()) return

        seed(portfolio, "Bullet Loan — Compound",
            "Single payoff at maturity, with interest compounding monthly.",
            InterestMethod.COMPOUND, CompoundingFrequency.MONTHLY,
            PaymentFrequency.BULLET, PrincipalPaymentType.BULLET, InterestPaymentTiming.CAPITALIZED)

        seed(portfolio, "Monthly Repayment Loan",
            "Equal monthly instalments over the loan term, with simple interest.",
            InterestMethod.SIMPLE, null,
            PaymentFrequency.MONTHLY, PrincipalPaymentType.INTEREST_ONLY, InterestPaymentTiming.PERIODIC)

        seed(portfolio, "Bullet Loan — Simple",
            "Single payoff at maturity, with flat (simple) interest.",
            InterestMethod.SIMPLE, null,
            PaymentFrequency.BULLET, PrincipalPaymentType.BULLET, InterestPaymentTiming.CAPITALIZED)

        log.info("Seeded default loan products for portfolio '{}' ({})", portfolio.name, portfolioId)
    }

    private fun seed(
        portfolio: Portfolio, name: String, description: String,
        interestMethod: InterestMethod, compounding: CompoundingFrequency?,
        frequency: PaymentFrequency, principalType: PrincipalPaymentType,
        timing: InterestPaymentTiming,
    ) {
        loanProductRepo.save(LoanProduct().apply {
            this.tenantId = portfolio.tenantId
            this.portfolio = portfolio
            this.name = name
            this.description = description
            this.interestMethod = interestMethod
            this.compoundingFrequency = compounding
            this.setAllowedFrequencyList(listOf(frequency))
            this.defaultPaymentFrequency = frequency
            this.principalPaymentType = principalType
            this.interestPaymentTiming = timing
            this.currency = portfolio.defaultCurrency
            this.isActive = true
        })
    }
}
