# RepayIntel — Data Model

## Core Entities and Relationships

```
Tenant (root)
  +-- Users                    (1:many)
  +-- Investors                (1:many)
  |     +-- Loans              (1:many)
  |     |     +-- RepaymentSchedules  (1:many)
  |     |     +-- Payments            (1:many)
  |     |     +-- LoanDocuments       (1:many)
  |     +-- KycDocuments       (1:many)
  |     +-- NextOfKin          (1:many)
  |     +-- PaymentMethods     (1:many)
  +-- Tasks                    (1:many)
  |     +-- TaskComments       (1:many)
  |     +-- TaskAttachments    (1:many)
  |     +-- TaskReminders      (1:many)
  |     +-- TaskStatusHistory  (1:many)
  +-- StaffGroups              (1:many)
  |     +-- StaffGroupMembers  (1:many, with entity permissions)
  +-- BillingTransactions      (1:many)
  +-- TenantEmailConfig        (1:1)
  +-- TenantSmsConfig          (1:1)
```

## Naming Conventions

- **Columns**: `snake_case` (mapped via `CamelCaseToUnderscoresNamingStrategy`)
- **Kotlin properties**: `camelCase`
- **Primary keys**: UUID, generated with `gen_random_uuid()`
- **Timestamps**: `TIMESTAMPTZ` for all date/time columns
- **Monetary values**: `DECIMAL(18,2)`

## Audit Fields

All entities include `created_at` and `updated_at` timestamps. Domain entities additionally track `created_by` and `updated_by` via JPA auditing, storing the user ID responsible for the change.

## Soft Delete

Not used. The platform performs hard deletes. Deletions are recorded in the `audit_logs` table for traceability.

## Indexes

Existing indexes cover:
- Tenant `slug` (unique)
- User `email` + `tenant_id` (unique compound)

Recommended additions (see backlog):
- Composite indexes on `(tenant_id, status)` for `loans`, `investors`, and `tasks` tables
- Indexes on foreign key columns used in frequent joins
