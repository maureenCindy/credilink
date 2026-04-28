package com.credilink.iam

import com.credilink.repository.TenantRepository
import dev.mpofusindie.iam.security.IamUserDetails
import dev.mpofusindie.iam.security.RequiresPermission
import dev.mpofusindie.iam.service.PermissionResolverService
import dev.mpofusindie.iam.spi.IamScopeResolver
import jakarta.servlet.http.HttpServletRequest
import org.aspectj.lang.ProceedingJoinPoint
import org.aspectj.lang.annotation.Around
import org.aspectj.lang.annotation.Aspect
import org.aspectj.lang.reflect.MethodSignature
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.core.context.SecurityContextHolder
import java.util.UUID

/**
 * Overrides the IAM library's PermissionEnforcementInterceptor (registered under the same
 * bean name via IamPermissionInterceptorOverrideConfig) to add a tenant Owner bypass.
 *
 * The default IAM aspect denies any user without a matching IAM-scoped role permission — but
 * in our model tenant Owners deliberately have no portfolio_member row and no IAM-scoped role
 * assignment (they get god-mode via StaffPermissionService.hasAccess). Without this override,
 * every @RequiresPermission endpoint returns 403 for the Owner and the frontend renders empty.
 *
 * Not @Component — the IAM interceptor uses @Component("iamPermissionEnforcementInterceptor")
 * which collides with any other @Component sharing that name during scanning, regardless of
 * spring.main.allow-bean-definition-overriding. Registering as a @Bean in a @Configuration
 * happens after component scanning, where the override flag does take effect.
 */
@Aspect
class RepayIntelPermissionEnforcementInterceptor(
    private val permissionResolverService: PermissionResolverService,
    private val tenantRepository: TenantRepository
) {

    private val log = LoggerFactory.getLogger(javaClass)

    @Autowired(required = false)
    private var scopeResolver: IamScopeResolver? = null

    @Autowired(required = false)
    private var request: HttpServletRequest? = null

    @Around("@annotation(dev.mpofusindie.iam.security.RequiresPermission)")
    fun enforce(joinPoint: ProceedingJoinPoint): Any? {
        val annotation = extractAnnotation(joinPoint)
        val userDetails = extractUserDetails()

        // Tenant Owner bypass — Owners don't get a portfolio_member row in our model, so they
        // don't have IAM-scoped roles either. Without this short-circuit, the IAM resolver
        // returns no features → @RequiresPermission denies → frontend shows empty list.
        if (isTenantOwner(userDetails)) {
            return joinPoint.proceed()
        }

        val scopeId = resolveScopeId(annotation, joinPoint)
        val resolved = permissionResolverService.resolve(userDetails.userId, userDetails.tenantId, scopeId)

        val resource = annotation.resource
        val action = annotation.action
        val field = annotation.field.ifBlank { null }

        if (field != null) {
            val fieldAccess = resolved.fieldAccess[resource]?.get(field)
            if (fieldAccess == null || !fieldAccess.visible) {
                log.warn("Access denied: user {} attempted {}:{}:{}", userDetails.userId, resource, action, field)
                throw AccessDeniedException("Access denied: $action on $resource.$field")
            }
        } else {
            val feature = resolved.features[resource]
            if (feature == null || !feature.access) {
                log.warn("Access denied: user {} attempted {}:{} — no feature access", userDetails.userId, resource, action)
                throw AccessDeniedException("Access denied: $action on $resource")
            }

            val allActions = feature.actions.crud + feature.actions.crossCutting + feature.actions.workflow
            if (action !in allActions) {
                log.warn("Access denied: user {} attempted {}:{} — action not allowed", userDetails.userId, resource, action)
                throw AccessDeniedException("Access denied: $action on $resource")
            }
        }

        return joinPoint.proceed()
    }

    private fun isTenantOwner(userDetails: IamUserDetails): Boolean = try {
        tenantRepository.findById(userDetails.tenantId).orElse(null)?.ownerUserId == userDetails.userId
    } catch (_: Exception) { false }

    private fun resolveScopeId(annotation: RequiresPermission, joinPoint: ProceedingJoinPoint): UUID? {
        if (annotation.scopeParam.isNotEmpty()) {
            val signature = joinPoint.signature as MethodSignature
            val paramNames = signature.parameterNames
            val paramIndex = paramNames.indexOf(annotation.scopeParam)
            if (paramIndex >= 0) {
                return joinPoint.args[paramIndex] as? UUID
            }
            log.warn("scopeParam '{}' not found in method parameters of {}", annotation.scopeParam, signature.method.name)
            return null
        }

        val resolver = scopeResolver ?: return null
        val req = request ?: return null
        return resolver.resolveScope(req)?.scopeId
    }

    private fun extractAnnotation(joinPoint: ProceedingJoinPoint): RequiresPermission {
        val signature = joinPoint.signature as MethodSignature
        return signature.method.getAnnotation(RequiresPermission::class.java)
    }

    private fun extractUserDetails(): IamUserDetails {
        val authentication = SecurityContextHolder.getContext().authentication
            ?: throw AccessDeniedException("No authentication context")

        val principal = authentication.principal
        if (principal !is IamUserDetails) {
            throw AccessDeniedException("Invalid authentication principal")
        }

        return principal
    }
}
