# RepayIntel — Data Model v2 (Clean Schema)

**Informed by:** system-data (modeling, access patterns), system-saas (multitenancy, billing), system-security (auth patterns)

**Key principles applied:**
- NUMERIC for all money (never float)
- TIMESTAMPTZ everywhere (timezone-aware)
- Soft delete for financial records (regulatory)
- Immutable repayment schedules (the plan) separate from payments (what happened)
- Portfolio as data boundary, tenant for billing
- Global user identity (one email = one user)
- Append-only for payments and audit logs
- NOT NULL by default, nullable only with explicit meaning
- ON DELETE RESTRICT for core financial entities

---

## 1. Identity & Tenancy

### `tenants`
Billing unit + workspace settings. NOT a data isolation boundary.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| name | VARCHAR(255) | NOT NULL | Organization name |
| slug | VARCHAR(100) | NOT NULL UNIQUE | URL-friendly identifier |
| subscription_tier | VARCHAR(20) | NOT NULL DEFAULT 'STARTER' | STARTER, PRO, MAX |
| status | VARCHAR(20) | NOT NULL DEFAULT 'ACTIVE' | ACTIVE, SUSPENDED, CANCELLED |
| owner_user_id | UUID FK→users | | Account owner |
| billing_currency | VARCHAR(3) | NOT NULL DEFAULT 'USD' | What they pay in |
| country | VARCHAR(50) | | |
| timezone | VARCHAR(50) | NOT NULL DEFAULT 'Africa/Harare' | |
| fiscal_year_start_month | INT | NOT NULL DEFAULT 1 | 1-12 |
| date_format | VARCHAR(50) | NOT NULL DEFAULT 'DD/MM/YYYY' | |
| number_format | VARCHAR(50) | NOT NULL DEFAULT '1,234.56' | |
| brand_color | VARCHAR(7) | DEFAULT '#18181b' | |
| logo_url | VARCHAR(500) | | |
| tagline | VARCHAR(255) | | |
| phone | VARCHAR(20) | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Removed from v1:** `task_reminder_days_before` (replaced by portfolio rules), `preferred_currency` renamed to `billing_currency` for clarity, `notification_channel` (moved to portfolio level).

### `users`
Global identity. One record per email address worldwide.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| email | VARCHAR(255) | NOT NULL **UNIQUE** | Global uniqueness — the identity anchor |
| first_name | VARCHAR(100) | NOT NULL | |
| last_name | VARCHAR(100) | NOT NULL | |
| phone | VARCHAR(20) | | |
| tenant_id | UUID FK→tenants | **NULLABLE** | Home tenant (billing owner). Null = invited but not signed up |
| status | VARCHAR(30) | NOT NULL DEFAULT 'Active' | Active, Pending, Suspended |
| is_active | BOOLEAN | NOT NULL DEFAULT true | |
| auth_provider | VARCHAR(50) | NOT NULL DEFAULT 'otp' | otp, google |
| external_id | VARCHAR(255) | | Links to IAM user record |
| google_id | VARCHAR(255) | UNIQUE | Google OAuth subject ID |
| invite_token | VARCHAR(255) | | Pending invitation token |
| invite_token_expires_at | TIMESTAMPTZ | | |
| otp_code | VARCHAR(255) | | Current OTP (should be encrypted) |
| otp_expires_at | TIMESTAMPTZ | | |
| totp_secret | VARCHAR(255) | | 2FA TOTP secret (encrypted) |
| is_2fa_enabled | BOOLEAN | NOT NULL DEFAULT false | |
| last_login_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Removed from v1:** `role` (OWNER/STAFF/LENDER — replaced by portfolio-scoped roles), `staff_group_id`, `investor_id`/`lender_id`, `status_reason`.

---

## 2. Portfolio Layer

