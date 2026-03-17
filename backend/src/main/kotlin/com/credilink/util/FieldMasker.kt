package com.credilink.util

/**
 * Utility for masking response fields based on a user's field visibility tier.
 *
 * Tier hierarchy: none < reference < basic < standard < full
 */
class FieldMasker(private val visibility: Map<String, String>) {

    companion object {
        private val TIER_ORDER = listOf("none", "reference", "basic", "standard", "full")
        const val MASKED = "****"

        /** Full-access masker that never masks anything */
        val FULL_ACCESS = FieldMasker(emptyMap())
    }

    private fun tierRank(tier: String): Int = TIER_ORDER.indexOf(tier).takeIf { it >= 0 } ?: 0

    /** Returns true if the user's tier for the entity meets the minimum required tier */
    fun canSee(entity: String, minTier: String): Boolean {
        if (visibility.isEmpty()) return true // full access (owner)
        val userTier = visibility[entity] ?: "none"
        return tierRank(userTier) >= tierRank(minTier)
    }

    /** Returns value if visible, otherwise the mask string */
    fun mask(entity: String, minTier: String, value: String?, mask: String = MASKED): String? =
        if (canSee(entity, minTier)) value else mask

    /** Returns value if visible, otherwise null */
    fun hide(entity: String, minTier: String, value: String?): String? =
        if (canSee(entity, minTier)) value else null

    /** Returns value if visible, otherwise null (for Int) */
    fun hideInt(entity: String, minTier: String, value: Int?): Int? =
        if (canSee(entity, minTier)) value else null

    /** Returns value if visible, otherwise null (for Long) */
    fun hideLong(entity: String, minTier: String, value: Long?): Long? =
        if (canSee(entity, minTier)) value else null

    /** Returns list if visible, otherwise empty list */
    fun <T> hideList(entity: String, minTier: String, value: List<T>): List<T> =
        if (canSee(entity, minTier)) value else emptyList()
}
