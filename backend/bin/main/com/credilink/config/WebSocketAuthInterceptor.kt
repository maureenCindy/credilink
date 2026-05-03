package com.credilink.config

import dev.mpofusindie.iam.security.JwtTokenService
import org.slf4j.LoggerFactory
import org.springframework.messaging.Message
import org.springframework.messaging.MessageChannel
import org.springframework.messaging.simp.stomp.StompCommand
import org.springframework.messaging.simp.stomp.StompHeaderAccessor
import org.springframework.messaging.support.ChannelInterceptor
import org.springframework.messaging.support.MessageHeaderAccessor
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.stereotype.Component

@Component
class WebSocketAuthInterceptor(
    private val jwtTokenService: JwtTokenService
) : ChannelInterceptor {

    private val log = LoggerFactory.getLogger(javaClass)

    override fun preSend(message: Message<*>, channel: MessageChannel): Message<*>? {
        val accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor::class.java)
            ?: return message

        if (accessor.command == StompCommand.CONNECT) {
            val token = accessor.getFirstNativeHeader("Authorization")
                ?.removePrefix("Bearer ")
                ?: accessor.getFirstNativeHeader("token")

            if (token != null) {
                try {
                    val claims = jwtTokenService.validateToken(token)
                    val userId = jwtTokenService.getUserIdFromToken(token)
                    val role = claims["role"] as? String ?: "STAFF"

                    val authentication = UsernamePasswordAuthenticationToken(
                        userId.toString(),
                        null,
                        listOf(org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_$role"))
                    )
                    accessor.user = authentication
                    log.debug("WebSocket CONNECT authenticated for user {}", userId)
                } catch (e: Exception) {
                    log.warn("WebSocket CONNECT with invalid token: {}", e.message)
                }
            } else {
                log.warn("WebSocket CONNECT with missing token")
            }
        }

        return message
    }
}