### `portfolios`
The **data boundary**. All business resources scoped here.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| tenant_id | UUID FK→tenants | NOT NULL | Which tenant owns this (for billing/plan limits) |
| owner_id | UUID FK→users | NOT NULL | Portfolio creator |
| name | VARCHAR(100) | NOT NULL | |
| description | TEXT | | |
| default_currency | VARCHAR(3) | NOT NULL DEFAULT 'USD' | Currency for loans/payments in this portfolio |
| portfolio_type | VARCHAR(100) | | **Freetext** — owner defines (e.g. "Personal Loans", "SME") |
| status | VARCHAR(20) | NOT NULL DEFAULT 'ACTIVE' | ACTIVE, ARCHIVED |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| notification_channels | VARCHAR(100) | DEFAULT 'email' | Enabled channels (comma-sep) |
| quiet_hours_start | VARCHAR(5) | DEFAULT '22:00' | |
| quiet_hours_end | VARCHAR(5) | DEFAULT '07:00' | |
| max_reminders_per_loan | INT | NOT NULL DEFAULT 5 | |
| verdict_green_max_rate | NUMERIC(5,2) | DEFAULT 6.00 | Calculator threshold |
| verdict_green_max_tenor | INT | DEFAULT 12 | |
| verdict_amber_max_rate | NUMERIC(5,2) | DEFAULT 10.00 | |
| verdict_amber_max_tenor | INT | DEFAULT 24 | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Unique:** (tenant_id, name)
**Removed:** `brand_color`, `logo_url`, `agreement_mode`, `agreement_template_path` — these live on tenant or document templates.

### `portfolio_roles`
Role definitions per portfolio. System roles seeded on creation, editable by admins.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | NOT NULL, ON DELETE CASCADE | |
| name | VARCHAR(50) | NOT NULL | Admin, Finance, Loan Officer, Auditor, Viewer |
| description | TEXT | | |
| is_system | BOOLEAN | NOT NULL DEFAULT false | System roles can't be deleted but CAN be edited |
| permissions | JSONB | NOT NULL DEFAULT '{}' | UI matrix: resource→{enabled, actions[], fieldVisibility{}} |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Unique:** (portfolio_id, name)

### `portfolio_members`
Who can access what. Cross-tenant — user_id is global.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | NOT NULL, ON DELETE CASCADE | |
| user_id | UUID FK→users | NOT NULL | Global user ID |
| portfolio_role_id | UUID FK→portfolio_roles | NOT NULL | |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING' | PENDING, ACTIVE, SUSPENDED |
| invited_by | UUID FK→users | | Who invited them |
| accepted_at | TIMESTAMPTZ | | When they accepted (null = pending) |
| suspended_at | TIMESTAMPTZ | | When suspended |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Unique:** (portfolio_id, user_id)

---

## 3. Core Business Data (Portfolio-Scoped)

### `lenders`
The party who provides funds. Scoped to portfolio.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | NOT NULL, ON DELETE RESTRICT | **Primary scope** |
| tenant_id | UUID FK→tenants | NOT NULL | For plan limit enforcement |
| lender_code | VARCHAR(20) | NOT NULL | Auto-generated |
| lender_type | VARCHAR(20) | NOT NULL DEFAULT 'INDIVIDUAL' | INDIVIDUAL, CORPORATE |
| first_name | VARCHAR(100) | NOT NULL | |
| surname | VARCHAR(100) | NOT NULL | |
| email | VARCHAR(255) | | |
| phone | VARCHAR(20) | | |
| id_number | VARCHAR(50) | | National ID / passport |
| address | TEXT | | |
| company_name | VARCHAR(255) | | Required for CORPORATE type |
| status | VARCHAR(20) | NOT NULL DEFAULT 'ACTIVE' | ACTIVE, INACTIVE, SUSPENDED |
| preferred_currency | VARCHAR(3) | DEFAULT 'USD' | |
| notification_channel | VARCHAR(50) | DEFAULT 'email' | |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| created_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| deleted_at | TIMESTAMPTZ | | Soft delete |

