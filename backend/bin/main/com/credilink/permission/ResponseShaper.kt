package com.credilink.permission

/**
 * Replaces [com.credilink.util.FieldMasker]. Uses [PermissionRegistry] as the tier source of truth.
 *
 * Provides backward-compatible convenience methods (canSee, mask, hide, etc.)
 * used by existing mappers, plus a registry-driven [shape] method for future use.
 */
open class ResponseShaper(private val visibility: Map<String, String>) {

    companion object {
        const val MASKED = "****"

        /**
         * Owner bypass — structurally distinct from the permission system.
         * Returns responses unmodified. Does not rely on tierFor() defaults.
         */
        val OWNER_BYPASS = object : ResponseShaper(emptyMap()) {
            override fun tierFor(entity: String): String = "full"
            override fun canSee(entity: String, minTier: String): Boolean = true
        }

        /**
         * No-access shaper for staff users without a group assignment.
         * Returns "none" for all entities — user can log in but sees nothing.
         */
        val NO_ACCESS = ResponseShaper(
            PermissionRegistry.ENTITIES.keys.associateWith { "none" }
        )
    }

    /**
     * Returns the user's tier for a given entity.
     * Defaults to "none" — unconfigured entities are invisible to staff (deny-by-default).
     */
    open fun tierFor(entity: String): String =
        visibility.getOrDefault(entity, "none")

    open fun canSee(entity: String, minTier: String): Boolean {
        val userTier = tierFor(entity)
        return PermissionRegistry.tierRank(userTier) >= PermissionRegistry.tierRank(minTier)
    }

    // ── Backward-compatible convenience methods (used by current mappers) ──

    fun mask(entity: String, minTier: String, value: String?, mask: String = MASKED): String? =
        if (canSee(entity, minTier)) value else mask

    fun hide(entity: String, minTier: String, value: String?): String? =
        if (canSee(entity, minTier)) value else null

    fun hideInt(entity: String, minTier: String, value: Int?): Int? =
        if (canSee(entity, minTier)) value else null

    fun hideLong(entity: String, minTier: String, value: Long?): Long? =
        if (canSee(entity, minTier)) value else null

    fun <T> hideList(entity: String, minTier: String, value: List<T>): List<T> =
        if (canSee(entity, minTier)) value else emptyList()
}
