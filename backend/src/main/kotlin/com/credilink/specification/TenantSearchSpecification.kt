package com.credilink.specification

import org.springframework.data.jpa.domain.Specification
import java.util.UUID

abstract class TenantSearchSpecification<T>(
    protected val tenantId: UUID,
    protected val search: String?,
    protected val portfolioId: UUID? = null,
) {
    fun toSpec(): Specification<T> {
        var spec: Specification<T> = if (portfolioId != null) {
            // Portfolio-scoped: filter by portfolio.id (cross-tenant access)
            Specification { root, _, cb ->
                cb.equal(root.get<Any>("portfolio").get<UUID>("id"), portfolioId)
            }
        } else {
            // Tenant-scoped fallback
            Specification { root, _, cb ->
                cb.equal(root.get<UUID>("tenantId"), tenantId)
            }
        }
        searchFilter()?.let { spec = spec.and(it) }
        additionalFilters()?.let { spec = spec.and(it) }
        return spec
    }

    protected abstract fun searchFilter(): Specification<T>?
    protected open fun additionalFilters(): Specification<T>? = null
}
