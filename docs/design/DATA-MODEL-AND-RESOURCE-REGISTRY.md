# RepayIntel — Complete Data Model & Resource Registry

**Purpose:** Definitive reference for the clean schema rebuild. Every table, column, relationship, IAM resource, and action documented.

**Architecture:** Two-layer identity. Global users. Portfolio-scoped data. IAM scoped RBAC.

---

## 1. Identity & Tenancy Layer

### 1.1 `tenants` — Billing & workspace settings

The organizational unit. One per signup. Owns billing, branding, localization.

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| name | VARCHAR(255) | NOT NULL | Organization name |
| slug | VARCHAR(100) | NOT NULL, UNIQUE | URL-friendly identifier |
| subscription_tier | VARCHAR(20) | NOT NULL | STARTER, PRO, MAX |
| status | VARCHAR(20) | NOT NULL | ACTIVE, SUSPENDED, CANCELLED |
| owner_user_id | UUID FK→users | | The account owner |
| preferred_currency | VARCHAR(3) | NOT NULL DEFAULT 'USD' | |
| country | VARCHAR(50) | | |
| timezone | VARCHAR(50) | NOT NULL DEFAULT 'Africa/Harare' | |
| fiscal_year_start_month | INT | NOT NULL DEFAULT 1 | 1-12 |
| notification_channel | VARCHAR(50) | DEFAULT 'email' | Enabled channels (comma-separated) |
| date_format | VARCHAR(50) | DEFAULT 'DD/MM/YYYY' | |
| number_format | VARCHAR(50) | DEFAULT '1,234.56' | |
| task_reminder_days_before | INT | NOT NULL DEFAULT 3 | Legacy — being replaced by portfolio rules |
| brand_color | VARCHAR(7) | DEFAULT '#18181b' | |
| logo_url | VARCHAR(500) | | |
| tagline | VARCHAR(255) | | |
| phone | VARCHAR(20) | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 1.2 `users` — Global identity

One record per email. `tenant_id` = home tenant (billing/settings owner).

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| email | VARCHAR(255) | NOT NULL, **UNIQUE** | Global uniqueness |
| first_name | VARCHAR(100) | NOT NULL | |
| last_name | VARCHAR(100) | NOT NULL | |
| phone | VARCHAR(20) | | |
| tenant_id | UUID FK→tenants | **NULLABLE** | Home tenant. Null for invited-but-not-signed-up users |
| role | VARCHAR(20) | NOT NULL | OWNER, STAFF, LENDER (legacy global role) |
| status | VARCHAR(30) | DEFAULT 'Active' | Active, Pending, Suspended |
| is_active | BOOLEAN | NOT NULL DEFAULT true | |
| auth_provider | VARCHAR(50) | DEFAULT 'otp' | otp, google |
| external_id | VARCHAR(255) | | Links to IAM user |
| google_id | VARCHAR(255) | | For Google OAuth |
| invite_token | VARCHAR(255) | | Pending invitation token |
| invite_token_expires_at | TIMESTAMPTZ | | |
| otp_code | VARCHAR(255) | | Current OTP (encrypted) |
| otp_expires_at | TIMESTAMPTZ | | |
| totp_secret | VARCHAR(255) | | 2FA secret |
| is_2fa_enabled | BOOLEAN | NOT NULL DEFAULT false | |
| last_login_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Removed from current design:**
- `staff_group_id` — replaced by portfolio roles
- `investor_id` / `lender_id` — not needed on user
- `status_reason` — rarely used

---

## 2. Portfolio Layer

### 2.1 `portfolios` — The data boundary

