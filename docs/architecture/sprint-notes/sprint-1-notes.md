# Sprint 1 Notes — Infrastructure & Plugin Bootstrap

**Date**: 2026-03-27
**Branch**: `feat/iam-migration`
**Plugin Version**: Started at 1.1.8, ended at 1.2.2

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 1.1 | `748ad14` | feat(infra): add Redis service to docker-compose |
| 1.2 | `1d78a69` | feat(deps): add iam-spring-boot-starter and spring-data-redis |
| — | `af59fc7` | fix(config): restore original credilink database naming |
| 1.3 | `09379a0` | feat(config): add IAM plugin configuration (disabled) |
| 1.4 | `11d851e` | feat(db): separate Flyway migrations for IAM and RepayIntel |
| 1.5 | `308c017` | feat(iam): prepare bean coexistence + log plugin fix request |
| 1.5 | `c87c050` | feat(iam): enable IAM plugin v1.2.2 alongside existing auth |
| 1.6 | `06f6f75` | feat(iam): configure IAM to permit RepayIntel public endpoints |

---

## Decision Log

### D1: Dual Flyway Instances with Separate History Tables

**Decision**: RepayIntel migrations at `classpath:db/repayintel` with `flyway_schema_history`. IAM migrations at `classpath:db/iam/migration` with `iam_flyway_schema_history`. RepayIntel runs first via `FlywayMigrationStrategy`.

**Why**: Both systems used V1+ numbering at `classpath:db/migration`. Separate history tables avoid version collisions entirely.

**Trade-off**: Extra config complexity (IamFlywayConfig bean), but zero coupling between the two migration streams. Each can be versioned and rolled back independently.

### D2: RepayIntel Migrations Add IAM Columns to Shared Tables

**Decision**: V51 (`add_iam_columns_to_existing_tables.sql`) adds IAM-required columns (`auth_provider`, `external_id`, `version`, `created_by`, `updated_by`, etc.) to RepayIntel's `tenants` and `users` tables.

**Why**: Both IAM and RepayIntel share `tenants` and `users` tables (by design — linked via `external_id`). IAM's V1/V2 use `CREATE TABLE IF NOT EXISTS` so they skip creation, but IAM's entities expect certain columns to exist.

**Trade-off**: RepayIntel takes ownership of the shared table schema. IAM columns must be manually added when upgrading IAM. Acceptable because shared tables are the bridge between the two systems.

### D3: Explicit JPA Entity Names for Collision Avoidance

**Decision**: RepayIntel entities that share class names with IAM entities get explicit `@Entity(name = "AppUser")`, `@Entity(name = "AppTenant")`, `@Entity(name = "AppAuditLog")`.

**Why**: JPA requires unique entity names within a persistence unit. Both systems have `User`, `Tenant`, and `AuditLog` entities mapped to different tables.

**Impact**: JPQL queries must use `AppUser` instead of `User`. Only one query affected (`clearStaffGroupAssignments`). Spring Data derived queries are unaffected (they use the entity class, not the name).

### D4: Bean Overriding Enabled for Coexistence Phase

**Decision**: `spring.main.allow-bean-definition-overriding: true` in dev profile.

**Why**: Despite IAM v1.2.0+ prefixing bean names, some beans (like `corsConfigurationSource`, `auditorAware`) still collide. Bean overriding lets the later-loaded bean win.

**Risk**: If IAM overrides a RepayIntel bean we need, behavior silently changes. Mitigated by `@ConditionalOnProperty` on RepayIntel auth beans that should back off when IAM is enabled.

**Planned removal**: Sprint 7 cleanup removes all duplicate beans, eliminating the need for overriding.

### D5: @ConditionalOnProperty Pattern for Auth Bean Coexistence

**Decision**: RepayIntel's auth-related beans (`SecurityConfig`, `JwtAuthFilter`, `TenantFilter`, `AuthController`, `RateLimitFilter`, `UserController`, `PermissionController`, `AuditLogController`, `JpaAuditConfig`, `OpenApiConfig`) annotated with `@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)`.

