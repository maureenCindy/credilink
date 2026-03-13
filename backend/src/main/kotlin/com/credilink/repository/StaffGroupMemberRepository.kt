package com.credilink.repository

import com.credilink.entity.StaffGroupMember
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface StaffGroupMemberRepository : JpaRepository<StaffGroupMember, UUID> {
    fun findByGroupId(groupId: UUID): List<StaffGroupMember>
    fun findByUserId(userId: UUID): List<StaffGroupMember>
    fun findByGroupIdAndUserId(groupId: UUID, userId: UUID): StaffGroupMember?
    fun existsByGroupIdAndUserId(groupId: UUID, userId: UUID): Boolean
    fun countByGroupId(groupId: UUID): Long
    fun deleteByGroupId(groupId: UUID)
}