All resource data (loans, lenders, payments, tasks) is scoped to a portfolio.

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL | Which tenant owns this portfolio (for billing) |
| owner_id | UUID FK→users | NOT NULL | Portfolio creator |
| name | VARCHAR(100) | NOT NULL | |
| description | TEXT | | |
| default_currency | VARCHAR(3) | NOT NULL DEFAULT 'USD' | |
| portfolio_type | VARCHAR(50) | | PERSONAL, BUSINESS, MICROFINANCE |
| status | VARCHAR(20) | NOT NULL DEFAULT 'ACTIVE' | ACTIVE, ARCHIVED, DELETED |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| brand_color | VARCHAR(20) | | Portfolio-specific branding |
| logo_url | VARCHAR(500) | | |
| agreement_mode | VARCHAR(20) | DEFAULT 'NONE' | NONE, TEMPLATE, UPLOAD |
| agreement_template_path | VARCHAR(500) | | |
| quiet_hours_start | VARCHAR(5) | DEFAULT '22:00' | |
| quiet_hours_end | VARCHAR(5) | DEFAULT '07:00' | |
| max_reminders_per_loan | INT | DEFAULT 5 | |
| verdict_green_max_rate | NUMERIC(5,2) | DEFAULT 6.00 | Loan calculator threshold |
| verdict_green_max_tenor | INT | DEFAULT 12 | |
| verdict_amber_max_rate | NUMERIC(5,2) | DEFAULT 10.00 | |
| verdict_amber_max_tenor | INT | DEFAULT 24 | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Unique:** (tenant_id, name)

### 2.2 `portfolio_roles` — Role definitions per portfolio

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| name | VARCHAR(50) | NOT NULL | Admin, Finance, Loan Officer, Auditor, Viewer |
| description | TEXT | | |
| is_system | BOOLEAN | NOT NULL DEFAULT false | System roles can't be deleted |
| permissions | JSONB | NOT NULL DEFAULT '{}' | UI permission matrix (resource→actions+fieldVisibility) |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Unique:** (portfolio_id, name)

### 2.3 `portfolio_members` — Who can access what

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| user_id | UUID FK→users | NOT NULL | Global user ID |
| portfolio_role_id | UUID FK→portfolio_roles | NOT NULL | |
| invited_by | UUID FK→users | | Who sent the invitation |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Unique:** (portfolio_id, user_id)

---

## 3. Core Business Data (Portfolio-Scoped)