### `lender_payment_methods`

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| lender_id | UUID FK→lenders | NOT NULL, ON DELETE CASCADE | |
| method | VARCHAR(20) | NOT NULL | BANK_TRANSFER, MOBILE_MONEY, CASH, OTHER |
| label | VARCHAR(100) | NOT NULL | |
| account_name | VARCHAR(255) | | |
| account_number | VARCHAR(255) | | **Encrypted at rest** |
| bank_name | VARCHAR(255) | | |
| branch_code | VARCHAR(50) | | |
| mobile_provider | VARCHAR(50) | | |
| currency | VARCHAR(3) | NOT NULL | |
| is_default | BOOLEAN | NOT NULL DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `next_of_kin`

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| lender_id | UUID FK→lenders | NOT NULL, ON DELETE CASCADE | |
| full_name | VARCHAR(255) | NOT NULL | |
| relationship | VARCHAR(100) | | |
| phone | VARCHAR(20) | | |
| email | VARCHAR(255) | | |
| address | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `loans`

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | NOT NULL, ON DELETE RESTRICT | **Primary scope** |
| tenant_id | UUID FK→tenants | NOT NULL | For plan limit enforcement |
| loan_code | VARCHAR(20) | NOT NULL | Auto-generated |
| lender_id | UUID FK→lenders | NOT NULL, ON DELETE RESTRICT | |
| interest_model | VARCHAR(30) | NOT NULL | COMPOUNDED_BULLET, NON_COMPOUND_MONTHLY, NON_COMPOUND_BULLET |
| currency | VARCHAR(3) | NOT NULL | |
| proceeds | NUMERIC(18,2) | NOT NULL | Amount disbursed |
| principal_amount | NUMERIC(18,2) | NOT NULL | |
| interest_rate | NUMERIC(8,6) | NOT NULL | Annual rate as decimal |
| effective_rate | NUMERIC(8,6) | | Computed effective annual rate |
| disbursement_date | DATE | NOT NULL | |
| maturity_date | DATE | NOT NULL | |
| repayment_periods | INT | NOT NULL | Number of installments |
| tenor_months | NUMERIC(6,2) | | |
| tenor_days | INT | | |
| total_interest | NUMERIC(18,2) | | Computed |
| maturity_amount | NUMERIC(18,2) | | principal + total_interest |
| monthly_repayment | NUMERIC(18,2) | | maturity_amount / periods |
| status | VARCHAR(20) | NOT NULL DEFAULT 'DRAFT' | DRAFT, PENDING_APPROVAL, AWAITING_AGREEMENT, ACTIVE, RESTRUCTURED, DEFAULTED, WRITTEN_OFF, MATURED, CLOSED |
| document_state | VARCHAR(30) | DEFAULT 'NOT_REQUIRED' | NOT_REQUIRED, DRAFT_GENERATED, AWAITING_SIGNED_DOC, SIGNED_DOC_UPLOADED |
| notes | TEXT | | |
| assigned_to | UUID FK→users | | Responsible person (was assigned_officer_id) |
| created_by | UUID FK→users | | |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| deleted_at | TIMESTAMPTZ | | Soft delete |

**Removed:** `asset_class`, `exchange_rate_at_disburse` (can be stored in a separate exchange_rate_history if needed), `assigned_group_id`.

### `loan_status_history`
**NEW** — dedicated status change tracking (not extracted from audit logs).

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| loan_id | UUID FK→loans | NOT NULL, ON DELETE CASCADE | |
| from_status | VARCHAR(20) | | Null for initial creation |
| to_status | VARCHAR(20) | NOT NULL | |
| changed_by | UUID FK→users | | |
| reason | TEXT | | Optional explanation |
| changed_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `repayment_schedules`
**Immutable plan.** No actual payment data stored here. Outstanding balance computed on-the-fly.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| loan_id | UUID FK→loans | NOT NULL, ON DELETE CASCADE | Scope via loan→portfolio |
| period_number | INT | NOT NULL | |
| due_date | DATE | NOT NULL | |
| expected_amount | NUMERIC(18,2) | NOT NULL | What should be paid this period |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING' | PENDING, PAID, PARTIAL, OVERDUE, WAIVED |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Removed from v1:** `actual_amount_paid`, `payment_date`, `variance`, `outstanding_balance`, `tenant_id`. These are computed from the `payments` table or derived from the loan relationship.

