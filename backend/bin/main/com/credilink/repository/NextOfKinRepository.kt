package com.credilink.repository

import com.credilink.entity.NextOfKin
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface NextOfKinRepository : JpaRepository<NextOfKin, UUID> {
    fun findByLenderId(lenderId: UUID): NextOfKin?
}
