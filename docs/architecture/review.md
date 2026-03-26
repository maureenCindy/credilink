# RepayIntel — Architecture Review

**Date**: 2026-03-25
**Role**: Solutions Architect
**Skills applied**: system-design, system-saas, system-security, system-data

---

## Overall Assessment: Sound — with targeted risks to address

This is a well-structured, production-ready multi-tenant SaaS. The architecture is pragmatic — a modular monolith that matches the team size and scale. The major patterns (shared-schema tenancy, JWT auth, layered backend, feature-based frontend) are correct choices for this stage. The risks identified are specific and fixable, not structural.

---

## Architecture Overview

| Layer | Technology | Assessment |
|-------|-----------|------------|
| Frontend | React 19, TypeScript, Vite, TanStack Query, Zustand | Strong |
| Backend | Kotlin/Spring Boot 3.4, JPA/Hibernate | Strong |
| Database | PostgreSQL 16, Flyway (50 migrations) | Solid |
| Auth | JWT (access) + HttpOnly cookie (refresh), TOTP 2FA | Good |
| Multi-tenancy | Shared schema, `tenant_id` discriminator | Correct for scale |
| Payments | Yoco integration with webhook verification | Functional |
| Real-time | STOMP/WebSocket with polling fallback | Good |
| Deployment | Render (backend) + Vercel (frontend) | Cost-effective |

---

## Strengths

1. **Clean layering** — Controller -> Service -> Repository with constructor injection, DTOs, and proper transaction boundaries. 20 controllers, 30+ services, 25+ repositories — well decomposed.

2. **Multi-tenancy done right (mostly)** — `TenantContext` (ThreadLocal), `TenantFilter` (from JWT), `TenantInterceptor` (Hibernate write guard), `TenantAwareBaseEntity` base class. Defence in depth at the tenant layer.

3. **Security posture is strong** — BCrypt(12), AES-256-GCM at rest, JWT with short-lived access + refresh rotation, rate limiting on auth endpoints, TOTP 2FA, permission-based field masking (5-tier visibility).

4. **Plan enforcement server-side** — `PlanEnforcementService` enforces limits (investors, loans, users, currencies) per subscription tier. This is the right place for it.

5. **Frontend architecture is scalable** — Route-level code splitting, Zustand for client state, TanStack Query for server state with 5-min stale time, hierarchical query key factory for surgical cache invalidation. Permission-aware components and routes.

6. **Schema evolution is disciplined** — 50 Flyway migrations, immutable, no `repair-on-migrate`. UUIDs, `TIMESTAMPTZ`, `DECIMAL(18,2)` for money — all correct.

7. **Response shaping** — Permission-based field masking means staff see only what their group allows. This is a sophisticated pattern for a SaaS at this stage.

---

## Risks — Prioritised

### CRITICAL — Fix before next release

#### 1. Tenant isolation gaps in 3 repositories

| Repository | Method | Risk |
|-----------|--------|------|
| `KycDocumentRepository` | `findByInvestorId(investorId)` | No `tenantId` filter |
| `LoanDocumentRepository` | `findByLoanId(loanId)` | No `tenantId` filter |
| `NextOfKinRepository` | `findByInvestorId(investorId)` | No `tenantId` filter |

These rely on the caller validating the parent entity's tenant first. That's a single layer of defence — if any service method calls the repo directly without the parent check, it's a cross-tenant data leak.

**Fix**: Add `tenantId` parameter to all three. Belt and braces.

#### 2. Cross-tenant scheduler queries need verification

- `RepaymentScheduleRepository.findByDueDateBeforeAndStatus()` — no tenant filter
- `TaskReminderRepository.findByScheduledAtBeforeAndSentAtIsNull()` — no tenant filter

If these are used by background schedulers processing all tenants, this is intentional and fine. If they're ever called in a user-request context, it's a data leak.

**Action**: Verify and document the intent.

### HIGH — Fix this sprint

#### 3. No CI/CD pipeline

No GitHub Actions, no automated tests on push. Manual deploys to Render. For a multi-tenant financial platform, this is a risk. A broken migration or security regression could ship without automated gates.

#### 4. No observability stack

No Micrometer metrics, no APM, no centralized logging, no request correlation IDs. When (not if) a production issue hits, debugging will be difficult. At minimum: Actuator metrics + a log aggregator.

#### 5. No test files found in frontend

Vitest is configured but no test files exist. The backend has TestContainers setup but test coverage is unclear. For a financial platform, this is a liability.

### MEDIUM — Next sprint

#### 6. In-memory rate limiter won't scale

