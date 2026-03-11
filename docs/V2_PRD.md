# CrediLink SaaS
## Loan Management Platform — Product Requirements Document

| | |
|---|---|
| **Document Version** | 2.4 |
| **Date** | March 2026 |
| **Classification** | Confidential |
| **Audience** | Stakeholders, Product Team, Engineering |
| **Status** | Draft |

---

## Change Log

| Version | Date | Changes |
|---|---|---|
| 2.0 | Feb 2026 | Initial SaaS PRD: multi-tenancy, subscription tiers, core feature set |
| 2.1 | Feb 2026 | Added field-level permissions (Section 6.5) |
| 2.2 | Mar 2026 | Added loan agreement template & signature workflow (Section 8.3) |
| 2.3 | Mar 2026 | Added Auto-Send Agreement workspace setting (Section 8.3.6) |
| **2.4** | **Mar 2026** | **Updated Owner Onboarding Flow (Section 7.3) to match designed workflow; expanded Staff Onboarding Flow (Section 7.4); added Getting Started Checklist & Product Tour (Section 7.5); added `ui_theme` to users table (Section 9.2) and noted in Section 10.4** |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement](#2-problem-statement)
3. [Product Vision & SaaS Model](#3-product-vision--saas-model)
4. [Subscription Plans & Limits](#4-subscription-plans--limits)
5. [Multi-Tenancy Architecture](#5-multi-tenancy-architecture)
6. [User Roles & Permissions](#6-user-roles--permissions)
   - 6.1 Role Overview
   - 6.2 Owner Permissions
   - 6.3 Staff Groups & Feature Permissions
   - 6.4 Feature Permission Matrix
   - 6.5 Field-Level Permissions
7. [Authentication & Onboarding](#7-authentication--onboarding)
   - 7.1 Authentication Methods
   - 7.2 Session Management
   - 7.3 Owner Onboarding Flow *(updated v2.4)*
   - 7.4 Staff Onboarding Flow *(updated v2.4)*
   - 7.5 Getting Started Checklist & Product Tour *(new v2.4)*
8. [Feature Requirements](#8-feature-requirements)
   - 8.1 Investor Profile Management
   - 8.2 Loan Agreement Management
   - 8.3 Loan Agreement Templates & Signature Workflow
   - 8.4 Repayment Schedule & Task Workflow
   - 8.5 Owner Dashboard
   - 8.6 Staff Dashboard
   - 8.7 Liquidity Tracking
   - 8.8 Notifications & Alerts
   - 8.9 Reports & Export
   - 8.10 Audit Trail
9. [Data Model](#9-data-model)
10. [Non-Functional Requirements](#10-non-functional-requirements)
11. [Phased Delivery Roadmap](#11-phased-delivery-roadmap)
12. [Landing Page Specification](#12-landing-page-specification)
13. [Success Metrics](#13-success-metrics)
14. [Risks & Mitigations](#14-risks--mitigations)
15. [Glossary](#15-glossary)

---

## 1. Executive Summary

CrediLink is a multi-tenant SaaS platform designed to centralize and automate the full lifecycle of investor-funded loan management. It is built for any individual, business, or organization that raises capital from private investors and needs a structured, auditable, and efficient way to manage loan agreements, repayment schedules, staff task workflows, and liquidity visibility.

The platform replaces ad hoc spreadsheet tracking with a role-based, subscription-gated web application that automates repayment scheduling, assigns and tracks staff tasks, captures proof of payment, and provides owners with real-time insight into portfolio health and cash flow pressure.

CrediLink is technology-agnostic in its user base — it serves sole traders, SMEs, investment clubs, cooperatives, and corporate treasuries alike — and is designed to scale from a single investor to an unlimited portfolio under the Max subscription tier.

---

## 2. Problem Statement

Individuals and organizations that raise capital from private investors typically manage these arrangements through spreadsheets, email threads, and messaging apps. As the number of investors and loan agreements grows, this approach creates compounding operational problems:

- No centralized view of outstanding balances, upcoming repayments, or portfolio exposure
- Missed or late repayment follow-ups causing cash flow disruptions and investor distrust
- No structured workflow for staff to process, document, and verify repayments
- Lack of audit trails exposing the organization to disputes and governance risk
- Inconsistent or missing documentation of disbursements and payment proof
- Privacy risks when sensitive investor data is shared too broadly with staff
- No liquidity insight — owners cannot see in real time whether they have capacity to repay or borrow further

CrediLink solves each of these problems through automation, role-based access, and a dashboard designed to create daily operational habits around repayment management.

---

## 3. Product Vision & SaaS Model

CrediLink is delivered as a cloud-hosted, subscription-based SaaS product. Each subscribing customer (an **Owner**) operates within an isolated workspace (tenant). The Owner manages their own investors, loans, staff, and configurations independently of all other tenants on the platform.

**Core value proposition per user type:**

- **Owners** get a command centre for their entire loan portfolio — real-time exposure, repayment pressure, staff accountability, and liquidity forecasting.
- **Staff** get a structured task workflow — they know exactly what to process, by when, and how to document it.
- **Investors** (Phase 3) get a self-service read-only portal to view their own loan details and statements.

---

## 4. Subscription Plans & Limits

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Investors | 2 | 5 | Unlimited |
| Active Loans | 2 | 10 | Unlimited |
| Staff Accounts | 1 | 4 | Unlimited |
| Dashboards | Basic KPIs | Full Owner Dashboard | Full + Advanced Analytics |
| Audit Logs | No | Limited | Full immutable audit trail |
| Reports & Export | No | CSV | CSV + PDF |
| Multi-currency | No | Yes | Yes |
| Field-Level Permissions | No | Preset tiers only | Preset tiers + granular overrides |
| Investor Portal | No | No | Yes (Phase 3) |
| In-app Repayments | No | No | Yes (Phase 3) |

**Subscription enforcement rules:**

- Limits are checked at the point of creation (e.g. creating a new investor, loan, or staff account).
- If a limit is reached, the owner is shown a clear upgrade prompt and blocked from creating the new record until they upgrade or free up a slot.
- Existing records are never deleted or locked when a plan is downgraded — they become read-only until the count falls within the lower tier's limit.
- Billing system integration is out of scope for Phase 1 but the data model must accommodate it from day one (subscription tier stored per tenant).

---

## 5. Multi-Tenancy Architecture

Each Owner account represents a **tenant**. The following isolation rules apply across the entire platform:

- All core data entities (investors, loans, repayment schedules, tasks, payments, staff) carry a `tenant_id` foreign key.
- All API queries are scoped to the authenticated user's `tenant_id` at the service layer — no cross-tenant data leakage is possible by design.
- Staff accounts belong to exactly one tenant and cannot be shared across workspaces.
- File uploads (KYC documents, proof of payment) are stored in tenant-scoped paths in object storage.
- Audit logs are isolated per tenant; platform-level admin logs are separate.

---

## 6. User Roles & Permissions

CrediLink defines two primary roles within a tenant workspace: **Owner** and **Staff**. Staff permissions are further controlled by **Staff Groups**, which are configured by the Owner.

### 6.1 Role Overview

| Role | Description |
|---|---|
| **Owner** | The subscribing account holder. Full access to all workspace features, configuration, billing, and staff management. |
| **Staff** | An invited user with task-execution permissions. Access is scoped by their assigned Staff Group. |
| **Investor** *(Phase 3)* | Read-only self-service portal user. Sees only their own loan data. |

### 6.2 Owner Permissions

The Owner has unrestricted access to:

- Investor onboarding and profile management (including KYC, next-of-kin, bank details)
- Loan agreement creation and lifecycle management
- Repayment schedule generation and management
- Staff invitation, group creation, and permission assignment
- Task creation and assignment
- Payment approval and reconciliation
- Dashboard, reports, and data export
- Audit log review
- Workspace configuration and subscription management
- Notification settings

### 6.3 Staff Groups & Feature Permissions

Owners create named Staff Groups and assign feature-level permissions to each group. Staff members are assigned to a group and inherit its permissions.

| Permission | Description |
|---|---|
| `view_investors` | Access investor profiles (fields visible controlled by field-level permissions — see 6.5) |
| `view_loan_details` | Access loan records (fields visible controlled by field-level permissions — see 6.5) |
| `process_repayments` | Mark repayment tasks as processed and upload proof |
| `view_liquidity` | View liquidity dashboard |
| `view_reports` | Access reports and export data |
| `manage_tasks` | Create and assign tasks (for senior or escalation staff) |

> **Privacy note:** A staff member without `view_investors` sees tasks referencing an anonymized loan reference code only — no investor name, contact, or financial detail is visible.

### 6.4 Feature Permission Matrix

| Feature | Owner | Staff (with permission) | Staff (without permission) |
|---|---|---|---|
| Investor profiles | Full CRUD | Field-scoped view (if `view_investors`) | Hidden |
| Loan details | Full CRUD | Field-scoped view (if `view_loan_details`) | Hidden |
| Repayment schedule | Full | Process + upload proof (if `process_repayments`) | No access |
| Task list | Full | Own tasks only | No access |
| Liquidity dashboard | Full | View (if `view_liquidity`) | No access |
| Reports & export | Full | View + export (if `view_reports`) | No access |
| Staff management | Full | No access | No access |
| Audit logs | Full | No access | No access |
| Workspace settings | Full | No access | No access |

### 6.5 Field-Level Permissions

Where a Staff Group has been granted `view_investors` or `view_loan_details`, the Owner can further control **which fields within those entities** are visible to that group. This prevents staff from seeing sensitive data (e.g. bank account numbers, national IDs) that is not required for their operational role.

#### Design Approach: Preset Tiers + Granular Overrides

Field-level permissions use a **two-layer model**:

1. **Preset Tiers (all plans):** The Owner selects a named visibility tier per entity per Staff Group. Tiers are pre-defined field bundles ordered from least to most sensitive.
2. **Granular Overrides (Max plan only):** On top of a selected preset, the Owner can toggle individual fields on or off for precise control.

This gives simplicity to most owners while offering full flexibility to Max plan tenants.

---

#### Investor Field Presets

| Tier | Fields Included |
|---|---|
| `Basic` | Investor code, surname, first name |
| `Contact` | + Email, phone, preferred communication channel |
| `Profile` | + Nationality, physical address, preferred currency |
| `Full` | + National ID, date of birth, tax ID, bank name, bank account number, branch code |

> **Default for new Staff Groups:** `Basic`

---

#### Loan Field Presets

| Tier | Fields Included |
|---|---|
| `Reference` | Loan code, status, maturity date |
| `Summary` | + Disbursement date, currency, repayment periods, tenor |
| `Standard` | + Principal amount, interest rate, monthly repayment, outstanding balance |
| `Full` | + Proceeds, effective rate, total interest, maturity amount, exchange rate, notes |

> **Default for new Staff Groups:** `Reference`

---

#### How It Works in Practice

The Owner configures field-level permissions when creating or editing a Staff Group. The configuration UI shows:

1. A dropdown to select the preset tier for each entity
2. On Max plan, an "Advanced" toggle that reveals individual field checkboxes pre-populated from the selected preset
3. A live preview panel: *"This group will see: loan code, status, maturity date, principal amount"*

The resolved field list is stored as a JSONB permissions object on the `staff_groups` table:

```json
{
  "view_investors": {
    "preset": "contact",
    "overrides": {
      "bank_account_number": false,
      "national_id": false,
      "date_of_birth": false
    }
  },
  "view_loan_details": {
    "preset": "standard",
    "overrides": {}
  }
}
```

#### Backend Enforcement

- Entities are fetched in full from the database — field filtering is applied at the **DTO serialization layer**, not in SQL queries. This keeps data access logic simple and centralizes visibility control in a single `FieldVisibilityService`.
- The `FieldVisibilityService` resolves the effective field list for the requesting user's Staff Group by merging the preset with any overrides.
- API responses for staff users never include fields outside their resolved field list, regardless of the endpoint called.
- Owner users always receive the full entity — field-level permissions do not apply to the Owner role.
- Investor portal users (Phase 3) always see all of their own fields — field-level permissions only apply to Staff.

#### Audit Consideration

When a staff member views an investor profile or loan record, the audit log records which field visibility tier and overrides were active at the time of access. This supports compliance review if a data privacy question arises later.

---

## 7. Authentication & Onboarding

### 7.1 Authentication Methods

- Email + OTP (one-time password sent to registered email)
- Google OAuth 2.0
- Staff accounts are invited via a unique invitation link and authenticate via OTP on first login
- Passwords are not used — all authentication is passwordless (OTP or OAuth)

### 7.2 Session Management

- JWT-based sessions with short-lived access tokens (15 minutes) and refresh tokens (7 days)
- Refresh token rotation enforced on every refresh
- Automatic session expiry after inactivity (configurable, default 30 minutes)
- All tokens transmitted via HTTPS only; refresh token stored in httpOnly cookie

---

### 7.3 Owner Onboarding Flow *(updated v2.4)*

After a new Owner authenticates (via Google OAuth or email OTP), they are directed to a structured onboarding wizard before accessing their dashboard. The wizard uses a **split-panel stepper layout**: a persistent left panel showing the step list and progress, and a right panel rendering the active step.

Authentication itself (sign-in / sign-up) happens on the landing page or a dedicated auth screen **before** the onboarding wizard is entered. The wizard begins post-authentication.

#### Onboarding Steps

```
[Sign In / Sign Up — Landing Page or Auth Screen]
            ↓
    Step 1 — Welcome Screen          (informational, no input required)
            ↓
    Step 2 — Workspace Setup         (REQUIRED)
            ↓
    Step 3 — Agreement Template      (REQUIRED)
            ↓
    Step 4 — Staff Groups Setup      (OPTIONAL — skippable)
            ↓
    Step 5 — Invite Staff            (OPTIONAL — skippable)
            ↓
    Step 6 — Setup Complete
            ↓
        Dashboard
            ↓
    Getting Started Checklist  (see Section 7.5)
```

---

#### Step 1 — Welcome Screen

A purely informational screen that sets expectations before the Owner begins configuration.

- Displays the RepayIntel logo and a welcome message personalised with the Owner's name
- Shows a 4-item summary of what will be configured: Workspace, Agreement Template, Staff Groups, Invitations
- Displays estimated time to complete: 5–10 minutes
- Single CTA: **Let's get started →**
- No back button on this step

---

#### Step 2 — Workspace Setup *(Required)*

Collects the foundational workspace configuration used throughout the platform.

**Fields captured:**

| Field | Type | Notes |
|---|---|---|
| Workspace / Organisation Name | Text | Appears on all agreements and investor-facing documents |
| Country | Select | Determines default locale and compliance context |
| Time Zone | Select | Used for scheduling reminders and due date calculations |
| Default Currency | Select | 5 quick-select options: USD, ZAR, GBP, EUR, ZWG |
| Default Notification Channel | Radio | Email / SMS / Both — default channel for investor notifications |
| Date Format | Select | DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD |
| Number Format | Select | Thousands separator style |

The Owner cannot proceed without completing all required fields. There is no Skip option on this step.

---

#### Step 3 — Agreement Template Setup *(Required)*

Configures the loan agreement template that will be used when generating agreements for new loans.

Two input modes are presented as tabs:

**Tab A — Start from a starter template:**
- Four starter cards are displayed: Compounded Bullet, Monthly Interest, Non-Compound Bullet, Blank Template
- The Owner selects one card; a live token preview panel renders a sample of the selected template with merge fields highlighted inline
- All available merge tokens are listed as clickable chips below the preview (click to copy)
- An **Edit template** button is available for inline editing before proceeding

**Tab B — Upload your own:**
- A drag-and-drop upload zone accepts DOCX or PDF files (max 10 MB)
- After upload, RepayIntel detects `{{token_name}}` placeholders in the document and renders a preview
- Available merge token chips are shown for reference

The Owner cannot proceed without either selecting a starter template or uploading a valid file. There is no Skip option on this step.

**Supported merge tokens:**

| Token | Resolves To |
|---|---|
| `{{investor_full_name}}` | Investor surname + first name |
| `{{investor_code}}` | Unique investor code |
| `{{investor_address}}` | Investor physical address |
| `{{investor_id_number}}` | National ID or passport number |
| `{{loan_code}}` | Unique loan code |
| `{{principal_amount}}` | Loan principal formatted with currency |
| `{{interest_rate}}` | Nominal annual interest rate |
| `{{interest_model}}` | Human-readable interest model name |
| `{{disbursement_date}}` | Loan disbursement date |
| `{{maturity_date}}` | Loan maturity date |
| `{{tenor_months}}` | Tenor in months |
| `{{monthly_repayment}}` | Calculated monthly repayment amount |
| `{{maturity_amount}}` | Total repayment at maturity |
| `{{owner_name}}` | Owner's registered name |
| `{{agreement_date}}` | Date the agreement is generated |
| `{{witness_name}}` | Witness full name (entered at generation time) |
| `{{workspace_name}}` | Workspace / organisation name |

---

#### Step 4 — Staff Groups Setup *(Optional — skippable)*

Allows the Owner to define permission groups before inviting staff. This step can be skipped and completed later from Settings → Staff & Permissions.

The UI presents a **tab-switching group builder**:
- Default groups pre-loaded: **Loan Officer** and **Finance**
- Each group panel shows:
  - An editable group name field
  - Feature-level permission toggles (one per permission from Section 6.3)
  - For each entity permission (`view_investors`, `view_loan_details`): a field visibility **preset selector** — a pill-style toggle with options: Basic / Contact / Profile / Full (investors) and Reference / Summary / Standard / Full (loans)
  - A live description below each preset selector explaining exactly which fields the selected tier exposes
- A **+ New Group** tab allows the Owner to create additional groups
- A Max plan upsell banner is shown at the bottom of the panel, linking to granular field-by-field overrides

Footer: **← Back** · **Skip for now** · **Save & Continue →**

---

#### Step 5 — Invite Staff *(Optional — skippable)*

Allows the Owner to queue invitation emails before finishing setup. This step can be skipped and completed later from Settings → Staff.

The UI provides:
- An add-form: Email Address, Full Name, Permission Group (select from groups created in Step 4)
- An **+ Add to invite list** button that appends the entry to a live invitee list
- Each invitee row shows: avatar initials, email, assigned group badge, and a remove button
- Invitations are dispatched when the Owner clicks **Send Invites & Finish →**

If this step is skipped, no invitations are sent and no staff records are created.

Footer: **← Back** · **Skip for now** · **Send Invites & Finish →**

---

#### Step 6 — Setup Complete

A confirmation screen displayed after all required steps are saved.

- Animated success indicator
- A 3-card summary showing the status of each configured area: Workspace (always Done), Template (always Done), Staff Groups (Done or Skipped)
- A **Getting Started Checklist** preview panel (see Section 7.5) showing the first 5 checklist items, with "Set up workspace & template" already marked complete
- Two CTAs: **Go to Dashboard →** (primary) · **Take a product tour** (secondary)

The Owner is taken to their dashboard on either action. The product tour launches as an overlay on the dashboard if selected.

---

#### Onboarding Persistence

- Progress through the wizard is saved at each step so the Owner can close the browser and resume later
- If an Owner exits before completing required steps, they are redirected back to the wizard on next login until both required steps are complete
- Once both required steps are saved, the Owner can freely navigate to the dashboard at any time

---

### 7.4 Staff Onboarding Flow *(updated v2.4)*

Staff members do not go through the Owner onboarding wizard. Their entry into the platform is invitation-driven.

#### Invitation Flow

1. The Owner creates or confirms a Staff Group with the required permissions (during Owner onboarding Step 4 or from Settings → Staff & Permissions at any time)
2. The Owner enters the staff member's email, name, and assigns a Permission Group — either during Owner onboarding Step 5 or from Settings → Staff
3. CrediLink generates a **unique, time-limited invitation link** (valid for 72 hours) and sends it to the staff member's email address
4. The invitation email contains: the Owner's workspace name, the staff member's assigned group, and the secure invitation link

#### First Login

5. The staff member clicks the invitation link
6. They are taken to a minimal sign-in screen — **OTP only** (no Google OAuth for staff accounts)
7. An OTP is sent to the email address on the invitation; the staff member enters the 6-digit code to verify
8. On first successful verification, the staff member completes a minimal profile: **Full Name** and **Phone Number**
9. The staff account is activated and the staff member is taken directly to their **task-centric Staff Dashboard** — there is no further onboarding wizard

#### Subsequent Logins

- Staff authenticate via email OTP on every subsequent login
- No password is ever set or required
- If the invitation link expires before use, the Owner can resend it from Settings → Staff

#### Key Design Constraints

- Staff cannot self-register — they can only enter the platform through an Owner's invitation
- A staff member belongs to exactly one tenant and cannot be shared across workspaces
- Staff group assignment can be changed by the Owner at any time; the change takes effect on the staff member's next page load
- Staff cannot view or change their own permission group

---

### 7.5 Getting Started Checklist & Product Tour *(new v2.4)*

#### Getting Started Checklist

After completing onboarding, the Owner's dashboard displays a **Getting Started Checklist** — a persistent, collapsible widget that guides the Owner through the first meaningful actions in their workspace.

**Checklist items:**

| # | Item | Completion Trigger |
|---|---|---|
| 1 | Set up workspace & template | Automatically marked done on completing Steps 2 & 3 of onboarding |
| 2 | Onboard your first investor | Marked done when the first investor record is saved |
| 3 | Create your first loan agreement | Marked done when the first loan is created (status: Draft or above) |
| 4 | Record your first repayment | Marked done when the first payment record is verified |
| 5 | Invite an investor to the portal | Marked done when the first investor portal invitation is sent *(Phase 3)* |

**Behaviour:**
- The checklist widget appears in the Owner Dashboard sidebar and on the Setup Complete screen
- Items are checked off automatically as the Owner completes each action — no manual marking required
- When all items are complete, the widget shows a "Portfolio ready" completion state and can be permanently dismissed
- The checklist is stored per tenant; progress persists across sessions
- The checklist is only visible to the Owner, not to Staff

#### Product Tour

A guided, overlay-based product tour is offered at two entry points:
1. The **Setup Complete** screen — via the "Take a product tour" CTA
2. The Owner Dashboard — via a persistent "Start tour" link in the Getting Started checklist widget

**Tour stops:**

| Stop | Element | Description |
|---|---|---|
| 1 | KPI cards | Explains the 4 headline metrics |
| 2 | Repayment Pressure Index | Explains the RPI gauge and liquidity insight |
| 3 | Upcoming repayments timeline | Shows the 30-day repayment view |
| 4 | Active tasks panel | Explains the task workflow and staff assignment |
| 5 | Getting Started checklist | Points to the checklist and explains next steps |

The tour can be exited at any step and relaunched at any time from the Help menu.

---

## 8. Feature Requirements

### 8.1 Investor Profile Management

Investor profiles are the foundational data entity upon which all loan agreements are built. The system must capture and securely store comprehensive investor profiles.

**Required fields:**
- Full legal name (surname and first name)
- Unique auto-generated investor code
- National ID or passport number
- Nationality
- Date of birth
- Physical address
- Email address
- Phone number (with country code)
- Preferred currency (ISO 4217)
- Preferred communication channel (Email, SMS, Both)
- Bank name, account number (encrypted at rest), and branch/routing code
- Tax identification number (optional)

**Next-of-Kin (mandatory):**
- Full name
- Relationship to investor
- Phone number
- Email address
- Physical address

**KYC document uploads:**
- National ID, Passport, Proof of Address, and Other
- File type, size, upload timestamp, and uploader are recorded

**Access control:** Investor profiles are visible to the Owner at all times. Staff visibility is controlled by the `view_investors` permission on their Staff Group.

---

### 8.2 Loan Agreement Management

CrediLink must support the full lifecycle of loan agreements with the following capabilities:

- Unique auto-generated loan codes following the existing convention (e.g. `LNMH090224`)
- Support for three interest calculation models:
  - **Compounded Bullet** — interest compounds monthly; full amount repaid at maturity
  - **Non-Compound Monthly Interest** — simple monthly interest paid periodically; principal at maturity
  - **Non-Compound Bullet** — simple interest for full term; entire amount repaid at maturity
- Configurable loan parameters: principal amount, proceeds, interest rate, disbursement date, maturity date, repayment periods, tenor (months and days), currency
- Automatic calculation of total interest, maturity amount, effective rate, and monthly repayment based on the selected interest model
- Loan status tracking: `Draft`, `Awaiting Signature`, `Active`, `Matured`, `Defaulted`, `Closed`, `Restructured`
- Support for loan renewals and restructuring with full audit trail
- Multi-currency denomination with exchange rate capture at disbursement
- Document attachment: signed agreements, disbursement proof, correspondence, amendments
- Assignment of a responsible staff member to each loan

**Interest Calculation Logic:**

*Compounded Bullet:*
```
effectiveRate = (1 + annualRate / 12) ^ tenorMonths - 1
maturityAmount = principal * (1 + annualRate / 12) ^ tenorMonths
totalInterest = maturityAmount - principal
monthlyRepayment = maturityAmount / repaymentPeriods
```

*Non-Compound Monthly Interest:*
```
monthlyInterest = principal * (annualRate / 12)
totalInterest = monthlyInterest * tenorMonths
maturityAmount = principal + totalInterest
monthlyRepayment = maturityAmount / repaymentPeriods
```

*Non-Compound Bullet:*
```
totalInterest = principal * annualRate * (tenorMonths / 12)
maturityAmount = principal + totalInterest
// Single payment at maturity
```

---

### 8.3 Loan Agreement Templates & Signature Workflow

#### Overview

Before a loan can be activated, a signed loan agreement must be obtained from all required parties: the **investor**, a **witness**, and the **Owner**. CrediLink manages this process end-to-end — from template setup through document generation, distribution, signature collection, and loan activation.

The loan status gate is strict: a loan cannot move from `Draft` to `Active` until a signed agreement has been uploaded and verified by the Owner.

---

#### 8.3.1 Agreement Template Management

The Owner uploads one or more loan agreement templates to their workspace. Templates are DOCX or PDF files containing **merge fields** — placeholder tokens that CrediLink replaces with actual loan and investor data when generating a specific agreement.

**Supported merge fields:** See Section 7.3 — Step 3 for the full token table.

**Template management rules:**
- Owners can upload multiple templates (e.g. one per loan type or jurisdiction)
- Each template has a name, description, and active/inactive status
- A default template can be set per tenant; it is pre-selected when generating an agreement
- Templates are stored in tenant-scoped object storage
- Only the Owner can upload, edit, or deactivate templates

---

#### 8.3.2 Agreement Generation

When a loan is in `Draft` status, the Owner or an assigned staff member (with `manage_tasks` permission) can trigger agreement generation.

**Generation steps:**
1. User selects a template from the tenant's available templates
2. User enters or confirms the **witness details**: full name and email address (defaults to next-of-kin if on file; can be overridden)
3. System merges all loan and investor data into the template, producing a populated PDF agreement
4. The generated document is stored against the loan record with status `Generated — Awaiting Signatures`
5. Depending on the workspace **Auto-Send Agreement** setting (see 8.3.6), the system either dispatches the agreement email automatically or creates a Send Reminder Task for the Owner

---

#### 8.3.3 Signature Task & Distribution

Upon agreement generation, the system behaviour depends on the workspace **Auto-Send Agreement** setting:

---

**When Auto-Send is ON (default):**

1. The system immediately **emails the agreement** to the investor's registered email address, CC'ing the witness email entered at generation time
2. The loan agreement record is updated to status `Sent`
3. A **Signature Collection Task** is automatically created, assigned to the Owner or a designated staff member, with the instruction to obtain all three wet signatures and re-upload the signed document

---

**When Auto-Send is OFF:**

1. The agreement is generated and saved — no email is dispatched
2. A **Send Reminder Task** is automatically created and assigned to the Owner, prompting them to send the agreement to the investor through their preferred channel outside the app
3. Once the Owner has sent the agreement manually, they mark the Send Reminder Task as complete — the loan agreement record updates to `Sent`
4. A **Signature Collection Task** is then created automatically, the same as in the auto-send flow above

> The Owner can also trigger a manual send from within the app at any time while the agreement is in `Generated` status, regardless of the Auto-Send setting. This dispatches the email immediately and transitions the agreement to `Sent`.

---

**Email to investor (auto-send or manual send from app):**
- Subject: `Loan Agreement — [Loan Code] — Action Required`
- Body: Notifies the investor that their loan agreement is attached, requests them to sign and return the document, and provides the Owner's contact details for any queries
- Attachment: Generated agreement PDF
- CC: Witness email address

**Required signatories:**
- Investor (physical signature on printed document)
- Witness (physical signature on printed document)
- Owner (physical signature on printed document)

---

#### 8.3.4 Signed Agreement Upload & Loan Activation

Once all parties have signed:

1. The Owner or staff member (with `process_repayments` or `manage_tasks` permission) uploads the scanned signed agreement against the Signature Task
2. The Owner reviews the uploaded document and either:
   - **Verifies** it — the Signature Task is marked `Completed`, the loan agreement record is updated to `Signed`, and the loan status changes from `Draft` to `Active`
   - **Rejects** it — the Owner provides a reason (e.g. missing signature, illegible scan), the task returns to `Assigned` status for re-upload
3. Upon activation, the repayment schedule is automatically generated based on the loan's interest model and terms
4. A disbursement confirmation notification is sent to the investor

**Loan activation is the single gate between Draft and Active. A loan cannot be activated by any other means.**

---

#### 8.3.5 Loan Agreement Lifecycle Summary

```
Draft
  │
  ├─ [Generate Agreement]
  │         │
  │    ┌────┴─────────────────────────────────┐
  │    │ Auto-Send ON                         │ Auto-Send OFF
  │    │                                      │
  │  [Email sent to investor + witness CC]  [Send Reminder Task created]
  │  [Agreement → Sent]                       │
  │  [Signature Collection Task created]    [Owner sends manually]
  │    │                                    [Mark Send Task complete]
  │    │                                    [Agreement → Sent]
  │    │                                    [Signature Collection Task created]
  │    └────────────────┬────────────────────┘
  │                     │
  │          [Signed doc uploaded by staff/Owner]
  │                     │
  │          [Owner verifies signed agreement]
  │                     │
  └───────────────────► Active
                          │
                  [Repayment schedule generated]
                  [Disbursement notification sent]
```

---

#### 8.3.6 Workspace Setting — Auto-Send Agreement

This setting is configured in **Workspace Settings** and applies globally to all loan agreement generation within the tenant.

| Setting | Behaviour |
|---|---|
| **Auto-Send Agreement: ON** (default) | System automatically emails the generated agreement to the investor (TO) and witness (CC) immediately upon generation. |
| **Auto-Send Agreement: OFF** | System generates and saves the agreement. A Send Reminder Task is created for the Owner. No email is dispatched until the Owner sends manually (inside or outside the app). |

**UI location:** Workspace Settings → Agreement Settings → Auto-Send Agreement toggle (ON / OFF)

**Access:** Owner only. Staff cannot view or change this setting.

**Audit logging:** Any change to this setting is recorded in the audit log with the previous and new value, timestamp, and the Owner's user ID.

> **Recommended default:** ON. Owners who prefer manual control can disable it during initial workspace setup or at any time thereafter.

---

### 8.4 Repayment Schedule & Task Workflow

The repayment and task workflow is the operational core of CrediLink. It connects the financial schedule (truth) to the staff execution layer (action).

**Repayment Schedule:**
- Auto-generated upon loan activation based on interest model and loan terms
- Each scheduled entry includes: period number, due date, expected amount, status (`Pending`, `Paid`, `Partial`, `Overdue`, `Waived`), outstanding balance, actual amount paid, variance, payment date
- Real-time calculation of days elapsed and days to maturity
- Support for partial payments, early repayments, and payment holidays with audit logging

**Task Generation:**
- When a repayment period becomes due (or at a configurable lead time), a **Task** is automatically generated and linked to the repayment schedule entry
- Tasks have a status of `Available`, `Assigned`, or `Completed`
- The Owner can assign tasks directly to staff, or staff can claim available tasks (based on group permissions)
- Each task requires a **Proof** upload before it can be marked complete

**Proof of Payment:**
- Staff upload proof document(s) against a task (image, PDF)
- Proof records: file URL, uploader, upload timestamp, and verifier (Owner or senior staff)
- Owner verifies or rejects proof; rejection requires a reason and returns the task to `Assigned` status
- A repayment schedule entry is only marked `Paid` after proof is verified and payment is recorded

**Payment Recording:**
- Each verified task results in a Payment record: amount paid, payment date, method (`Bank Transfer`, `Cash`, `Mobile Money`, `Other`), reference number, exchange rate at payment date
- Payments update the running balance on the repayment schedule

---

### 8.5 Owner Dashboard

The Owner Dashboard is the primary command centre and is designed to drive daily engagement through actionable real-time metrics.

**KPI Cards:**
- Total active investors
- Total active loans
- Total portfolio exposure (sum of outstanding principal)
- Total upcoming repayments (next 30 days)

**Repayment Pressure Index (RPI):**
- A gauge metric comparing available liquidity against repayments due in the next 30 days
- Expressed as a ratio and colour-coded (green / amber / red)
- Formula: `RPI = available_cash / total_repayments_due_30_days`

**Safe Borrow Capacity:**
- Calculated field: `available_cash - reserved_cash - total_repayments_due_30_days`
- Indicates how much additional capital the owner could responsibly take on

**Upcoming Repayments Timeline:**
- 30-day scrollable timeline view of all upcoming repayment due dates with amounts and loan references

**Loan Portfolio Charts:**
- Breakdown by interest model
- Breakdown by loan status
- Exposure by investor

**Active Tasks Summary:**
- Count of available, assigned, and overdue tasks
- Staff performance snapshot (tasks completed per staff member this week/month)

**Recent Activity Feed:**
- Latest payments recorded, tasks completed, and loans created

**Notifications Panel:**
- Inline notification feed with unread count

---

### 8.6 Staff Dashboard

The Staff Dashboard is task-centric and optimized for execution.

- **Available Tasks:** Tasks not yet assigned — staff can claim them
- **My Tasks:** Tasks assigned to the logged-in staff member, sorted by due date
- **Completed Tasks:** Historical completed tasks
- Each task card shows: loan reference (or anonymized reference if no `view_investors` permission), due date, amount due, and action button (Claim / Process / Upload Proof)
- Notification bell for new task assignments and upcoming deadlines

---

### 8.7 Liquidity Tracking

The Owner maintains a Liquidity record for their workspace with the following fields:

- Current cash balance (manually updated or updated on payment recording)
- Expected inflows (manually entered upcoming receipts outside of loan repayments)
- Reserved cash (funds committed to known outflows)
- Last updated timestamp

The RPI and Safe Borrow Capacity on the dashboard are derived from this record. The Owner can update liquidity figures at any time. All updates are audit logged.

---

### 8.8 Notifications & Alerts

Automated notifications are delivered via email and in-app channels (SMS is an optional integration for Pro and Max plans).

| Event | Timing | Channels |
|---|---|---|
| Agreement generated & sent | On generation | Email (investor + witness CC) |
| Signed agreement uploaded | On upload | In-app (Owner) |
| Loan activated | On activation | Email + In-app (investor) |
| Repayment due reminder | 7, 3, 1 days before due date | Email + In-app |
| Overdue payment alert | Day of, +3 days, +7 days | Email + In-app |
| Overdue escalation to Owner | +14 days overdue | Email + In-app |
| Task assigned to staff | On assignment | Email + In-app |
| Task overdue | Day of task due date | Email + In-app |
| Proof uploaded (to Owner) | On upload | In-app |
| Payment verified | On verification | In-app |
| Loan maturity approaching | 30, 14, 7 days before | Email + In-app |
| New loan created | On activation | In-app |

Users can mute non-critical notification types. Critical alerts (overdue escalations, system anomalies) cannot be muted.

---

### 8.9 Reports & Export

| Report | Access | Formats |
|---|---|---|
| Portfolio summary | Owner | CSV, PDF (Pro/Max) |
| Repayment schedule per loan | Owner | CSV, PDF (Pro/Max) |
| Overdue loans report | Owner | CSV, PDF (Pro/Max) |
| Cash flow projection (30/60/90 days) | Owner | CSV, PDF (Pro/Max) |
| Investor statement | Owner + Investor (Phase 3) | PDF |
| Staff task performance | Owner | CSV |
| Audit log export | Owner (Max) | CSV |

---

### 8.10 Audit Trail

Every significant action in CrediLink must be recorded in an immutable, append-only audit log (available on Max plan; limited on Pro).

**Logged events include:**
- User login and logout
- All create, update, and delete operations on investors, loans, repayments, tasks, and payments
- Proof upload, verification, and rejection
- Payment approval and rejection (with reason)
- Staff group creation and permission changes
- Subscription plan changes
- Data exports and report generation
- Liquidity record updates
- Notification delivery status

**Each log entry captures:** timestamp, user ID, user role, action type, affected entity type and ID, before-state (JSONB), after-state (JSONB), IP address, user agent.

Audit logs are immutable — no UPDATE or DELETE operations are permitted on this table by any role including the Owner.

---

## 9. Data Model

The following tables define CrediLink's core data schema. All tenant-scoped tables carry a `tenant_id` column. All tables include `created_at` and `updated_at` audit timestamps.

### 9.1 tenants

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| owner_user_id | UUID (FK) | References users.id |
| name | VARCHAR(200) | Workspace / business name |
| subscription_plan | ENUM | STARTER, PRO, MAX |
| preferred_currency | VARCHAR(3) | ISO 4217 default currency |
| country | VARCHAR(50) | |
| auto_send_agreement | BOOLEAN | Workspace setting: auto-email agreement to investor on generation (default: true) |
| is_active | BOOLEAN | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.2 users *(updated v2.4 — added `ui_theme`)*

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | Null for platform-level admin |
| email | VARCHAR(255) | Unique |
| first_name | VARCHAR(100) | |
| last_name | VARCHAR(100) | |
| role | ENUM | OWNER, STAFF, INVESTOR |
| phone | VARCHAR(20) | |
| staff_group_id | UUID (FK) | Null for Owner/Investor roles |
| investor_id | UUID (FK) | Null unless role = INVESTOR |
| ui_theme | ENUM | LIGHT, DARK, SYSTEM — stores the user's preferred UI colour scheme; defaults to SYSTEM |
| is_active | BOOLEAN | |
| last_login_at | TIMESTAMP | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

> **v2.4 note:** `ui_theme` is stored per user so that each team member's display preference is preserved independently across sessions and devices. The frontend reads this value on login and applies the corresponding theme. Default is `SYSTEM` (respects the OS-level dark/light mode preference). Owners and Staff can update this preference from their profile settings.

### 9.3 staff_groups

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| name | VARCHAR(100) | e.g. "Field Officers", "Senior Staff" |
| feature_permissions | JSONB | Array of feature permission strings (e.g. `["view_investors", "process_repayments"]`) |
| field_permissions | JSONB | Field-level visibility config per entity. Stores preset tier + granular overrides per permitted entity. See Section 6.5 for structure. |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.4 investors

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| investor_code | VARCHAR(20) | Unique per tenant, auto-generated |
| surname | VARCHAR(100) | |
| first_name | VARCHAR(100) | |
| national_id | VARCHAR(50) | |
| nationality | VARCHAR(50) | |
| date_of_birth | DATE | |
| email | VARCHAR(255) | |
| phone | VARCHAR(20) | |
| physical_address | TEXT | |
| preferred_currency | VARCHAR(3) | ISO 4217 |
| preferred_channel | ENUM | EMAIL, SMS, BOTH |
| bank_name | VARCHAR(100) | |
| bank_account_number | VARCHAR(50) | Encrypted at rest |
| bank_branch_code | VARCHAR(20) | |
| tax_id | VARCHAR(50) | |
| is_active | BOOLEAN | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| created_by | UUID (FK) | |

### 9.5 next_of_kin

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| investor_id | UUID (FK) | |
| full_name | VARCHAR(200) | |
| relationship | VARCHAR(50) | |
| phone | VARCHAR(20) | |
| email | VARCHAR(255) | |
| physical_address | TEXT | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.6 kyc_documents

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| investor_id | UUID (FK) | |
| tenant_id | UUID (FK) | For storage path scoping |
| document_type | ENUM | NATIONAL_ID, PASSPORT, PROOF_OF_ADDRESS, OTHER |
| file_name | VARCHAR(255) | |
| file_path | VARCHAR(500) | Tenant-scoped S3 path |
| file_size | BIGINT | |
| mime_type | VARCHAR(50) | |
| uploaded_by | UUID (FK) | |
| uploaded_at | TIMESTAMP | |

### 9.7 loans

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| loan_code | VARCHAR(20) | Unique per tenant, auto-generated |
| investor_id | UUID (FK) | |
| interest_model | ENUM | COMPOUNDED_BULLET, NON_COMPOUND_MONTHLY, NON_COMPOUND_BULLET |
| currency | VARCHAR(3) | |
| proceeds | DECIMAL(18,2) | |
| principal_amount | DECIMAL(18,2) | |
| interest_rate | DECIMAL(8,6) | Nominal annual rate |
| effective_rate | DECIMAL(8,6) | Calculated |
| disbursement_date | DATE | |
| maturity_date | DATE | |
| repayment_periods | INTEGER | |
| tenor_months | DECIMAL(6,2) | |
| tenor_days | INTEGER | |
| total_interest | DECIMAL(18,2) | |
| maturity_amount | DECIMAL(18,2) | |
| monthly_repayment | DECIMAL(18,2) | |
| status | ENUM | DRAFT, AWAITING_SIGNATURE, ACTIVE, MATURED, DEFAULTED, CLOSED, RESTRUCTURED |
| asset_class | VARCHAR(50) | |
| exchange_rate_at_disburse | DECIMAL(12,6) | |
| assigned_staff_id | UUID (FK) | |
| notes | TEXT | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| created_by | UUID (FK) | |

### 9.8 repayment_schedules

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| loan_id | UUID (FK) | |
| tenant_id | UUID (FK) | |
| period_number | INTEGER | |
| due_date | DATE | |
| expected_amount | DECIMAL(18,2) | |
| actual_amount_paid | DECIMAL(18,2) | |
| payment_date | DATE | |
| variance | DECIMAL(18,2) | actual - expected |
| outstanding_balance | DECIMAL(18,2) | |
| status | ENUM | PENDING, PAID, PARTIAL, OVERDUE, WAIVED |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.9 tasks

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| schedule_id | UUID (FK) | References repayment_schedules.id |
| loan_id | UUID (FK) | Denormalized for query convenience |
| title | VARCHAR(255) | |
| description | TEXT | |
| assigned_to | UUID (FK) | Staff user; null = Available |
| assigned_by | UUID (FK) | Owner or senior staff |
| due_date | DATE | |
| priority | ENUM | LOW, MEDIUM, HIGH, URGENT |
| status | ENUM | AVAILABLE, ASSIGNED, COMPLETED, CANCELLED |
| task_type | ENUM | REPAYMENT_COLLECTION, SIGNATURE_COLLECTION, SEND_REMINDER |
| completed_at | TIMESTAMP | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.10 payments

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| schedule_id | UUID (FK) | |
| loan_id | UUID (FK) | Denormalized |
| task_id | UUID (FK) | The task that triggered this payment |
| amount_paid | DECIMAL(18,2) | |
| currency | VARCHAR(3) | |
| exchange_rate | DECIMAL(12,6) | |
| payment_date | DATE | |
| method | ENUM | BANK_TRANSFER, CASH, MOBILE_MONEY, OTHER |
| reference | VARCHAR(100) | |
| status | ENUM | PENDING_VERIFICATION, VERIFIED, REJECTED |
| verified_by | UUID (FK) | Owner |
| verified_at | TIMESTAMP | |
| rejection_reason | TEXT | |
| recorded_by | UUID (FK) | |
| created_at | TIMESTAMP | |

### 9.11 proofs

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| task_id | UUID (FK) | |
| payment_id | UUID (FK) | |
| tenant_id | UUID (FK) | |
| file_url | VARCHAR(500) | Tenant-scoped S3 path |
| file_name | VARCHAR(255) | |
| uploaded_by | UUID (FK) | |
| uploaded_at | TIMESTAMP | |
| verified_by | UUID (FK) | |
| verified_at | TIMESTAMP | |
| rejection_reason | TEXT | |

### 9.12 liquidity

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | One record per tenant |
| cash_balance | DECIMAL(18,2) | |
| expected_inflows | DECIMAL(18,2) | |
| reserved_cash | DECIMAL(18,2) | |
| updated_at | TIMESTAMP | |
| updated_by | UUID (FK) | |

### 9.13 exchange_rates

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| from_currency | VARCHAR(3) | |
| to_currency | VARCHAR(3) | |
| rate | DECIMAL(12,6) | |
| source | ENUM | MANUAL, API_XE, API_OANDA |
| effective_date | DATE | |
| created_at | TIMESTAMP | |
| created_by | UUID (FK) | |

### 9.14 notifications

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| user_id | UUID (FK) | Target user |
| type | ENUM | REPAYMENT_REMINDER, OVERDUE_ALERT, MATURITY_WARNING, PAYMENT_RECEIVED, TASK_ASSIGNED, TASK_OVERDUE, SYSTEM_ALERT |
| channel | ENUM | EMAIL, SMS, IN_APP |
| title | VARCHAR(255) | |
| message | TEXT | |
| reference_type | VARCHAR(50) | LOAN, REPAYMENT, TASK, PAYMENT |
| reference_id | UUID | |
| is_read | BOOLEAN | |
| delivery_status | ENUM | PENDING, SENT, DELIVERED, FAILED |
| sent_at | TIMESTAMP | |
| created_at | TIMESTAMP | |

### 9.15 audit_logs

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| user_id | UUID (FK) | |
| user_role | VARCHAR(20) | Role at time of action |
| action | ENUM | CREATE, UPDATE, DELETE, LOGIN, LOGOUT, APPROVE, REJECT, EXPORT, UPLOAD, VERIFY |
| entity_type | VARCHAR(50) | |
| entity_id | UUID | |
| before_state | JSONB | |
| after_state | JSONB | |
| ip_address | VARCHAR(45) | |
| user_agent | VARCHAR(255) | |
| description | TEXT | |
| created_at | TIMESTAMP | Immutable |

### 9.16 loan_documents

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| loan_id | UUID (FK) | |
| tenant_id | UUID (FK) | |
| document_type | ENUM | AGREEMENT, DISBURSEMENT_PROOF, CORRESPONDENCE, AMENDMENT, OTHER |
| file_name | VARCHAR(255) | |
| file_path | VARCHAR(500) | |
| uploaded_by | UUID (FK) | |
| uploaded_at | TIMESTAMP | |

### 9.17 agreement_templates

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| name | VARCHAR(200) | Template display name |
| description | TEXT | |
| file_path | VARCHAR(500) | Tenant-scoped S3 path (DOCX or PDF) |
| file_name | VARCHAR(255) | Original filename |
| is_default | BOOLEAN | One default per tenant |
| is_active | BOOLEAN | Inactive templates cannot be selected |
| uploaded_by | UUID (FK) | |
| uploaded_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.18 loan_agreements

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| loan_id | UUID (FK) | References loans.id |
| template_id | UUID (FK) | Template used to generate this agreement |
| generated_file_path | VARCHAR(500) | S3 path of the generated (unsigned) agreement PDF |
| signed_file_path | VARCHAR(500) | S3 path of the re-uploaded signed agreement |
| witness_name | VARCHAR(200) | Witness full name entered at generation time |
| witness_email | VARCHAR(255) | Witness email address |
| status | ENUM | GENERATED, SEND_PENDING, SENT, SIGNED, VERIFIED, REJECTED |
| sent_at | TIMESTAMP | When the email was dispatched to investor |
| signed_uploaded_at | TIMESTAMP | When the signed copy was uploaded |
| signed_uploaded_by | UUID (FK) | Staff or Owner who uploaded the signed copy |
| verified_by | UUID (FK) | Owner who verified the signed agreement |
| verified_at | TIMESTAMP | |
| rejection_reason | TEXT | Populated if Owner rejects the upload |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.19 onboarding_progress *(new v2.4)*

Stores per-tenant state of the Owner onboarding wizard and Getting Started checklist. Allows resuming the wizard across sessions and tracking checklist completion.

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | One record per tenant |
| wizard_completed | BOOLEAN | True once both required steps (Workspace + Template) are saved |
| wizard_last_step | INTEGER | Last active step index; used to resume on re-login |
| checklist_investor_added | BOOLEAN | True when first investor record is saved |
| checklist_loan_created | BOOLEAN | True when first loan record is created |
| checklist_repayment_recorded | BOOLEAN | True when first payment is verified |
| checklist_investor_invited | BOOLEAN | True when first investor portal invitation is sent (Phase 3) |
| checklist_dismissed | BOOLEAN | True when Owner permanently dismisses the checklist widget |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

---

## 10. Non-Functional Requirements

### 10.1 Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Backend | Kotlin 1.9+ / Spring Boot 3.x | Type-safe, mature JVM ecosystem; aligns with existing team knowledge |
| Frontend | React 18+ with TypeScript | Component-based UI; strong typing; large ecosystem |
| UI Framework | Tailwind CSS + shadcn/ui | Rapid, consistent, accessible responsive design |
| Database | PostgreSQL 16+ | Robust relational DB with JSONB support; excellent for financial data |
| ORM | Spring Data JPA + Hibernate | Declarative repositories; audit entity support |
| Authentication | Spring Security + JWT | Industry-standard; OTP and OAuth2 integration support |
| Email | Spring Mail + SendGrid or AWS SES | Transactional email with delivery tracking |
| SMS | Twilio or Africa's Talking | International SMS with delivery receipts |
| File Storage | AWS S3 or compatible | Tenant-scoped object storage for documents and proofs |
| Scheduler | Spring `@Scheduled` | Cron-based daily/weekly checks for overdue and reminder events |
| Containerisation | Docker + Docker Compose | Consistent dev and production environments |
| CI/CD | GitHub Actions | Automated test, build, and deploy pipeline |
| API Docs | SpringDoc OpenAPI (Swagger) | Auto-generated, interactive API documentation |

### 10.2 Security

- All traffic over HTTPS / TLS 1.3
- Passwordless authentication (OTP + OAuth only)
- JWT with refresh token rotation; httpOnly cookies for refresh token storage
- RBAC enforced at both API (Spring Security `@PreAuthorize`) and UI (route guards) layers
- Multi-tenant data isolation enforced at service layer on every query
- AES-256 encryption at rest for sensitive fields (bank account numbers)
- BCrypt (cost 12) is not required given passwordless auth, but OTP secrets are hashed
- Rate limiting and brute-force protection on OTP endpoints
- Tenant-scoped file storage paths in S3
- Session timeout after configurable inactivity period (default 30 minutes)

### 10.3 Performance

- Dashboard page load under 2 seconds
- API response time under 500ms for standard operations
- Support for 50 concurrent sessions per tenant without degradation
- Background jobs (notifications, overdue checks) run asynchronously via Spring `@Async`

### 10.4 Responsive Design & UI Preferences *(updated v2.4)*

- Fully responsive across desktop, tablet, and mobile
- Staff dashboard is mobile-first (staff are likely to process tasks on mobile)
- Owner dashboard optimized for desktop but functional on tablet
- **Light and dark mode** are both supported across all screens. The active theme is determined by the user's `ui_theme` preference (stored in `users.ui_theme` — see Section 9.2). Options are `LIGHT`, `DARK`, and `SYSTEM` (follows the OS-level preference). Users can switch themes at any time from within the application; the preference is persisted server-side so it applies across all devices.

### 10.5 Data Backup & Recovery

- Automated daily database backups with 30-day retention
- Point-in-time recovery capability
- Target RTO: 4 hours
- Documented disaster recovery runbook required before go-live

---

## 11. Phased Delivery Roadmap

### Phase 1 — Core Platform MVP (Weeks 1–8)
- Tenant registration, Owner authentication (email OTP + Google OAuth)
- **Owner onboarding wizard** (Welcome → Workspace Setup → Agreement Template → Staff Groups → Invite Staff → Setup Complete) with wizard progress persistence
- **Getting Started Checklist** widget on Owner Dashboard
- Staff invitation, Staff Groups, and permission assignment (including field-level presets)
- Investor onboarding with full profile, next-of-kin, and KYC document upload
- Loan agreement template upload and merge field system
- Loan agreement creation with all 3 interest models and auto-calculated fields
- Agreement generation, email distribution (investor + witness CC), and Signature Task workflow
- Signed agreement upload and Owner verification → loan activation gate
- Repayment schedule auto-generation on loan activation
- Basic Owner and Staff dashboards (KPI cards, task list including signature tasks)
- Subscription plan enforcement (Starter / Pro / Max limits)
- Audit trail logging (Max plan)
- Light and dark mode UI theme support (per-user preference)
- Responsive UI
- Public landing page (all 11 sections)

### Phase 2 — Automation & Finance (Weeks 9–14)
- Automated task generation linked to repayment schedule entries
- Proof of payment upload and Owner verification workflow
- Payment recording and running balance updates
- Full Owner Dashboard (RPI gauge, 30-day timeline, portfolio charts, staff performance)
- Automated email and in-app notifications (reminders, overdue alerts, task assignments, agreement events)
- SMS notification integration (Pro/Max)
- Liquidity tracking module (cash balance, RPI, Safe Borrow Capacity)
- Multi-currency support with exchange rate capture
- Reports and data export (CSV; PDF for Pro/Max)
- Granular field-level permission overrides (Max plan)
- **Product tour** overlay on Owner Dashboard

### Phase 3 — Investor Portal & Advanced Features (Weeks 15–20)
- Investor self-service portal (read-only: loan details, balances, repayment history)
- Downloadable investor statements (PDF)
- Advanced portfolio analytics and risk indicators
- Data migration tooling from Excel/spreadsheet (import wizard)
- Billing system integration groundwork
- Getting Started Checklist item 5: Invite investor to portal

---

## 12. Landing Page Specification

The CrediLink landing page is a high-conversion SaaS marketing page. Its single goal is to move a visitor from awareness to account creation. All primary CTAs across the page scroll to the `#auth-section` at the bottom.

### Page Structure

```
Navigation
Hero
Problem
Solution
How It Works
Feature Highlights
Product Screenshots
Pricing
Trust & Security
FAQ
Authentication (Login / Signup)
Footer
```

---

### 12.1 Navigation Bar

A clean, minimal navigation bar that keeps visitors focused.

**Left:** CrediLink logo

**Centre links:** Features · How it Works · Pricing

**Right CTA:** `Sign In` · `Try Free` (primary button)

Both `Sign In` and `Try Free` scroll to `#auth-section`.

---

### 12.2 Hero Section

The most important section. Must communicate the core value proposition immediately.

**Headline:** Manage Investor Loans Without Spreadsheets

**Subheadline:** Track investors, automate repayments, assign tasks to your team, and manage your entire loan portfolio from one secure platform.

**Supporting line:** Used by investment clubs, private lenders, SMEs, and cooperatives.

**CTA Buttons:**
- `Try Free` → scrolls to `#auth-section`
- `See How It Works` → scrolls to `#how-it-works`

---

### 12.3 Problem Section

Show visitors that CrediLink understands their pain before presenting the solution.

**Section title:** Sound familiar?

**Problems to highlight:**
- Tracking loans across multiple spreadsheets
- Missing repayment deadlines and chasing investors manually
- No visibility into cash flow pressure or portfolio exposure
- Difficulty coordinating staff on repayment follow-ups
- Sensitive investor data shared too broadly with team members
- No audit trail when disputes arise

**Visual suggestion:** Side-by-side contrast — messy spreadsheet on the left, clean CrediLink dashboard on the right.

---

### 12.4 Solution Section

**Section title:** CrediLink replaces the spreadsheet chaos with a structured loan management workflow.

**Solution pillars:**
- Investor profiles with full KYC and document management
- Loan agreements generated from your own templates, sent for signing, and tracked to activation
- Automated repayment schedules with staff task assignments
- Proof-of-payment capture and Owner verification
- Real-time portfolio dashboard with liquidity insights

---

### 12.5 How It Works

**Section title:** Up and running in three steps

**Steps:**

1. **Add your investors and loans** — onboard investors, upload agreement templates, and create loan records with automatic calculations.
2. **Agreements get signed, loans go live** — generate and send agreements for signature, upload the signed copy, and the loan activates automatically.
3. **Repayments become tasks for your team** — every repayment due becomes an assignable task. Staff process, upload proof, and you verify — all from one dashboard.

Use numbered icons or illustrated step diagrams.

---

### 12.6 Feature Highlights

**Section title:** Everything you need to manage private investor loans

| Feature | Description |
|---|---|
| Investor Management | Onboard investors with full KYC, next-of-kin, and bank details — all securely stored. |
| Loan Agreement Workflow | Upload your own templates, generate agreements with auto-merged data, send for signing, and activate with one click. |
| Repayment Task Automation | Every scheduled repayment becomes an assignable task for your team — no follow-up falls through the cracks. |
| Proof-of-Payment Tracking | Staff upload payment proof against every task. You verify before the record is marked paid. |
| Portfolio Dashboard | See exposure, repayment pressure, upcoming obligations, and liquidity in real time. |
| Staff Permissions | Invite team members, create permission groups, and control exactly which investor and loan fields each group can see. |
| Multi-Currency Support | Manage loans across USD, ZAR, GBP, EUR, ZWG, and more. |
| Audit Trail | Every action is logged. Nothing gets lost, changed, or disputed without a record. |

---

### 12.7 Product Screenshots

Display actual product UI to build trust and reduce uncertainty.

**Screens to show:**
- Owner Dashboard (KPI cards + Repayment Pressure gauge)
- Loan detail view with repayment schedule
- Task management list (signature tasks + repayment tasks)
- Staff permissions configuration
- Agreement generation and signature workflow

> **Note:** Real screenshots will be substituted during Phase 1 build. High-fidelity mockups or wireframes should be used at launch of the landing page.

---

### 12.8 Pricing Section

**Section title:** Simple, transparent pricing

Display three plan cards side by side. The Pro plan should be visually highlighted as recommended.

| | Starter | Pro ⭐ Recommended | Max |
|---|---|---|---|
| Investors | 2 | 5 | Unlimited |
| Active Loans | 2 | 10 | Unlimited |
| Staff Accounts | 1 | 4 | Unlimited |
| Field-Level Permissions | Preset tiers | Preset tiers | Preset + overrides |
| Audit Logs | — | Limited | Full |
| Reports & Export | — | CSV | CSV + PDF |
| Multi-currency | — | ✓ | ✓ |
| Investor Portal | — | — | Phase 3 |

**CTA under each plan:** `Start Free`

All three CTAs scroll to `#auth-section`.

---

### 12.9 Trust & Security Section

**Section title:** Your financial data is in safe hands

**Trust signals:**
- All data encrypted in transit (TLS 1.3) and at rest (AES-256)
- Passwordless authentication — no passwords to steal
- Role-based access control with field-level privacy
- Complete audit trail of every action
- Tenant-isolated workspaces — your data is never shared with other accounts
- Daily automated backups with point-in-time recovery

**Optional:** Security badge icons, "Built for financial privacy" statement.

---

### 12.10 FAQ Section

**Section title:** Frequently asked questions

| Question | Answer |
|---|---|
| Do I need accounting knowledge? | No. CrediLink is designed for operational loan tracking, not accounting. If you can manage a spreadsheet, you can use CrediLink. |
| Can I use my own loan agreement templates? | Yes. Upload your own DOCX or PDF templates with merge fields. CrediLink fills in the loan and investor details automatically. |
| How does the signing process work? | CrediLink generates a populated agreement and emails it to your investor and witness. Once signed, you or your staff upload the scanned copy and activate the loan. |
| Can I invite staff members? | Yes. You can create staff groups, assign permissions, and control exactly which investor and loan fields each group can see. |
| How are repayments tracked? | Each scheduled repayment becomes a task assigned to a staff member. They process the payment, upload proof, and you verify — all within the platform. |
| Is my investors' data private from my staff? | Yes. Field-level permissions let you control exactly which investor and loan fields each staff group can see — down to individual fields on the Max plan. |
| What currencies are supported? | USD, ZAR, GBP, EUR, ZWG, and more. Exchange rates are captured at each transaction point. |
| Can I export my data? | Yes. Pro and Max plans support CSV and PDF exports for reports, repayment schedules, and investor statements. |

---

### 12.11 Authentication Section

**Anchor:** `#auth-section`

**Section title:** Start Managing Your Loans Today

**Options:**

```
[ Continue with Google ]

          — OR —

  [ Enter your email address ]
        [ Send OTP → ]

  After submission:
  [ Enter the 6-digit code sent to your email ]
             [ Verify → ]
```

New users proceed to the Owner onboarding wizard (Section 7.3) after verification. Returning users land on their dashboard.

---

### 12.12 Footer

**Columns:**
- **Product:** Features · Pricing · How it Works · Changelog
- **Support:** Documentation · Contact · FAQ
- **Legal:** Terms of Service · Privacy Policy · Cookie Policy

**Bottom bar:** © 2026 CrediLink. All rights reserved. | Cookie consent notice.

---

## 13. Success Metrics

| Metric | Target |
|---|---|
| Tenant activation rate | 80% of registered Owners complete onboarding within 7 days |
| Loan digitization | 100% of active loans entered within 30 days of tenant activation |
| Agreement workflow adoption | 90% of new loans use the template + signature workflow within 60 days of Phase 1 launch |
| Missed repayment follow-ups | Zero missed follow-ups due to system gaps (automated reminders cover all active loans) |
| Task completion rate | 90%+ of generated tasks completed on or before due date within 60 days of go-live |
| Repayment reconciliation time | 70% reduction vs manual spreadsheet process |
| Investor portal adoption (Phase 3) | All active investors accessing portal within 60 days of Phase 3 launch |
| System uptime | 99.5% or higher |
| Plan upgrade conversion | 20% of Starter tenants upgrade to Pro within 90 days |

---

## 14. Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Low staff adoption of task workflow | Operational benefit not realised | Medium | Simple mobile-first task UI; staff onboarding guide; Owner dashboard highlights incomplete tasks |
| Subscription limit hit mid-workflow | Poor user experience; data loss risk | Medium | Enforce limits at creation point only; existing records remain accessible; clear upgrade prompt |
| Multi-tenancy data leak | Critical security and compliance failure | Low | Tenant scoping enforced at service layer on every query; automated integration tests covering cross-tenant isolation |
| OTP delivery failure | Staff or Owner locked out | Medium | Retry logic; fallback to alternative email; support contact for manual unlock |
| Auto-Send OFF but Owner forgets to send manually | Loan stuck in Awaiting Signature indefinitely | Low | Send Reminder Task is created immediately with a due date; overdue task notification escalates to Owner at +3 days |
| Merge field errors in generated agreement | Incorrect data in legal document | Medium | Preview step before sending; unit tests for all merge fields; Owner reviews generated PDF before dispatch |
| Signed agreement upload rejected repeatedly | Loan stuck in Awaiting Signature | Low | Clear rejection reason from Owner; task re-opens immediately; escalation notification at 7+ days |
| Agreement email not received by investor | Loan activation blocked | Medium | In-app copy of generated PDF accessible to Owner for manual forwarding; delivery status tracked |
| Currency assumption errors during migration | Incorrect balances | Medium | Migration wizard requires explicit currency confirmation per loan; no default assumed |
| Interest calculation mismatch | Financial discrepancies | Low | Unit tests for all 3 interest models against known spreadsheet values; $0.01 tolerance validation |
| Owner abandons onboarding wizard before completing required steps | Workspace not usable; poor first-run experience | Medium | Wizard progress saved per step; Owner redirected back to wizard on next login until required steps are complete |
| Scope creep | Delayed delivery | High | Strict phased delivery; change request process; AI features explicitly deferred |

---

## 15. Glossary

| Term | Definition |
|---|---|
| Auto-Send Agreement | A workspace-level setting that controls whether CrediLink automatically emails a generated loan agreement to the investor and witness, or creates a Send Reminder Task for the Owner to dispatch it manually. |
| Send Reminder Task | A system-generated task of type `SEND_REMINDER` created when Auto-Send Agreement is OFF. It prompts the Owner to send the agreement through their preferred channel and mark it as sent. |
| Agreement Template | A DOCX or PDF file uploaded by the Owner containing merge field tokens. CrediLink populates these tokens with loan and investor data to generate a specific loan agreement. |
| Merge Field | A token in an agreement template (e.g. `{{investor_full_name}}`) that is replaced with actual data during agreement generation. |
| Signature Task | A system-generated task of type `SIGNATURE_COLLECTION` created when a loan agreement is generated. It tracks the collection and upload of the signed agreement. |
| Awaiting Signature | A loan status indicating that an agreement has been generated and sent but a verified signed copy has not yet been received. |
| Field-Level Permission | A permission control that restricts which individual fields within an entity (e.g. investor profile, loan record) are visible to a Staff Group. |
| Field Preset Tier | A named bundle of fields representing a visibility level for an entity. Owners assign a preset tier per Staff Group (e.g. Contact, Standard). |
| Granular Override | A Max plan feature allowing the Owner to toggle individual fields on or off on top of a selected preset tier. |
| FieldVisibilityService | The backend service responsible for resolving the effective list of visible fields for a given Staff Group and applying it at the DTO serialization layer. |
| Getting Started Checklist | A persistent, collapsible widget on the Owner Dashboard that guides the Owner through the first 5 meaningful actions in their workspace. Items are checked off automatically as actions are completed. |
| Product Tour | A guided, overlay-based walkthrough of the Owner Dashboard, available from the Setup Complete screen and the Getting Started Checklist widget. |
| Onboarding Wizard | The structured multi-step setup flow presented to new Owners after authentication. Consists of 6 steps: Welcome, Workspace Setup, Agreement Template, Staff Groups, Invite Staff, and Setup Complete. |
| ui_theme | A per-user preference stored in the users table controlling the application's colour scheme. Values: LIGHT, DARK, SYSTEM. |
| Tenant | An isolated workspace belonging to one Owner. All data in CrediLink is scoped to a tenant. |
| Owner | The subscribing user who created the tenant workspace. Has full administrative control. |
| Staff Group | A named collection of permissions assigned to one or more staff members by the Owner. |
| Repayment Pressure Index (RPI) | A ratio of available cash to total repayments due in the next 30 days. Used to gauge liquidity risk. |
| Safe Borrow Capacity | The estimated additional capital an Owner could responsibly take on given current liquidity and obligations. |
| Compounded Bullet | A loan where interest compounds monthly and the full amount (principal + compounded interest) is repaid at maturity. |
| Non-Compound Monthly Interest | A loan where simple interest is calculated and paid monthly, with principal returned at maturity. |
| Non-Compound Bullet | A loan where simple interest is calculated for the full term and the entire amount is repaid at maturity in a single payment. |
| Task | An operational unit of work — either a repayment collection or signature collection — assigned to a staff member for execution. |
| Proof | A document uploaded by staff to evidence that a repayment has been made or an agreement has been signed. |
| KYC | Know Your Customer — the process of verifying investor identity via ID documents and address confirmation. |
| Next-of-Kin | The investor's designated emergency contact or beneficiary, captured at onboarding. Defaults as the witness CC on agreement emails. |
| Tenor | The total duration of a loan agreement, expressed in months and/or days. |
| Disbursement | The transfer of loan proceeds from the investor to the borrowing organization. |
| MVP | Minimum Viable Product — the first functional release of CrediLink with core features only. |