**Why**: When IAM is enabled, these beans must not exist (IAM provides replacements). When IAM is disabled (default), RepayIntel's auth works as before. `matchIfMissing = true` ensures backward compatibility.

**Rollback**: Set `iam.enabled: false` and all original beans reactivate immediately.

---

## Lessons Learned

### L1: Plugin Bean Naming is Critical for Adoption

IAM v1.1.8 used generic bean names (`authController`, `userService`, `securityConfig`) that conflicted with every host app. This blocked integration until v1.2.0 prefixed all beans with `iam`. **Takeaway**: Any Spring Boot plugin that uses `@ComponentScan` MUST prefix its bean names. Generic names like `UserService` are guaranteed to collide.

### L2: Shared Tables Need Explicit Column Management

IAM and RepayIntel share `tenants` and `users`. IAM's `CREATE TABLE IF NOT EXISTS` correctly skips creation, but subsequent `ALTER TABLE ADD COLUMN` (without `IF NOT EXISTS`) fails when columns already exist. v1.2.1 fixed this. **Takeaway**: All DDL in a plugin should be idempotent — `IF NOT EXISTS` on everything.

### L3: JPA Entity Name Collisions Are Silent Until Runtime

Both systems having a `User` entity compiles fine but fails at JPA initialization with "entity names must be distinct." This isn't caught by `compileKotlin` or even basic Spring context loading — it only surfaces when Hibernate initializes. **Takeaway**: When integrating a JPA plugin, check entity name collisions early.

### L4: `ddl-auto: update` Catches Column Mapping Mistakes

The investor→lender rename incorrectly changed `@Column(name = "max_investors")` to `@Column(name = "max_lenders")` in `SubscriptionPlan.kt`. Hibernate's `ddl-auto: update` caught this immediately by trying to add the non-existent column. **Takeaway**: DB column names in `@Column` annotations are schema contracts, not domain terminology. They should NOT be renamed during terminology migrations.

### L5: `audit_logs` is a Universal Table Name

IAM's `audit_logs` table had completely different columns than RepayIntel's (`actor_id` vs `user_id`, `old_value` vs `before_state`). `CREATE TABLE IF NOT EXISTS` skipped creation, but index creation on `actor_id` failed. v1.2.2 renamed to `iam_audit_logs`. **Takeaway**: Any plugin table likely to exist in host apps (`audit_logs`, `sessions`, `notifications`) should be prefixed.

### L6: Flyway baselineOnMigrate is Required for Second Instance

When IAM's Flyway runs second (after RepayIntel has created tables), the schema is non-empty but IAM's history table doesn't exist yet. Without `baselineOnMigrate: true`, Flyway refuses to run. **Takeaway**: Always enable baseline for plugin Flyway instances that run after the host app's migrations.

---

## Plugin Fix Requests Filed

| Version | Fix | Document |
|---------|-----|----------|
| v1.2.0 | Prefix all bean names with `iam` | [fix-request.md](../roadmap/iam-plugin-fix-request.md) |
| v1.2.1 | Idempotent migrations (IF NOT EXISTS, ON CONFLICT) | [fix-request-v2.md](../roadmap/iam-plugin-fix-request-v2.md) |
| v1.2.2 | Rename audit_logs → iam_audit_logs | [fix-request-v3.md](../roadmap/iam-plugin-fix-request-v3.md) |

---

## Sprint Exit State

- IAM plugin v1.2.2 running alongside RepayIntel auth
- Both Flyway instances execute (51 RepayIntel + 4 IAM)
- IAM endpoints accessible at `/api/iam/v1/`
- RepayIntel auth still active (via `@ConditionalOnProperty`)
- Protected endpoints return 401 (IAM security chain active)
- Public endpoints (Swagger, webhook, etc.) return 200
- Redis running for IAM permission caching
- Ready for Sprint 2 (SPI extension beans)