### 3.1 `lenders` — Table name: `investors` (legacy, rename in clean schema to `lenders`)

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| **portfolio_id** | UUID FK→portfolios | NOT NULL | **Primary scope** |
| tenant_id | UUID FK→tenants | NOT NULL | For billing/plan limits |
| lender_code | VARCHAR(20) | NOT NULL | Auto-generated |
| first_name | VARCHAR(100) | NOT NULL | |
| surname | VARCHAR(100) | NOT NULL | |
| email | VARCHAR(255) | | |
| phone | VARCHAR(20) | | |
| id_number | VARCHAR(50) | | National ID |
| address | TEXT | | |
| company_name | VARCHAR(255) | | |
| status | VARCHAR(20) | NOT NULL DEFAULT 'ACTIVE' | ACTIVE, INACTIVE, SUSPENDED |
| preferred_currency | VARCHAR(3) | DEFAULT 'USD' | |
| notification_channel | VARCHAR(50) | DEFAULT 'email' | |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| created_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 3.2 `lender_payment_methods` — Table name: `investor_payment_methods` (rename)

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| lender_id | UUID FK→lenders | NOT NULL | |
| method | VARCHAR(20) | NOT NULL | BANK_TRANSFER, MOBILE_MONEY, CASH, OTHER |
| label | VARCHAR(100) | NOT NULL | Display name |
| account_name | VARCHAR(255) | | |
| account_number | VARCHAR(255) | | Encrypted |
| bank_name | VARCHAR(255) | | |
| branch_code | VARCHAR(50) | | |
| mobile_provider | VARCHAR(50) | | |
| currency | VARCHAR(3) | NOT NULL | |
| is_default | BOOLEAN | NOT NULL DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 3.3 `next_of_kin`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| lender_id | UUID FK→lenders | NOT NULL | |
| full_name | VARCHAR(255) | NOT NULL | |
| relationship | VARCHAR(100) | | |
| phone | VARCHAR(20) | | |
| email | VARCHAR(255) | | |
| address | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 3.4 `loans`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| **portfolio_id** | UUID FK→portfolios | NOT NULL | **Primary scope** |
| tenant_id | UUID FK→tenants | NOT NULL | For billing/plan limits |
| loan_code | VARCHAR(20) | NOT NULL | Auto-generated |
| lender_id | UUID FK→lenders | NOT NULL | |
| interest_model | VARCHAR(30) | NOT NULL | COMPOUNDED_BULLET, NON_COMPOUND_MONTHLY, NON_COMPOUND_BULLET |
| currency | VARCHAR(3) | NOT NULL | |
| proceeds | NUMERIC(18,2) | NOT NULL | |
| principal_amount | NUMERIC(18,2) | NOT NULL | |
| interest_rate | NUMERIC(8,6) | NOT NULL | Annual rate |
| effective_rate | NUMERIC(8,6) | | |
| disbursement_date | DATE | NOT NULL | |
| maturity_date | DATE | NOT NULL | |
| repayment_periods | INT | NOT NULL | |
| tenor_months | NUMERIC(6,2) | | |
| tenor_days | INT | | |
| total_interest | NUMERIC(18,2) | | |
| maturity_amount | NUMERIC(18,2) | | |
| monthly_repayment | NUMERIC(18,2) | | |
| status | VARCHAR(20) | NOT NULL DEFAULT 'DRAFT' | See lifecycle stages |
| document_state | VARCHAR(30) | DEFAULT 'NOT_REQUIRED' | |
| asset_class | VARCHAR(50) | | |
| exchange_rate_at_disburse | NUMERIC(12,6) | | |
| notes | TEXT | | |
| assigned_officer_id | UUID FK→users | | |
| created_by | UUID FK→users | | |
| is_sample | BOOLEAN | NOT NULL DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 3.5 `repayment_schedules`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| loan_id | UUID FK→loans | NOT NULL | Scoped via loan→portfolio |
| tenant_id | UUID FK→tenants | NOT NULL | |
| period_number | INT | NOT NULL | |
| due_date | DATE | NOT NULL | |
| expected_amount | NUMERIC(18,2) | NOT NULL | |
| actual_amount_paid | NUMERIC(18,2) | DEFAULT 0 | |
| payment_date | DATE | | When paid |
| variance | NUMERIC(18,2) | | Expected - actual |
| outstanding_balance | NUMERIC(18,2) | | |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING' | PENDING, PAID, PARTIAL, OVERDUE, WAIVED |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 3.6 `payments`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| **portfolio_id** | UUID FK→portfolios | | For direct portfolio queries |
| tenant_id | UUID FK→tenants | NOT NULL | |
| loan_id | UUID FK→loans | NOT NULL | |
| repayment_schedule_id | UUID FK→repayment_schedules | NOT NULL | |
| amount | NUMERIC(18,2) | NOT NULL | |
| currency | VARCHAR(3) | NOT NULL | |
| exchange_rate | NUMERIC(12,6) | | |
| payment_method | VARCHAR(20) | | BANK_TRANSFER, MOBILE_MONEY, CASH, OTHER |
| payment_reference | VARCHAR(100) | | |
| payment_date | DATE | NOT NULL | |
| proof_of_payment_path | VARCHAR(500) | | |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING_APPROVAL' | PENDING_APPROVAL, APPROVED, REJECTED |
| approved_by | UUID FK→users | | |
| approved_at | TIMESTAMPTZ | | |
| rejection_reason | TEXT | | |
| recorded_by | UUID FK→users | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

## 4. Tasks & Automation

