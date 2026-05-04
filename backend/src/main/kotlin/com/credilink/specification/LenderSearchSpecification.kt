package com.credilink.specification

import com.credilink.entity.Lender
import com.credilink.enums.LenderStatus
import org.springframework.data.jpa.domain.Specification
import java.util.UUID

class LenderSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: LenderStatus? = null,
    portfolioId: UUID? = null,
) : TenantSearchSpecification<Lender>(tenantId, search, portfolioId) {

    override fun searchFilter(): Specification<Lender>? {
        if (search.isNullOrBlank()) return null
        val term = "%${search.lowercase()}%"
        return Specification { root, _, cb ->
            // companyName included so searching for a corporate lender by name actually
            // matches — corporate lenders typically have firstName/surname blank and only
            // populate companyName, so the previous spec missed them entirely.
            cb.or(
                cb.like(cb.lower(root.get("firstName")), term),
                cb.like(cb.lower(root.get("surname")), term),
                cb.like(cb.lower(root.get("companyName")), term),
                cb.like(cb.lower(root.get("email")), term),
                cb.like(cb.lower(root.get("lenderCode")), term),
            )
        }
    }

    override fun additionalFilters(): Specification<Lender>? {
        if (status == null) return null
        return Specification { root, _, cb -> cb.equal(root.get<LenderStatus>("status"), status) }
    }
}
