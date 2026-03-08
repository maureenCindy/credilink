package com.credilink.security

import com.credilink.repository.UserRepository
import org.springframework.security.core.userdetails.UserDetails
import org.springframework.security.core.userdetails.UserDetailsService
import org.springframework.security.core.userdetails.UsernameNotFoundException
import org.springframework.stereotype.Service

@Service
class CustomUserDetailsService(
    private val userRepository: UserRepository
) : UserDetailsService {

    override fun loadUserByUsername(username: String): UserDetails {
        val user = userRepository.findByEmail(username)
            ?: throw UsernameNotFoundException("User not found with email: $username")
        return CustomUserDetails(
            id = user.id!!,
            tenantId = user.tenantId!!,
            email = user.email!!,
            passwordHash = user.passwordHash!!,
            role = user.role!!.name,
            isActive = user.isActive
        )
    }
}
