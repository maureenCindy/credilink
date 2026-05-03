package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.InviteMemberRequest
import com.credilink.service.MemberResponse
import com.credilink.iam.PortfolioScopeManager
import com.credilink.service.PortfolioMemberService
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

data class InviteRequest(
    @field:NotBlank(message = "Email is required")
    @field:Email(message = "Invalid email")
    val email: String,

    @field:NotBlank(message = "Role is required")
    val role: String
)

data class ReassignRoleRequest(
    @field:NotBlank(message = "Role is required")
    val role: String
)

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/members")
class PortfolioMemberController(
    private val memberService: PortfolioMemberService,
    private val portfolioScopeManager: PortfolioScopeManager,
    private val portfolioRoleRepository: com.credilink.repository.PortfolioRoleRepository,
) {

    @GetMapping("/me")
    fun getMyMembership(
        @PathVariable portfolioId: UUID
    ): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val auth = AuthContext.current()
        val member = memberService.getMyMembership(portfolioId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = member, message = "Success", status = 200))
    }

    @GetMapping
    fun listMembers(
        @PathVariable portfolioId: UUID,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<MemberResponse>>> {
        val auth = AuthContext.current()
        val (members, pagination) = memberService.listMembers(portfolioId, auth.tenantId, pageable)
        return ResponseEntity.ok(ApiResponse(data = members, message = "Success", status = 200, pagination = pagination))
    }

    /**
     * Returns "who can be assigned work in this portfolio" — portfolio members PLUS the
     * tenant Owner (who has implicit access to every portfolio and never appears in the
     * portfolio_member table). Use this for assignee dropdowns instead of `/members`, which
     * silently drops the Owner.
     */
    @GetMapping("/assignable")
    fun listAssignableUsers(
        @PathVariable portfolioId: UUID,
    ): ResponseEntity<ApiResponse<List<MemberResponse>>> {
        val auth = AuthContext.current()
        val users = memberService.getAssignableUsers(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = users, message = "Success", status = 200))
    }

    @PostMapping("/invite")
    fun inviteMember(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: InviteRequest
    ): ResponseEntity<ApiResponse<MemberResponse>> {
        val auth = AuthContext.current()
        val member = memberService.inviteMember(
            portfolioId = portfolioId,
            tenantId = auth.tenantId,
            inviterId = auth.userId,
            request = InviteMemberRequest(email = request.email, role = request.role)
        )

        // Sync IAM after transaction commits — non-fatal if user doesn't exist in IAM yet
        try {
            val role = portfolioRoleRepository.findByPortfolioIdAndName(portfolioId, request.role)
            if (role != null) {
                portfolioScopeManager.assignScopedRole(auth.tenantId, portfolioId, UUID.fromString(member.userId), role.iamRoleName)
            }
        } catch (_: Exception) {
            // New user not in IAM yet — will be synced when they accept invite
        }

        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = member, message = "Invitation sent", status = 201))
    }

    @PostMapping("/{memberId}/resend-invite")
    fun resendInvite(
        @PathVariable portfolioId: UUID,
        @PathVariable memberId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        memberService.resendInvite(portfolioId, memberId, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Invitation resent", status = 200))
    }

    @PatchMapping("/{memberId}/role")
    fun reassignRole(
        @PathVariable portfolioId: UUID,
        @PathVariable memberId: UUID,
        @Valid @RequestBody request: ReassignRoleRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        memberService.reassignRole(portfolioId, memberId, auth.tenantId, request.role)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Role updated", status = 200))
    }

    @DeleteMapping("/{memberId}")
    fun removeMember(
        @PathVariable portfolioId: UUID,
        @PathVariable memberId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        memberService.removeMember(portfolioId, memberId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Member removed", status = 200))
    }

    @PostMapping("/{memberId}/suspend")
    fun suspendMember(
        @PathVariable portfolioId: UUID,
        @PathVariable memberId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        memberService.suspendMember(portfolioId, memberId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Member suspended", status = 200))
    }
}
