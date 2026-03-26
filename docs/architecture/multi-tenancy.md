# RepayIntel — Multi-Tenancy Design

## Model

Shared database with a `tenant_id` discriminator column on all tenant-scoped tables. All tenants share the same schema and connection pool. Isolation is enforced at the application layer.

## Tenant Context Propagation

1. **TenantFilter** (servlet filter, order=2) extracts the tenant ID from JWT claims on every authenticated request.
2. The extracted value is stored in **TenantContext**, a `ThreadLocal`-based holder accessible throughout the request lifecycle.
3. The context is cleared in a `finally` block to prevent leakage across pooled threads.

## Write Guard

**TenantInterceptor** operates at the Hibernate level:

- On **save** — automatically sets `tenantId` on new entities before they are persisted.
- On **flush** — verifies that the entity's `tenantId` matches the current `TenantContext`. Cross-tenant writes are rejected with an exception.

## Query Isolation

- All repository methods follow the `findByXxxAndTenantId()` naming convention, ensuring every query is scoped to the current tenant.
- **TenantSearchSpecification** is a base class for dynamic queries (Specification pattern). It appends a `tenantId` predicate automatically so that filterable list endpoints cannot bypass tenant isolation.

## Plan Enforcement

**PlanEnforcementService** enforces subscription tier limits server-side. Limits are checked before entity creation and reject requests that exceed the tenant's plan.

| Resource     | STARTER | PRO  | MAX       |
|--------------|---------|------|-----------|
| Investors    | Limited | Higher | Unlimited |
| Loans        | Limited | Higher | Unlimited |
| Users        | Limited | Higher | Unlimited |
| Currencies   | Limited | Higher | Unlimited |

Enforcement happens in service methods, not at the controller layer, to prevent bypass from internal calls.

## Known Gaps

- **KycDocumentRepository**, **LoanDocumentRepository**, and **NextOfKinRepository** do not include direct `tenantId` filters in their queries. They rely on parent entity validation (the owning investor or loan is tenant-checked before documents are accessed).
- **Scheduler queries** intentionally cross tenant boundaries to perform system-wide maintenance tasks (e.g., overdue loan detection, notification dispatch).
