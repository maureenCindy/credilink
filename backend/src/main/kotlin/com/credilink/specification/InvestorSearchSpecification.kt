package com.credilink.specification

import com.credilink.entity.Investor
import com.credilink.enums.InvestorStatus
import org.springframework.data.jpa.domain.Specification
import java.util.UUID

class InvestorSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: InvestorStatus? = null,
    private val nationalities: List<String>? = null,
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
        val specs = mutableListOf<Specification<Investor>>()
        status?.let { s ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<InvestorStatus>("status"), s) })
        }
        nationalities?.takeIf { it.isNotEmpty() }?.let { nats ->
            specs.add(Specification { root, _, _ -> root.get<String>("nationality").`in`(nats) })
        }
        return specs.reduceOrNull { a, b -> a.and(b) }
    }
}
