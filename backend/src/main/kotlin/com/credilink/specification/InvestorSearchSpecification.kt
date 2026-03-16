package com.credilink.specification

import com.credilink.entity.Investor
import com.credilink.enums.InvestorStatus
import org.springframework.data.jpa.domain.Specification
import java.util.UUID

class InvestorSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: InvestorStatus? = null,
) : TenantSearchSpecification<Investor>(tenantId, search) {

    override fun searchFilter(): Specification<Investor>? {
        if (search.isNullOrBlank()) return null
        val term = "%${search.lowercase()}%"
        return Specification { root, _, cb ->
            cb.or(
                cb.like(cb.lower(root.get("firstName")), term),
                cb.like(cb.lower(root.get("surname")), term),
                cb.like(cb.lower(root.get("email")), term),
                cb.like(cb.lower(root.get("investorCode")), term),
            )
        }
    }

    override fun additionalFilters(): Specification<Investor>? {
        if (status == null) return null
        return Specification { root, _, cb -> cb.equal(root.get<InvestorStatus>("status"), status) }
    }
}
