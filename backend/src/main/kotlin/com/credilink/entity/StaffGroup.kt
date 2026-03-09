package com.credilink.entity

import jakarta.persistence.*

@Entity
@Table(name = "staff_groups")
class StaffGroup : TenantAwareBaseEntity() {

    @Column(name = "name", nullable = false, length = 100)
    var name: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    @Column(name = "permissions", columnDefinition = "TEXT")
    var permissions: String? = null

    @OneToMany(mappedBy = "group", cascade = [CascadeType.ALL], orphanRemoval = true, fetch = FetchType.LAZY)
    var members: MutableList<StaffGroupMember> = mutableListOf()

    fun getPermissionList(): List<String> =
        permissions?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() } ?: emptyList()

    fun setPermissionList(perms: List<String>) {
        permissions = if (perms.isEmpty()) null else perms.joinToString(",")
    }
}
