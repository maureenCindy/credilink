package com.credilink.controller

import com.credilink.dto.request.OnboardingAgreementRequest
import com.credilink.dto.request.OnboardingInviteRequest
import com.credilink.dto.request.OnboardingStaffGroupsRequest
import com.credilink.dto.request.OnboardingWorkspaceRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.AgreementTemplateService
import com.credilink.service.OnboardingService
import com.credilink.service.TagAnalysisResult
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile

@RestController
@RequestMapping("/api/v1/onboarding")
@PreAuthorize("hasRole('OWNER')")
class OnboardingController(
    private val onboardingService: OnboardingService,
    private val agreementTemplateService: AgreementTemplateService,
) {

    @PostMapping("/workspace")
    fun saveWorkspace(
        @Valid @RequestBody request: OnboardingWorkspaceRequest,
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<Nothing>> {
        onboardingService.saveWorkspace(user.tenantId, user.id, request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Workspace saved", status = 200))
    }

    @PostMapping("/agreement")
    fun saveAgreement(
        @Valid @RequestBody request: OnboardingAgreementRequest,
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<Nothing>> {
        onboardingService.saveAgreement(user.tenantId, user.id, request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Agreement saved", status = 200))
    }

    @PostMapping("/staff-groups")
    fun saveStaffGroups(
        @Valid @RequestBody request: OnboardingStaffGroupsRequest,
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<Nothing>> {
        onboardingService.saveStaffGroups(user.tenantId, user.id, request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Staff groups saved", status = 200))
    }

    @PostMapping("/invite")
    fun sendInvitations(
        @Valid @RequestBody request: OnboardingInviteRequest,
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<Nothing>> {
        onboardingService.sendInvitations(user.tenantId, user.id, request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Invitations sent", status = 200))
    }

    @PostMapping("/agreement/analyze-template")
    fun analyzeTemplate(
        @RequestParam("file") file: MultipartFile,
    ): ResponseEntity<ApiResponse<TagAnalysisResult>> {
        val result = agreementTemplateService.analyzeTemplate(file)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Template analyzed", status = 200))
    }

    @PostMapping("/agreement/upload-template")
    fun uploadTemplate(
        @RequestParam("file") file: MultipartFile,
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<TagAnalysisResult>> {
        val result = agreementTemplateService.uploadTemplate(user.tenantId, user.id, file)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Template uploaded", status = 200))
    }

    @PostMapping("/complete")
    fun complete(
        @AuthenticationPrincipal user: CustomUserDetails,
    ): ResponseEntity<ApiResponse<Nothing>> {
        onboardingService.completeOnboarding(user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Onboarding complete", status = 200))
    }
}
