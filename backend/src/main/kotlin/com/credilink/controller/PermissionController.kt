package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.PermissionMetadataResponse
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.service.PermissionMetadataService
import org.springframework.http.ResponseEntity
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/v1/permissions")
class PermissionController(
    private val permissionMetadataService: PermissionMetadataService,
    private val userRepository: UserRepository,
    private val staffGroupRepository: StaffGroupRepository
) {

    @GetMapping("/metadata")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getMetadata(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PermissionMetadataResponse>> {
        val metadata = when (user.role) {
            "OWNER" -> permissionMetadataService.getFullMetadata()
            "INVESTOR" -> throw AccessDeniedException("Investors must use the investor portal")
            else -> {
                val dbUser = userRepository.findById(user.id).orElse(null)
                val visibility = dbUser?.staffGroupId?.let { groupId ->
                    staffGroupRepository.findByIdAndTenantId(groupId, user.tenantId)
                        ?.fieldVisibility
                } ?: emptyMap()
                permissionMetadataService.getScopedMetadata(visibility)
            }
        }

        return ResponseEntity.ok(
            ApiResponse(data = metadata, message = "Success", status = 200)
        )
    }
}
