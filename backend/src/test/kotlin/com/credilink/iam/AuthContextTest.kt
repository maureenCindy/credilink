package com.credilink.iam

import com.credilink.security.CustomUserDetails
import dev.mpofusindie.iam.security.IamUserDetails
import io.mockk.every
import io.mockk.mockk
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import java.util.UUID

class AuthContextTest {

    @AfterEach
    fun cleanup() {
        SecurityContextHolder.clearContext()
    }

    @Test
    fun `extracts from CustomUserDetails (old auth)`() {
        val userId = UUID.randomUUID()
        val tenantId = UUID.randomUUID()
        val details = CustomUserDetails(userId, tenantId, "user@test.com", "OWNER", true)
        setAuthentication(details)

        val ctx = AuthContext.current()

        assertThat(ctx.userId).isEqualTo(userId)
        assertThat(ctx.tenantId).isEqualTo(tenantId)
        assertThat(ctx.email).isEqualTo("user@test.com")
        assertThat(ctx.role).isEqualTo("OWNER")
    }

    @Test
    fun `extracts from IamUserDetails (IAM auth)`() {
        val userId = UUID.randomUUID()
        val tenantId = UUID.randomUUID()
        val details = mockk<IamUserDetails> {
            every { this@mockk.userId } returns userId
            every { this@mockk.tenantId } returns tenantId
            every { username } returns "staff@test.com"
            every { authorities } returns listOf(SimpleGrantedAuthority("ROLE_STAFF"))
        }
        setAuthentication(details)

        val ctx = AuthContext.current()

        assertThat(ctx.userId).isEqualTo(userId)
        assertThat(ctx.tenantId).isEqualTo(tenantId)
        assertThat(ctx.email).isEqualTo("staff@test.com")
        assertThat(ctx.role).isEqualTo("STAFF")
    }

    @Test
    fun `throws when no authentication`() {
        SecurityContextHolder.clearContext()

        assertThatThrownBy { AuthContext.current() }
            .isInstanceOf(IllegalStateException::class.java)
            .hasMessageContaining("No authentication")
    }

    private fun setAuthentication(principal: Any) {
        val auth = UsernamePasswordAuthenticationToken(principal, null, emptyList())
        SecurityContextHolder.getContext().authentication = auth
    }
}