### 4.1 `tasks`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| **portfolio_id** | UUID FK→portfolios | | For direct portfolio queries |
| tenant_id | UUID FK→tenants | NOT NULL | |
| title | VARCHAR(255) | NOT NULL | |
| description | TEXT | | |
| category | VARCHAR(20) | | DOCUMENT, REPAYMENT, CUSTOM |
| priority | VARCHAR(20) | NOT NULL DEFAULT 'MEDIUM' | LOW, MEDIUM, HIGH, URGENT |
| status | VARCHAR(20) | NOT NULL DEFAULT 'OPEN' | PENDING, OPEN, IN_PROGRESS, COMPLETED, CANCELLED |
| assigned_to | UUID FK→users | | |
| assigned_by | UUID FK→users | | |
| assigned_group_id | UUID | | Legacy — remove in clean schema |
| loan_id | UUID FK→loans | | Linked loan |
| due_date | DATE | | |
| parent_task_id | UUID FK→tasks | | Sub-task support |
| claimed_by | UUID FK→users | | |
| claimed_at | TIMESTAMPTZ | | |
| completed_by | UUID FK→users | | |
| completed_at | TIMESTAMPTZ | | |
| automation_rule_id | UUID FK→task_automation_rules | | Which rule created this |
| automation_rule_name | VARCHAR(255) | | Display name of the rule |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 4.2 `task_comments`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| task_id | UUID FK→tasks | NOT NULL | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| author_id | UUID FK→users | NOT NULL | |
| content | TEXT | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 4.3 `task_attachments`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| task_id | UUID FK→tasks | NOT NULL | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| file_name | VARCHAR(255) | NOT NULL | |
| file_path | VARCHAR(500) | NOT NULL | |
| file_size | BIGINT | | |
| mime_type | VARCHAR(100) | | |
| uploaded_by | UUID FK→users | NOT NULL | |
| uploaded_at | TIMESTAMPTZ | NOT NULL | |

### 4.4 `task_reminders`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| task_id | UUID FK→tasks | NOT NULL | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| user_id | UUID FK→users | NOT NULL | |
| scheduled_at | TIMESTAMPTZ | NOT NULL | |
| sent_at | TIMESTAMPTZ | | Null = not yet sent |
| channel | VARCHAR(20) | NOT NULL | IN_APP, EMAIL, SMS |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 4.5 `task_status_history`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| task_id | UUID FK→tasks | NOT NULL | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| from_status | VARCHAR(20) | | |
| to_status | VARCHAR(20) | NOT NULL | |
| changed_by | UUID FK→users | | |
| changed_at | TIMESTAMPTZ | NOT NULL | |

---

## 5. Documents

### 5.1 `kyc_documents`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| lender_id | UUID FK→lenders | NOT NULL | Scoped via lender→portfolio |
| tenant_id | UUID FK→tenants | NOT NULL | |
| document_type | VARCHAR(50) | NOT NULL | ID_DOCUMENT, PROOF_OF_ADDRESS, etc. |
| file_name | VARCHAR(255) | NOT NULL | |
| file_path | VARCHAR(500) | NOT NULL | |
| file_size | BIGINT | | |
| status | VARCHAR(20) | DEFAULT 'UPLOADED' | UPLOADED, VERIFIED, REJECTED |
| uploaded_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 5.2 `loan_documents`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| loan_id | UUID FK→loans | NOT NULL | Scoped via loan→portfolio |
| tenant_id | UUID FK→tenants | NOT NULL | |
| document_type | VARCHAR(50) | NOT NULL | AGREEMENT, SIGNED_AGREEMENT, STATEMENT |
| file_name | VARCHAR(255) | NOT NULL | |
| file_path | VARCHAR(500) | NOT NULL | |
| file_size | BIGINT | | |
| uploaded_by | UUID FK→users | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

## 6. Portfolio Settings Tables

### 6.1 `portfolio_lifecycle_stages`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| stage | VARCHAR(30) | NOT NULL | DRAFT, PENDING_APPROVAL, AWAITING_AGREEMENT, ACTIVE, RESTRUCTURED, DEFAULTED, WRITTEN_OFF, MATURED, CLOSED |
| description | VARCHAR(255) | | |
| is_enabled | BOOLEAN | NOT NULL DEFAULT true | |
| is_required | BOOLEAN | NOT NULL DEFAULT false | Active + Matured are required |
| display_order | INT | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Unique:** (portfolio_id, stage)

### 6.2 `portfolio_reminder_rules`

