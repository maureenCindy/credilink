package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "staff_groups")
class StaffGroup : TenantAwareBaseEntity() {

    @Column(name = "name", nullable = false, length = 100)
    var name: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    @Column(name = "colour", length = 20)
    var colour: String = "blue"

    @Column(name = "is_system", nullable = false)
    var isSystem: Boolean = false

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "feature_access", columnDefinition = "jsonb")
    var featureAccess: Map<String, Map<String, Any>> = emptyMap()

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "field_visibility", columnDefinition = "jsonb")
    var fieldVisibility: Map<String, String> = emptyMap()

    @OneToMany(mappedBy = "group", cascade = [CascadeType.PERSIST, CascadeType.MERGE], orphanRemoval = true, fetch = FetchType.LAZY)
    val members: MutableList<StaffGroupMember> = mutableListOf()
}