**Note:** `status` is still stored for query efficiency (finding overdue schedules). Updated by the scheduler/payment approval flow.

### `payments`
**Append-only ledger.** What actually happened. Every payment is linked to a repayment schedule period (optionally).

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | NOT NULL | Direct portfolio scope |
| loan_id | UUID FK→loans | NOT NULL, ON DELETE RESTRICT | |
| repayment_schedule_id | UUID FK→repayment_schedules | **NULLABLE** | Null = ad-hoc payment not tied to a specific period |
| amount | NUMERIC(18,2) | NOT NULL | |
| currency | VARCHAR(3) | NOT NULL | |
| payment_method | VARCHAR(20) | | BANK_TRANSFER, MOBILE_MONEY, CASH, OTHER |
| payment_reference | VARCHAR(100) | | Transaction reference |
| payment_date | DATE | NOT NULL | |
| proof_of_payment_path | VARCHAR(500) | | Uploaded proof |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING_APPROVAL' | PENDING_APPROVAL, APPROVED, REJECTED |
| approved_by | UUID FK→users | | |
| approved_at | TIMESTAMPTZ | | |
| rejection_reason | TEXT | | |
| recorded_by | UUID FK→users | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Removed:** `tenant_id` (derived via portfolio), `exchange_rate`, `updated_at` (payments are immutable — status changes are the only update).

**Payment approval flow:**
1. Reminder rule fires → notification sent to Finance/Admin
2. Task automation rule fires → task created ("Follow up on repayment")
3. Any member with `record_payment` permission records a payment → status = `PENDING_APPROVAL`
4. Member with `approve` permission reviews → status = `APPROVED` or `REJECTED`
5. If approved → system computes: total approved payments for this schedule period >= expected_amount?
   - If yes → `repayment_schedule.status` = `PAID`, linked task auto-completes
   - If partial → `repayment_schedule.status` = `PARTIAL`
6. Outstanding balance = `expected_amount - SUM(approved payments)` — **computed, not stored**

---

## 4. Tasks

### `tasks`

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| portfolio_id | UUID FK→portfolios | | Direct scope |
| tenant_id | UUID FK→tenants | NOT NULL | |
| title | VARCHAR(255) | NOT NULL | |
| description | TEXT | | |
| category | VARCHAR(20) | | DOCUMENT, REPAYMENT, CUSTOM |
| priority | VARCHAR(20) | NOT NULL DEFAULT 'MEDIUM' | LOW, MEDIUM, HIGH, URGENT |
| status | VARCHAR(20) | NOT NULL DEFAULT 'OPEN' | OPEN, IN_PROGRESS, COMPLETED, CANCELLED |
| assigned_to | UUID FK→users | | Who should do it |
| assigned_by | UUID FK→users | | Who created/assigned it |
| loan_id | UUID FK→loans | | Linked loan |
| due_date | DATE | | |
| parent_task_id | UUID FK→tasks | | Sub-task support |
| completed_by | UUID FK→users | | |
| completed_at | TIMESTAMPTZ | | |
| automation_rule_id | UUID FK→task_automation_rules | | Which rule created this |
| automation_rule_name | VARCHAR(255) | | Display name of the rule |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

**Removed from v1:** `PENDING` status (redundant — tasks start as OPEN), `claimed_by`/`claimed_at` (simplification — assign to specific user, not group).

### `task_comments`, `task_attachments`, `task_reminders`, `task_status_history`
Same as v1 — no changes needed. These are well-designed.

---

## 5. Documents