Covers both repayment/task reminders AND event alerts (EVENT_* triggers).

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| trigger_type | VARCHAR(50) | NOT NULL | REPAYMENT_BEFORE_DUE, REPAYMENT_ON_DUE, REPAYMENT_AFTER_DUE, REPAYMENT_BEFORE_MATURITY, TASK_BEFORE_DEADLINE, TASK_ON_DEADLINE, TASK_AFTER_DEADLINE, EVENT_LOAN_CREATED, EVENT_LOAN_MATURING, EVENT_REPAYMENT_RECEIVED, EVENT_LOAN_STATUS_CHANGED, EVENT_MEMBER_JOINED, EVENT_OVERDUE_THRESHOLD |
| days_offset | INT | NOT NULL DEFAULT 0 | |
| channels | JSONB | NOT NULL DEFAULT '["email"]' | |
| audience_roles | JSONB | NOT NULL DEFAULT '["Admin"]' | |
| is_active | BOOLEAN | NOT NULL DEFAULT true | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 6.3 `task_automation_rules`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| trigger_type | VARCHAR(50) | NOT NULL | REPAYMENT_APPROACHING, NEW_LENDER, LOAN_STATUS_CHANGED, RECURRING, LOAN_MATURITY_APPROACHING |
| days_offset | INT | NOT NULL DEFAULT 0 | |
| cron_day_of_month | INT | | 1-28 for RECURRING |
| loan_status_trigger | VARCHAR(30) | | For LOAN_STATUS_CHANGED |
| task_title | VARCHAR(255) | NOT NULL | |
| task_description | TEXT | | |
| assignee_role | VARCHAR(50) | NOT NULL DEFAULT 'Loan Officer' | |
| priority | VARCHAR(20) | NOT NULL DEFAULT 'MEDIUM' | |
| category | VARCHAR(30) | NOT NULL DEFAULT 'custom' | |
| is_active | BOOLEAN | NOT NULL DEFAULT true | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 6.4 `portfolio_document_templates`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| portfolio_id | UUID FK→portfolios | NOT NULL | |
| document_type | VARCHAR(50) | NOT NULL | LOAN_AGREEMENT, REPAYMENT_RECEIPT, LENDER_STATEMENT, LENDER_ONBOARDING_FORM |
| handling_mode | VARCHAR(20) | NOT NULL DEFAULT 'DISABLED' | PLATFORM, EXTERNAL, DISABLED |
| template_file_name | VARCHAR(255) | | |
| template_file_path | VARCHAR(500) | | |
| template_uploaded_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Unique:** (portfolio_id, document_type)

---

## 7. Notifications & Audit

### 7.1 `notifications`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| user_id | UUID FK→users | NOT NULL | Recipient |
| type | VARCHAR(50) | NOT NULL | REPAYMENT_REMINDER, OVERDUE_ALERT, TASK_REMINDER, PAYMENT_CONFIRMATION, SYSTEM |
| channel | VARCHAR(20) | NOT NULL | EMAIL, SMS, IN_APP |
| title | VARCHAR(255) | NOT NULL | |
| message | TEXT | NOT NULL | |
| reference_type | VARCHAR(50) | | LOAN, TASK, PAYMENT, LENDER |
| reference_id | UUID | | Links to the referenced entity |
| is_read | BOOLEAN | NOT NULL DEFAULT false | |
| sent_at | TIMESTAMPTZ | | |
| delivery_status | VARCHAR(20) | DEFAULT 'PENDING' | PENDING, SENT, DELIVERED, FAILED |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 7.2 `audit_logs`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| user_id | UUID FK→users | | |
| action | VARCHAR(50) | NOT NULL | CREATE, UPDATE, DELETE, LOGIN, STATUS_CHANGE |
| entity_type | VARCHAR(50) | | Loan, Lender, Payment, Task, User, Tenant |
| entity_id | UUID | | |
| description | TEXT | | |
| ip_address | VARCHAR(50) | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

## 8. Billing & Plans

### 8.1 `subscription_plans`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tier | VARCHAR(20) | NOT NULL UNIQUE | STARTER, PRO, MAX |
| max_lenders | INT | NOT NULL | |
| max_loans | INT | NOT NULL | |
| max_users | INT | NOT NULL | |
| max_portfolios | INT | NOT NULL DEFAULT 1 | |
| features | JSONB | DEFAULT '[]' | Feature flags |
| monthly_price | NUMERIC(10,2) | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 8.2 `billing_transactions`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| amount | NUMERIC(10,2) | NOT NULL | |
| currency | VARCHAR(3) | NOT NULL | |
| type | VARCHAR(20) | NOT NULL | PAYMENT, REFUND |
| status | VARCHAR(20) | NOT NULL | PENDING, COMPLETED, FAILED |
| payment_provider | VARCHAR(50) | | stripe, paddle |
| provider_reference | VARCHAR(255) | | External transaction ID |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

