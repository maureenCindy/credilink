# IAM Plugin Fix Request — Bean Naming & JPA Integration Conflicts

**Date**: 2026-03-27
**Plugin Version**: `dev.mpofusindie:iam-spring-boot-starter:1.1.8`
**Blocker For**: RepayIntel IAM migration, Sprint 1 task 1.5
**Priority**: P0 — Cannot proceed with integration until resolved

---

## Problem Summary

When a Spring Boot host app adds `iam-spring-boot-starter` as a dependency and sets `iam.enabled: true`, the application fails to start due to **bean name collisions** and **JPA entity manager configuration conflicts**.

The IAM plugin uses generic class names (`AuthController`, `UserService`, `SecurityConfig`, etc.) that collide with same-named classes in the host app. This is a common issue for any Spring Boot app — these class names are near-universal.

---

## Issue 1: Bean Name Collisions (10 conflicts found)

**Root cause**: IAM's `@ComponentScan(basePackages = ["dev.mpofusindie.iam"])` registers beans with simple class names (e.g., `authController`, `userService`). When the host app has beans with the same simple names, Spring throws `ConflictingBeanDefinitionException`.

**Conflicts found in RepayIntel integration:**

| IAM Bean | Host App Bean | Type |
|----------|--------------|------|
| `dev.mpofusindie.iam.controller.auth.AuthController` | `com.credilink.controller.AuthController` | RestController |
| `dev.mpofusindie.iam.service.AuthService` | `com.credilink.service.AuthService` | Service |
| `dev.mpofusindie.iam.controller.management.UserController` | `com.credilink.controller.UserController` | RestController |
| `dev.mpofusindie.iam.service.UserService` | `com.credilink.service.UserService` | Service |
| `dev.mpofusindie.iam.repository.UserRepository` | `com.credilink.repository.UserRepository` | Repository |
| `dev.mpofusindie.iam.repository.TenantRepository` | `com.credilink.repository.TenantRepository` | Repository |
| `dev.mpofusindie.iam.controller.management.AuditLogController` | `com.credilink.controller.AuditLogController` | RestController |
| `dev.mpofusindie.iam.repository.AuditLogRepository` | `com.credilink.repository.AuditLogRepository` | Repository |
| `dev.mpofusindie.iam.service.AuditService` | `com.credilink.service.AuditService` | Service |
| `dev.mpofusindie.iam.config.OpenApiConfig` | `com.credilink.config.OpenApiConfig` | Configuration |
| `dev.mpofusindie.iam.config.SecurityConfig` | `com.credilink.config.SecurityConfig` | Configuration |
| `dev.mpofusindie.iam.security.RateLimitFilter` | `com.credilink.config.RateLimitFilter` | Component |
| `dev.mpofusindie.iam.controller.management.PermissionController` | `com.credilink.controller.PermissionController` | RestController |
| `dev.mpofusindie.iam.config.JpaAuditingConfig` (auditorAware bean) | `com.credilink.config.JpaAuditConfig` (auditorAware bean) | Bean |

**Fix required**: Prefix ALL IAM bean names with `iam` to avoid collisions. Two approaches:

### Option A — Explicit bean names (recommended)

```kotlin
// Controllers
@RestController("iamAuthController")
class AuthController { ... }

@RestController("iamUserController")
class UserController { ... }

// Services
@Service("iamAuthService")
class AuthService { ... }

@Service("iamUserService")
class UserService { ... }

// Repositories (Spring Data JPA)
@Repository("iamUserRepository")
interface UserRepository : JpaRepository<User, UUID> { ... }

// Configuration
@Configuration("iamSecurityConfig")
class SecurityConfig { ... }

@Configuration("iamOpenApiConfig")
class OpenApiConfig { ... }

// Filters
@Component("iamRateLimitFilter")
class RateLimitFilter { ... }
```

### Option B — Custom BeanNameGenerator (global)

Register a custom `BeanNameGenerator` in `IamAutoConfiguration` that prefixes all beans in `dev.mpofusindie.iam` packages with `iam_`:

```kotlin
@ComponentScan(
    basePackages = ["dev.mpofusindie.iam"],
    nameGenerator = IamBeanNameGenerator::class
)
```

---

## Issue 2: JPA Entity Manager Conflict

**Root cause**: IAM's `IamAutoConfiguration` declares:

