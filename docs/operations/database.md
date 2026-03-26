# RepayIntel — Database Guide

## Engine

PostgreSQL 16, managed via Docker in local and staging environments.

## Migrations

- **Tool**: Flyway
- **Location**: `backend/src/main/resources/db/migration/`
- **Count**: 50 versioned migrations (V1 through V50)
- **Execution**: Runs automatically on backend startup
- **Strict mode**: `repair-on-migrate: false` — failed migrations must be resolved manually

## Key Schema Patterns

- **Primary keys**: UUID, generated with `gen_random_uuid()`
- **Timestamps**: `TIMESTAMPTZ` for all date/time columns
- **Monetary values**: `DECIMAL(18,2)`
- **Tenant isolation**: `tenant_id` column on all tenant-scoped tables
- **Naming**: `snake_case` for columns and tables

## Core Tables

| Category       | Tables                                                              |
|----------------|---------------------------------------------------------------------|
| Platform       | `tenants`, `users`, `shedlock`                                      |
| Investors      | `investors`, `kyc_documents`, `next_of_kin`, `payment_methods`      |
| Loans          | `loans`, `repayment_schedules`, `payments`, `loan_documents`        |
| Tasks          | `tasks`, `task_comments`, `task_attachments`, `task_reminders`      |
| Operations     | `notifications`, `audit_logs`, `staff_groups`, `staff_group_members`|
| Billing        | `billing_transactions`                                              |

## Adding a Migration

1. Create a new file: `backend/src/main/resources/db/migration/V{next}__description.sql`
2. Use `snake_case` for the description portion of the filename.
3. Always include `tenant_id` on tenant-scoped tables.
4. Add indexes for `tenant_id` combined with frequently filtered columns (e.g., `status`).
5. Test locally before pushing — Flyway will reject out-of-order or duplicate versions.

## Distributed Locking

The `shedlock` table (added in V50) supports ShedLock, which prevents duplicate execution of scheduled jobs when running multiple backend instances.