## 9. Communication Config

### 9.1 `tenant_email_configs`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL UNIQUE | |
| provider | VARCHAR(20) | NOT NULL | RESEND, SMTP |
| api_key | VARCHAR(500) | | Encrypted |
| from_email | VARCHAR(255) | NOT NULL | |
| from_name | VARCHAR(255) | | |
| is_verified | BOOLEAN | DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 9.2 `tenant_sms_configs`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL UNIQUE | |
| provider | VARCHAR(20) | NOT NULL | |
| api_key | VARCHAR(500) | | Encrypted |
| sender_id | VARCHAR(50) | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

## 10. Exchange Rates

### 10.1 `exchange_rates`

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | UUID PK | | |
| tenant_id | UUID FK→tenants | NOT NULL | |
| base_currency | VARCHAR(3) | NOT NULL | |
| target_currency | VARCHAR(3) | NOT NULL | |
| rate | NUMERIC(18,8) | NOT NULL | |
| effective_date | DATE | NOT NULL | |
| source | VARCHAR(50) | | MANUAL, API |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

## 11. ShedLock (Infrastructure)

### 11.1 `shedlock`

| Column | Type | Notes |
|---|---|---|
| name | VARCHAR(64) PK | Lock name |
| lock_until | TIMESTAMPTZ | |
| locked_at | TIMESTAMPTZ | |
| locked_by | VARCHAR(255) | |

---

## 12. IAM Resource & Action Registry

### 12.1 Resources (registered in IAM)

| Code | Display Name | Description | Has Fields |
|---|---|---|---|
| `loans` | Loans | Loan records and lifecycle | Yes |
| `lenders` | Lenders | Lender profiles and KYC | Yes |
| `repayments` | Repayments | Repayment schedules and recording | Yes |
| `payments` | Payments | Payment records and approval | No |
| `tasks` | Tasks | Task management and automation | No |
| `documents` | Documents | KYC docs, loan docs, templates | No |
| `reports` | Reports | Report generation and viewing | No |
| `analytics` | Analytics | Dashboard and metrics | No |
| `auditlogs` | Audit Logs | System audit trail | No |
| `notifications` | Notifications | Notification management | No |
| `dashboard` | Dashboard | Borrower/admin dashboard | No |
| `settings` | Portfolio Settings | Portfolio configuration | No |
| `members` | Members | Portfolio membership management | No |
| `portfolios` | Portfolios | Portfolio CRUD | No |
| `calculator` | Loan Calculator | Loan preview tool | No |

### 12.2 Actions (registered in IAM)

**CRUD Actions:**

| Code | Display Name | Category | Description |
|---|---|---|---|
| `read` | Read | CRUD | View/list entities |
| `create` | Create | CRUD | Create new entities |
| `update` | Update | CRUD | Modify existing entities |
| `delete` | Delete | CRUD | Remove entities |

**Cross-Cutting Actions:**

| Code | Display Name | Category | Description |
|---|---|---|---|
| `export` | Export | CROSS_CUTTING | Export data to CSV/PDF/XLSX |
| `upload` | Upload | CROSS_CUTTING | Upload files/documents |
| `download` | Download | CROSS_CUTTING | Download files/statements |

**Workflow Actions:**

| Code | Display Name | Category | Description |
|---|---|---|---|
| `change_status` | Change Status | WORKFLOW | Move entity between lifecycle stages |
| `approve` | Approve | WORKFLOW | Approve pending items (payments) |
| `reject` | Reject | WORKFLOW | Reject pending items |
| `record_payment` | Record Payment | WORKFLOW | Record a repayment |
| `assign` | Assign | WORKFLOW | Assign tasks to members |
| `complete` | Complete | WORKFLOW | Mark tasks as complete |
| `invite` | Invite | WORKFLOW | Invite members to portfolio |
| `change_role` | Change Role | WORKFLOW | Reassign member roles |
| `archive` | Archive | WORKFLOW | Archive a portfolio/loan |
| `claim` | Claim | WORKFLOW | Claim a group-assigned task |

