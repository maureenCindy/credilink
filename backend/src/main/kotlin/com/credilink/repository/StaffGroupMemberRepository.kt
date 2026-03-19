package com.credilink.repository

import com.credilink.entity.StaffGroupMember
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.util.UUID

interface StaffGroupMemberRepository : JpaRepository<StaffGroupMember, UUID> {
    fun findByGroupId(groupId: UUID): List<StaffGroupMember>
    fun findByUserId(userId: UUID): List<StaffGroupMember>
    fun findByGroupIdAndUserId(groupId: UUID, userId: UUID): StaffGroupMember?
    fun countByGroupId(groupId: UUID): Long
    fun deleteByGroupId(groupId: UUID)

    @Query("SELECT COUNT(m) > 0 FROM StaffGroupMember m WHERE m.group.id = :groupId AND m.userId = :userId")
    fun existsByGroupMembership(groupId: UUID, userId: UUID): Boolean
}