### `kyc_documents`
Lender identification and verification documents.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| lender_id | UUID FK→lenders | NOT NULL, ON DELETE CASCADE | |
| document_type | VARCHAR(50) | NOT NULL | ID_CARD, PASSPORT, PROOF_OF_ADDRESS, COMPANY_REG, TAX_CERTIFICATE |
| file_name | VARCHAR(255) | NOT NULL | |
| file_path | VARCHAR(500) | NOT NULL | |
| file_size | BIGINT | | |
| status | VARCHAR(20) | DEFAULT 'UPLOADED' | UPLOADED, VERIFIED, REJECTED |
| uploaded_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `loan_documents`
Agreements, signed docs, statements attached to a loan.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| loan_id | UUID FK→loans | NOT NULL, ON DELETE CASCADE | |
| document_type | VARCHAR(50) | NOT NULL | AGREEMENT, SIGNED_AGREEMENT, STATEMENT, OTHER |
| file_name | VARCHAR(255) | NOT NULL | |
| file_path | VARCHAR(500) | NOT NULL | |
| file_size | BIGINT | | |
| uploaded_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

---

## 6. Portfolio Settings

### `portfolio_lifecycle_stages`
No changes from v1. Well-designed.

### `portfolio_reminder_rules`
No changes from v1. Covers reminders + event alerts.

### `task_automation_rules`
No changes from v1.

### `portfolio_document_templates`
No changes from v1.

---

## 7. Notifications & Audit

### `notifications`
No structural changes. Already well-designed.

### `audit_logs`
No structural changes. Append-only, immutable.

---

## 8. Billing & Subscriptions

### `subscription_plans`
The catalog — what each plan offers.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| tier | VARCHAR(20) | NOT NULL UNIQUE | STARTER, PRO, MAX |
| max_lenders | INT | NOT NULL | Per tenant |
| max_loans | INT | NOT NULL | Per tenant |
| max_users | INT | NOT NULL | Per tenant |
| max_portfolios | INT | NOT NULL DEFAULT 1 | |
| max_task_rules | INT | NOT NULL DEFAULT 3 | |
| max_reminder_rules | INT | NOT NULL DEFAULT 5 | |
| export_formats | JSONB | DEFAULT '["CSV"]' | ["CSV"], ["CSV","XLSX"], ["CSV","XLSX","PDF"] |
| features | JSONB | DEFAULT '[]' | Feature flags: ["custom_roles", "api_access", "white_label"] |
| monthly_price | NUMERIC(10,2) | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `subscriptions`
**NEW** — tracks active subscription per tenant.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| id | UUID | PK | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| plan_id | UUID FK→subscription_plans | NOT NULL | |
| status | VARCHAR(20) | NOT NULL | TRIALING, ACTIVE, PAST_DUE, CANCELLED, EXPIRED |
| started_at | TIMESTAMPTZ | NOT NULL | |
| trial_ends_at | TIMESTAMPTZ | | |
| current_period_start | DATE | | |
| current_period_end | DATE | | |
| cancelled_at | TIMESTAMPTZ | | |
| stripe_subscription_id | VARCHAR(255) | | External billing reference |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() | |

### `billing_transactions`
No structural changes from v1.

---

## 9. Communication Config

### `tenant_email_configs`, `tenant_sms_configs`
No structural changes from v1.

---

## 10. Exchange Rates

### `exchange_rates`
No structural changes from v1.

---

## 11. IAM Resource & Action Registry

### Resources (15)

| Code | Display Name | Has Field Visibility |
|---|---|---|
| `loans` | Loans | Yes |
| `lenders` | Lenders | Yes |
| `repayments` | Repayments | Yes |
| `payments` | Payments | No |
| `tasks` | Tasks | No |
| `documents` | Documents | No |
| `reports` | Reports | No |
| `analytics` | Analytics | No |
| `auditlogs` | Audit Logs | No |
| `notifications` | Notifications | No |
| `dashboard` | Dashboard | No |
| `settings` | Portfolio Settings | No |
| `members` | Members | No |
| `portfolios` | Portfolios | No |
| `calculator` | Loan Calculator | No |

### Actions (16)

**CRUD:**
| Code | Display Name |
|---|---|
| `read` | Read |
| `create` | Create |
| `update` | Update |
| `delete` | Delete |

**Cross-Cutting:**
| Code | Display Name |
|---|---|
| `export` | Export |
| `upload` | Upload |
| `download` | Download |