`RateLimitFilter` uses `ConcurrentHashMap` with cleanup only at 10k entries. Fine for single-instance Render, but won't work if you scale to multiple instances. Consider Redis-backed rate limiting when you add a second instance.

#### 7. Missing composite indexes

No composite indexes on `(tenant_id, status)` for high-frequency filtered queries on loans, investors, tasks. These will matter as tenant data grows.

**Recommended indexes**:
```sql
CREATE INDEX idx_loans_tenant_status ON loans(tenant_id, status);
CREATE INDEX idx_investors_tenant_status ON investors(tenant_id, status);
CREATE INDEX idx_tasks_tenant_status ON tasks(tenant_id, status);
```

#### 8. Default JWT secret in application.yml

The default is `change-me-in-production-must-be-at-least-256-bits`. While overridden by env vars in production, this default should be removed to prevent accidental use.

#### 9. Hibernate DDL warnings

The `audit_logs.after_state` / `before_state` columns can't be auto-cast to `jsonb`. These Hibernate `update` DDL warnings indicate a mismatch between entity mapping and actual schema. Harmless but noisy — fix the entity mapping or add a Flyway migration.

### INFORMATIONAL

#### 10. No accessibility audit

No `aria-*` attributes observed. If this platform will serve regulated financial institutions, WCAG compliance may be required.

#### 11. Frontend error boundaries on lazy routes

Failed chunk loads (network issues during deploy) aren't caught separately. A `React.lazy` error boundary would prevent blank screens.

#### 12. WebSocket reconnection

Fixed 5s delay. Exponential backoff would be more resilient under sustained connectivity issues.

---

## SaaS Architecture Review

| Dimension | Assessment |
|-----------|-----------|
| **Tenancy model** | Shared schema with `tenant_id` — correct for current scale (dozens of tenants). Migration path to schema-per-tenant exists if needed for enterprise customers. |
| **Isolation risks** | 3 repositories missing `tenant_id` filter (see Critical #1). Scheduler queries cross tenant boundaries (see Critical #2). |
| **Billing/entitlement** | Plan enforcement server-side in `PlanEnforcementService`. Yoco checkout flow with webhook-driven tier upgrades. Upgrade-only (no downgrade). Solid. |
| **Scalability risks** | In-memory rate limiter (single instance only). No per-tenant connection limits or query timeouts. No noisy-neighbour detection. These matter at 100+ tenants. |
| **Onboarding** | Multi-step onboarding flow with store persistence. Owner redirected to onboarding if not completed. Good activation design. |

---

## Security Review

**Critical**: None (tenant gap is data integrity, not auth bypass)

**High**:
- Tenant isolation gaps in 3 repositories — cross-tenant data access possible via indirect path

**Medium**:
- Default JWT secret in config — remove the default entirely
- Rate limiter memory leak potential at high traffic

**Informational**:
- CSRF disabled (correct for stateless JWT)
- Refresh token in HttpOnly cookie (correct)
- No API key auth (fine for current architecture, needed if you add integrations)

---

## Data Model Review

**Strengths**: UUIDs, `TIMESTAMPTZ`, `DECIMAL(18,2)` for money, immutable audit logs, Flyway-managed migrations, `NOT NULL` constraints enforced

**Modeling issues**: Hibernate `jsonb` column type mismatch on `audit_logs`

**Query risks**: Missing composite indexes on `(tenant_id, status)` for core tables. As data grows past 100k rows per tenant, filtered queries will slow down.

---

## Recommended Actions — Summary

| Priority | Action | Effort |
|----------|--------|--------|
| P0 | Add `tenantId` to KycDocument, LoanDocument, NextOfKin repos | Small |
| P0 | Verify & document cross-tenant scheduler queries | Small |
| P1 | Set up GitHub Actions (build + test on PR) | Medium |
| P1 | Add Micrometer metrics + request correlation IDs | Medium |
| P1 | Write tests for critical paths (auth, tenant isolation, payments) | Medium |
| P2 | Add composite indexes on tenant-scoped tables | Small |
| P2 | Remove default JWT secret from application.yml | Tiny |
| P2 | Fix Hibernate `jsonb` column mapping on audit_logs | Small |
| P3 | Redis-backed rate limiting (when scaling to 2+ instances) | Medium |
| P3 | Frontend accessibility audit | Medium |
| P3 | Lazy route error boundaries | Small |

---

## Bottom Line

This is a well-designed SaaS for its stage. The architecture is pragmatic, the tenancy model is correct, and the security posture is strong. The critical items are specific and fixable — they're gaps in coverage, not structural flaws. The biggest operational risk is the lack of CI/CD and observability, which should be addressed before scaling the customer base.
