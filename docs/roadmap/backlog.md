# RepayIntel — Technical Backlog

Prioritized findings from the architecture review.

## P0 — Critical

- **Tenant isolation gaps**: Add `tenantId` filtering to `KycDocumentRepository`, `LoanDocumentRepository`, and `NextOfKinRepository`. These repositories currently lack tenant scoping and could expose cross-tenant data.
- **Scheduler query audit**: Verify and document that `RepaymentScheduleRepository` and `TaskReminderRepository` queries used by scheduled jobs are correctly scoped or intentionally cross-tenant.

## P1 — High

- **CI/CD**: Set up GitHub Actions pipeline — build, test, and lint on every pull request.
- **Observability**: Add Micrometer metrics and request correlation IDs for tracing across services.
- **Test coverage**: Write tests for critical paths: authentication, tenant isolation, and payment processing.
- **IAM plugin adoption**: Migrate auth/authorization to the IAM plugin pattern (see `roadmap/iam-plugin-adoption.md`).

## P2 — Medium

- **Database indexes**: Add composite indexes on `(tenant_id, status)` for `loans`, `investors`, and `tasks` tables.
- **JWT secret**: Remove the default JWT secret from `application.yml`; require it via environment variable.
- **Audit log mapping**: Fix Hibernate jsonb column mapping on `audit_logs` (`after_state`, `before_state` columns).
- **Rate limiting**: Implement Redis-backed rate limiting when scaling to two or more backend instances.

## P3 — Low

- **Accessibility**: Frontend WCAG compliance audit.
- **Route error boundaries**: Add lazy route error boundaries to handle chunk load failures gracefully.
- **WebSocket reconnection**: Implement exponential backoff for WebSocket reconnection logic.
- **Package rename**: Rename Java package from `com.credilink` to `com.repayintel`.
