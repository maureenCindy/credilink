package com.credilink.specification

import com.credilink.entity.Lender
import com.credilink.entity.Loan
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import jakarta.persistence.criteria.JoinType
import org.springframework.data.jpa.domain.Specification
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

/**
 * Filter spec for the loan list. New facets are additive — UI can pass any subset and unused
 * filters are skipped. Each filter narrows the result set; combined with AND.
 *
 * `maturingWithin` is a forward-looking window: matches loans with maturityDate between today
 * and today+N days inclusive. Negative or zero values are treated as "today only" — the
 * intent is "what matures soon", not "what's already overdue" (use status=ACTIVE + a sort
 * for that).
 */
class LoanSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: LoanStatus? = null,
    portfolioId: UUID? = null,
    /**
     * Caller passes "SIMPLE" or "COMPOUND" — the user's mental model. We then match loans by
     * EITHER the legacy `interestModel` enum (pre-product-engine loans) OR the JSONB snapshot
     * `interestMethod` value (product-based loans), so the filter is unified across both
     * data shapes.
     */
    private val interestMethod: String? = null,
    private val paymentFrequency: String? = null,
    private val lenderId: UUID? = null,
    private val currency: String? = null,
    private val minPrincipal: BigDecimal? = null,
    private val maxPrincipal: BigDecimal? = null,
    private val maturingWithinDays: Int? = null,
    private val today: LocalDate = LocalDate.now(),
) : TenantSearchSpecification<Loan>(tenantId, search, portfolioId) {

    companion object {
        /**
         * Translate the user-facing method ("SIMPLE"/"COMPOUND") to the matching legacy enum
         * values. Used for the legacy-column branch of the OR. Returns null when the input is
         * null/blank/unknown so the caller can decide whether to skip filtering.
         */
        fun legacyValuesFor(method: String?): List<InterestModel>? = when (method?.uppercase()) {
            "SIMPLE" -> listOf(InterestModel.NON_COMPOUND_MONTHLY, InterestModel.NON_COMPOUND_BULLET)
            "COMPOUND" -> listOf(InterestModel.COMPOUNDED_BULLET)
            null, "" -> null
            else -> null
        }
    }

    override fun searchFilter(): Specification<Loan>? {
        if (search.isNullOrBlank()) return null
        val term = "%${search.lowercase()}%"
        return Specification { root, _, cb ->
            val lenderJoin = root.join<Loan, Lender>("lender", JoinType.LEFT)
            cb.or(
                cb.like(cb.lower(root.get("loanCode")), term),
                cb.like(cb.lower(lenderJoin.get("firstName")), term),
                cb.like(cb.lower(lenderJoin.get("surname")), term),
            )
        }
    }

    override fun additionalFilters(): Specification<Loan>? {
        val specs = mutableListOf<Specification<Loan>>()
        status?.let { s ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<LoanStatus>("status"), s) })
        }
        interestMethod?.takeIf { it.isNotBlank() }?.let { method ->
            val normalized = method.uppercase()
            val legacyMatches = legacyValuesFor(normalized)
            specs.add(Specification { root, _, cb ->
                // Legacy branch — column populated for pre-product-engine loans.
                val legacyPredicate = if (!legacyMatches.isNullOrEmpty()) {
                    root.get<InterestModel>("interestModel").`in`(legacyMatches)
                } else null

                // Product-engine branch — interest method lives in JSONB snapshot. We use
                // jsonb_extract_path_text (PostgreSQL) so the filter works on both old and new
                // loans without a data backfill. Cast to text for case-insensitive comparison.
                val jsonbPath = cb.function(
                    "jsonb_extract_path_text",
                    String::class.java,
                    root.get<Any>("interestModelSnapshot"),
                    cb.literal("interestMethod"),
                )
                val snapshotPredicate = cb.equal(cb.upper(jsonbPath), normalized)

                if (legacyPredicate != null) cb.or(legacyPredicate, snapshotPredicate)
                else snapshotPredicate
            })
        }
        paymentFrequency?.takeIf { it.isNotBlank() }?.let { freq ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<String>("paymentFrequency"), freq) })
        }
        lenderId?.let { lid ->
            specs.add(Specification { root, _, cb ->
                val lenderJoin = root.join<Loan, Lender>("lender", JoinType.LEFT)
                cb.equal(lenderJoin.get<UUID>("id"), lid)
            })
        }
        currency?.takeIf { it.isNotBlank() }?.let { cur ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<String>("currency"), cur) })
        }
        minPrincipal?.let { min ->
            specs.add(Specification { root, _, cb -> cb.greaterThanOrEqualTo(root.get("principalAmount"), min) })
        }
        maxPrincipal?.let { max ->
            specs.add(Specification { root, _, cb -> cb.lessThanOrEqualTo(root.get("principalAmount"), max) })
        }
        maturingWithinDays?.let { days ->
            // Forward window: today..today+days inclusive. Loans already past maturity are not
            // "maturing soon" — they're a separate concern (overdue/closed) that this filter
            // intentionally doesn't handle.
            val end = today.plusDays(days.coerceAtLeast(0).toLong())
            specs.add(Specification { root, _, cb ->
                cb.between(root.get("maturityDate"), today, end)
            })
        }
        return specs.reduceOrNull { a, b -> a.and(b) }
    }
}
