package com.credilink.permission

import jakarta.annotation.PostConstruct
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

@Component
class PermissionRegistryValidator {

    private val log = LoggerFactory.getLogger(javaClass)

    @PostConstruct
    fun validate() {
        PermissionRegistry.validateRegistryIntegrity()
        log.info(
            "PermissionRegistry validated: {} entities, {} total fields",
            PermissionRegistry.ENTITIES.size,
            PermissionRegistry.ENTITIES.values.sumOf { it.fields.size }
        )
    }
}
