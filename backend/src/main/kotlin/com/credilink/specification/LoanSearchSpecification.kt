package com.credilink.specification

import com.credilink.entity.Investor
import com.credilink.entity.Loan
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import jakarta.persistence.criteria.JoinType
import org.springframework.data.jpa.domain.Specification
import java.util.UUID

class LoanSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: LoanStatus? = null,
) : TenantSearchSpecification<Loan>(tenantId, search) {

    override fun searchFilter(): Specification<Loan>? {
        if (search.isNullOrBlank()) return null
        val term = "%${search.lowercase()}%"
        return Specification { root, _, cb ->
            val investorJoin = root.join<Loan, Investor>("investor", JoinType.LEFT)
            cb.or(
                cb.like(cb.lower(root.get("loanCode")), term),
                cb.like(cb.lower(investorJoin.get("firstName")), term),
                cb.like(cb.lower(investorJoin.get("surname")), term),
            )
        }
    }

    override fun additionalFilters(): Specification<Loan>? {
        val specs = mutableListOf<Specification<Loan>>()
        status?.let { s ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<LoanStatus>("status"), s) })
        }
        return specs.reduceOrNull { a, b -> a.and(b) }
    }
}
