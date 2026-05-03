package com.credilink.service

import com.credilink.entity.LoanProduct
import com.credilink.entity.Portfolio
import com.credilink.enums.*
import com.credilink.repository.LoanProductRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Seeds default loan products for a new portfolio.
 * Maps to the 3 legacy InterestModel enum values so existing behavior is preserved.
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

        seed(portfolio, "Compounded Bullet",
            "Compound interest with single bullet repayment at maturity",
            InterestMethod.COMPOUND, CompoundingFrequency.MONTHLY,
            PaymentFrequency.BULLET, PrincipalPaymentType.BULLET, InterestPaymentTiming.CAPITALIZED)

        seed(portfolio, "Non-Compound Monthly",
            "Simple interest with equal monthly instalments",
            InterestMethod.SIMPLE, null,
            PaymentFrequency.MONTHLY, PrincipalPaymentType.INTEREST_ONLY, InterestPaymentTiming.PERIODIC)

        seed(portfolio, "Non-Compound Bullet",
            "Simple interest with single bullet payment at maturity",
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