### 12.3 Resource → Action Permission Matrix (Default Roles)

| Resource | Admin | Finance | Loan Officer | Auditor | Viewer |
|---|---|---|---|---|---|
| **loans** | read, create, update, delete, change_status, export | read, update, export | read, create, update, change_status | read | read |
| **lenders** | read, create, update, delete, export | read | read, create, update | read | read |
| **repayments** | read, record_payment, export | read, record_payment, export | read, record_payment | read | — |
| **payments** | read, approve, reject, export | read, approve, reject, export | read | read | — |
| **tasks** | read, create, update, delete, assign, complete | read | read, create, update, assign, complete | read | — |
| **documents** | read, upload, download, delete | read, download | read, upload, download | read, download | — |
| **reports** | read, export | read, export | read | read, export | — |
| **analytics** | read | read | — | read | — |
| **auditlogs** | read | — | — | read | — |
| **notifications** | read | read | read | read | read |
| **dashboard** | read | read | read | read | read |
| **settings** | read, update | — | — | — | — |
| **members** | read, invite, delete, change_role | — | — | — | — |
| **portfolios** | read, create, update, archive | read | read | read | read |
| **calculator** | read | read | read | — | — |

### 12.4 Field-Level Visibility (Loans Resource)

| Field | Admin | Finance | Loan Officer | Auditor | Viewer |
|---|---|---|---|---|---|
| lender_name | full | full | full | full | basic |
| principal_amount | full | full | full | full | hidden |
| interest_rate | full | full | full | full | hidden |
| maturity_amount | full | full | standard | full | hidden |
| monthly_repayment | full | full | full | standard | hidden |
| disbursement_date | full | full | full | full | basic |
| maturity_date | full | full | full | full | basic |
| notes | full | standard | full | full | hidden |

### 12.5 Field-Level Visibility (Lenders Resource)

| Field | Admin | Finance | Loan Officer | Auditor | Viewer |
|---|---|---|---|---|---|
| first_name | full | full | full | full | reference |
| surname | full | full | full | full | reference |
| email | full | standard | full | full | hidden |
| phone | full | standard | full | standard | hidden |
| id_number | full | hidden | standard | full | hidden |
| bank_account | full | hidden | hidden | full | hidden |
| address | full | hidden | standard | standard | hidden |

---

## 13. Tables to REMOVE in Clean Schema

| Table | Reason |
|---|---|
| `staff_groups` | Replaced by portfolio roles |
| `staff_group_members` | Replaced by portfolio_members |
| `staff_group_permissions` | Replaced by IAM permissions |
| `onboarding_*` columns | No longer used |
| `investor_field_access_configs` | Replaced by IAM field permissions |

---

## 14. Indexes

### Critical indexes for performance:

```sql
-- Portfolio-scoped queries (the hot path)
CREATE INDEX idx_loans_portfolio ON loans(portfolio_id);
CREATE INDEX idx_lenders_portfolio ON lenders(portfolio_id);
CREATE INDEX idx_tasks_portfolio ON tasks(portfolio_id);
CREATE INDEX idx_payments_portfolio ON payments(portfolio_id);
CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);
CREATE INDEX idx_portfolio_members_portfolio ON portfolio_members(portfolio_id);

-- Repayment schedule lookups
CREATE INDEX idx_repayments_loan ON repayment_schedules(loan_id);
CREATE INDEX idx_repayments_due_date ON repayment_schedules(due_date, status);

-- Notification queries
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);

-- Audit trail
CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id, created_at DESC);

-- User lookup
CREATE INDEX idx_users_email ON users(email);
```

---

## 15. Summary Stats

| Category | Count |
|---|---|
| Tables | ~28 (excluding IAM + shedlock) |
| IAM Resources | 15 |
| IAM Actions | 16 |
| System Roles | 5 |
| Portfolio Settings tabs | 11 |
| Scheduled jobs | 4 |