```kotlin
@EntityScan(basePackages = ["dev.mpofusindie.iam.model"])
@EnableJpaRepositories(basePackages = ["dev.mpofusindie.iam.repository"])
```

When a host app also uses JPA (which every Spring Boot app does), these annotations conflict with the host app's entity scanning. The result is that Spring creates two competing entity manager configurations and fails with:

```
Cannot resolve reference to bean 'jpaSharedEM_entityManagerFactory'
```

**Fix required**: The plugin should NOT use `@EntityScan` and `@EnableJpaRepositories` on the auto-configuration class. Instead, it should let the **host app** include IAM's packages in its scanning, or use a programmatic approach.

### Recommended approach

Instead of declarative annotations on auto-configuration, register entity packages programmatically:

```kotlin
@AutoConfiguration
class IamAutoConfiguration : ImportBeanDefinitionRegistrar {
    override fun registerBeanDefinitions(
        importingClassMetadata: AnnotationMetadata,
        registry: BeanDefinitionRegistry
    ) {
        // Add IAM entity and repository packages to existing scan
    }
}
```

Or simpler — document that host apps must add IAM packages to their scanning:

```kotlin
// In host app's main class
@EntityScan(basePackages = ["com.myapp.entity", "dev.mpofusindie.iam.model"])
@EnableJpaRepositories(basePackages = ["com.myapp.repository", "dev.mpofusindie.iam.repository"])
```

But this puts burden on the consumer. Better to use `EntityScanPackages` and `AutoConfigurationPackages` internally.

---

## Issue 3: Flyway Migration Location Conflict

**Root cause**: IAM's migrations are at `classpath:db/migration` — the same default location Spring Boot uses. Any host app with Flyway migrations at the default location will have version number collisions (both start at V1).

**Fix required**: Move IAM's migrations to a namespaced location:

```
classpath:db/iam/migration/
```

Or prefix all IAM migration versions: `V1000__`, `V1001__`, etc.

**Workaround applied in RepayIntel**: Moved our migrations to `classpath:db/repayintel/` and created a second Flyway bean with separate history table. This works but is a workaround for a plugin issue.

---

## Issue 4: `corsConfigurationSource` Bean Conflict

IAM's `SecurityConfig` defines a `corsConfigurationSource` bean. This is a standard Spring Security bean name that many apps also define.

**Fix**: Name it `iamCorsConfigurationSource` or make it conditional:

```kotlin
@Bean
@ConditionalOnMissingBean(name = ["corsConfigurationSource"])
fun corsConfigurationSource(): CorsConfigurationSource { ... }
```

---

## Summary of Required Changes

| # | Change | Effort | Impact |
|---|--------|--------|--------|
| 1 | Prefix all IAM bean names with `iam` | Medium | Resolves all naming conflicts |
| 2 | Fix JPA entity scanning to merge with host app | Medium | Resolves entity manager conflict |
| 3 | Move Flyway migrations to namespaced location | Small | Avoids version number collisions |
| 4 | Make CORS bean conditional or named | Small | Avoids security config conflict |

**All changes are backward-compatible** — existing consumers don't inject IAM beans by name, so renaming doesn't break anything. Existing consumers don't share Flyway locations with IAM (it's a new issue when another Spring Boot app with Flyway adopts the plugin).

---

## Workarounds Applied in RepayIntel (Temporary)

While waiting for the plugin fix:

1. Added `@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false")` to RepayIntel's conflicting controllers and filters
2. Added explicit bean names (`appUserRepository`, `appAuditService`, etc.) to RepayIntel's conflicting services/repos
3. Moved RepayIntel Flyway migrations to `classpath:db/repayintel/` with separate Flyway bean for IAM
4. Added `spring.main.allow-bean-definition-overriding: true` for remaining conflicts
5. Set `iam.enabled: false` — **cannot proceed to Sprint 1.5 until plugin is fixed**

---

## Acceptance Criteria

After the plugin fix, the following should work:

```bash
# Host app with its own AuthController, UserService, SecurityConfig, UserRepository, etc.
# adds the IAM starter dependency:
implementation("dev.mpofusindie:iam-spring-boot-starter:1.x.x")

# Sets iam.enabled: true
# Application starts WITHOUT:
# - Bean name conflicts
# - JPA entity manager errors
# - Flyway version collisions
# Both host app and IAM endpoints accessible at their respective paths
```