**Workflow:**
| Code | Display Name |
|---|---|
| `change_status` | Change Status |
| `approve` | Approve |
| `reject` | Reject |
| `record_payment` | Record Payment |
| `assign` | Assign |
| `complete` | Complete |
| `invite` | Invite |
| `change_role` | Change Role |
| `archive` | Archive |

### Default Role → Permission Matrix

| Resource | Admin | Finance | Loan Officer | Auditor | Viewer |
|---|---|---|---|---|---|
| loans | read, create, update, delete, change_status, export | read, update, export | read, create, update, change_status | read | read |
| lenders | read, create, update, delete, export | read | read, create, update | read | read |
| repayments | read, record_payment, export | read, record_payment, export | read, record_payment | read | — |
| payments | read, approve, reject, export | read, approve, reject, export | read | read | — |
| tasks | read, create, update, delete, assign, complete | read | read, create, update, assign, complete | read | — |
| documents | read, upload, download, delete | read, download | read, upload, download | read, download | — |
| reports | read, export | read, export | read | read, export | — |
| analytics | read | read | — | read | — |
| auditlogs | read | — | — | read | — |
| notifications | read | read | read | read | read |
| dashboard | read | read | read | read | read |
| settings | read, update | — | — | — | — |
| members | read, invite, delete, change_role | — | — | — | — |
| portfolios | read, create, update, archive | read | read | read | read |
| calculator | read | read | read | — | — |

---

## 12. Pricing Plan Tiers

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Portfolios | 1 | 5 | Unlimited |
| Lenders per tenant | 10 | 100 | Unlimited |
| Loans per tenant | 20 | 500 | Unlimited |
| Team members | 3 | 20 | Unlimited |
| Task automation rules | 3 | 20 | Unlimited |
| Reminder rules | 5 | 30 | Unlimited |
| Export formats | CSV | CSV, XLSX | CSV, XLSX, PDF |
| Document templates | — | ✅ | ✅ |
| Custom roles | — | — | ✅ |
| API access | — | — | ✅ |
| White label | — | — | ✅ |
| Priority support | — | — | ✅ |

---

## 13. Tables Removed (vs v1)

| Table | Reason |
|---|---|
| `staff_groups` | Replaced by portfolio roles |
| `staff_group_members` | Replaced by portfolio_members |
| `staff_group_permissions` | Replaced by IAM permissions |
| `investor_field_access_configs` | Replaced by IAM field permissions |

---

## 14. Critical Indexes

```sql
-- Portfolio-scoped queries (hot path)
CREATE INDEX idx_loans_portfolio ON loans(portfolio_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lenders_portfolio ON lenders(portfolio_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_portfolio ON tasks(portfolio_id);
CREATE INDEX idx_payments_portfolio ON payments(portfolio_id);
CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);
CREATE INDEX idx_portfolio_members_portfolio ON portfolio_members(portfolio_id);

-- Repayment queries
CREATE INDEX idx_repayments_loan ON repayment_schedules(loan_id);
CREATE INDEX idx_repayments_due_status ON repayment_schedules(due_date, status);
CREATE INDEX idx_payments_loan ON payments(loan_id);
CREATE INDEX idx_payments_schedule ON payments(repayment_schedule_id);

-- Status-based queries
CREATE INDEX idx_loans_status ON loans(portfolio_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_lenders_status ON lenders(portfolio_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_status ON tasks(portfolio_id, status);

-- Notification queries
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false;

-- Audit trail
CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id, created_at DESC);

-- User lookup
CREATE INDEX idx_users_email ON users(email);

-- Loan status history
CREATE INDEX idx_loan_status_history ON loan_status_history(loan_id, changed_at DESC);
```

---

## 15. Summary

| Metric | Count |
|---|---|
| Core tables | 28 |
| Settings tables | 4 |
| Billing tables | 3 |
| Communication tables | 2 |
| IAM resources | 15 |
| IAM actions | 16 |
| System roles | 5 |
| Plan tiers | 3 |
