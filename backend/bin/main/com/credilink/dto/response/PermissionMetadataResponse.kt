package com.credilink.dto.response

data class PermissionMetadataResponse(
    val version: String,
    val tiers: List<String>,
    val entities: Map<String, EntityMetadata>
)

data class EntityMetadata(
    val label: String,
    val actions: List<ActionMetadata>,
    val fields: List<FieldMetadata>,
    val tiers: List<String>
)

data class ActionMetadata(
    val key: String,
    val label: String,
    val requires: List<String>
)

data class FieldMetadata(
    val key: String,
    val label: String,
    val minTier: String
)
