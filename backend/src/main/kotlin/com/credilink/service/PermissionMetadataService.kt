package com.credilink.service

import com.credilink.dto.response.ActionMetadata
import com.credilink.dto.response.EntityMetadata
import com.credilink.dto.response.FieldMetadata
import com.credilink.dto.response.PermissionMetadataResponse
import com.credilink.permission.PermissionRegistry
import org.springframework.stereotype.Service

@Service
class PermissionMetadataService {

    companion object {
        private const val REGISTRY_VERSION = "2026-03-17-001"
    }

    /**
     * Full metadata — Owner only. Returns the entire registry.
     */
    fun getFullMetadata(): PermissionMetadataResponse {
        return PermissionMetadataResponse(
            version = REGISTRY_VERSION,
            tiers = PermissionRegistry.TIER_ORDER,
            entities = PermissionRegistry.ENTITIES.mapValues { (_, def) -> def.toMetadata() }
        )
    }

    /**
     * Scoped metadata — Staff. Only includes entities with tier > "none",
     * and only fields within the user's tier ceiling.
     */
    fun getScopedMetadata(visibility: Map<String, String>): PermissionMetadataResponse {
        val scopedEntities = PermissionRegistry.ENTITIES
            .filter { (key, _) -> visibility.getOrDefault(key, "none") != "none" }
            .mapValues { (key, def) ->
                val tier = visibility.getOrDefault(key, "none")
                val visibleFields = PermissionRegistry.getFieldsForTier(key, tier)
                def.toMetadata(visibleFields.map { it.key }.toSet())
            }

        return PermissionMetadataResponse(
            version = REGISTRY_VERSION,
            tiers = PermissionRegistry.TIER_ORDER,
            entities = scopedEntities
        )
    }

    private fun PermissionRegistry.EntityDef.toMetadata(
        visibleFieldKeys: Set<String>? = null
    ): EntityMetadata {
        val filteredFields = if (visibleFieldKeys != null) {
            fields.filter { it.key in visibleFieldKeys }
        } else {
            fields
        }

        return EntityMetadata(
            label = label,
            actions = actions.map { ActionMetadata(it.key, it.label, it.requires) },
            fields = filteredFields.map { FieldMetadata(it.key, it.label, it.minTier) },
            tiers = tiers
        )
    }
}
