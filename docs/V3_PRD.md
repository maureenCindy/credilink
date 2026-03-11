# CrediLink SaaS
## Loan Management Platform — Product Requirements Document

| | |
|---|---|
| **Document Version** | 2.9 |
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
| 2.4 | Mar 2026 | Updated Owner Onboarding Flow (Section 7.3) to match designed workflow; expanded Staff Onboarding Flow (Section 7.4); added Getting Started Checklist & Product Tour (Section 7.5); added `ui_theme` to users table (Section 9.2) and noted in Section 10.4 |
| 2.5 | Mar 2026 | Replaced file-upload template model with structured JSONB template builder throughout: updated Step 3 onboarding (Section 7.3), rewrote Section 8.3.1–8.3.2, added new Section 8.3.7 (Template Storage & PDF Generation Architecture), replaced agreement_templates schema (Section 9.17), updated loan_agreements schema (Section 9.18), added Puppeteer microservice to technology stack (Section 10.1) |
| 2.6 | Mar 2026 | Removed template type picker from onboarding Step 3 and Section 8.3.1 — all templates share one identical structure; interest model resolves from `{{interest_model}}` token on the loan record at generation time, not from the template. Step 3 now opens directly on the variable form + live preview. |
| **2.7** | **Mar 2026** | **Introduced Agreement Mode — a two-dimension workspace setting (Template Source × Document Handling) that collapses into 3 operational modes: Builder + Full Workflow, Builder + Track Only, External + Track Only. Rewrote Section 8.3 entirely, updated Section 7.3 Step 3 onboarding, updated tenants schema (Section 9.1), updated agreement_templates and loan_agreements schemas (Sections 9.17–9.18), added document access control setting. All clauses now fully optional with defaults as suggestions; + Add Clause and drag-to-reorder added to builder.** |
| **2.8** | **Mar 2026** | **Moved Document Access Control from template Page tab to Staff Groups & Permissions (Section 6.4, Section 8.3.11). Added Investor Next of Kin as 11th default clause in the template builder (Sections 7.3, 8.3.5) with tokens `{{investor_next_of_kin_name}}`, `{{investor_next_of_kin_relationship}}`, `{{investor_next_of_kin_contact}}`. Added Section 1.1 (Investor Next of Kin) to the document preview layout. Removed `agreement_doc_access` from tenants table (Section 9.1); added `view_agreements` permission to staff_groups feature_permissions (Section 9.3). Updated page_config to no longer include doc_access.** |
| **2.9** | **Mar 2026** | **Redesigned Staff Groups (Section 6.3, 6.4, 6.5, 7.3 Step 4, 9.3). Replaced flat permission list with entity-based access model: 7 entities (Investors, Loans, Repayments, Payments, Tasks, Reports, Audit Logs) each with a master toggle and action-level checkboxes with dependency auto-enabling. Field visibility now uses 5 tier presets (None/Reference/Basic/Standard/Full) per entity rather than per-entity-type only. Onboarding Step 4 redesigned with group list view + slide-in editor overlay with 3 tabs (Identity, Feature Access, Field Visibility). Staff group identity now includes description and colour. Updated staff_groups schema (Section 9.3) with new columns: description, colour, feature_access (JSONB entity→actions map), field_visibility (JSONB entity→tier map).** |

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
   - 8.3 Loan Agreement Settings & Workflow *(updated v2.7)*
     - 8.3.1 Agreement Mode — Three Operational Modes
     - 8.3.2 Mode 1: Builder + Full Workflow
     - 8.3.3 Mode 2: Builder + Track Only
     - 8.3.4 Mode 3: External + Track Only
     - 8.3.5 Template Builder — Editor & Clauses
     - 8.3.6 Agreement Generation Wizard
     - 8.3.7 Signature Task & Distribution
     - 8.3.8 Signed Agreement Upload & Loan Activation
     - 8.3.9 Loan Agreement Lifecycle Diagrams
     - 8.3.10 Template Storage & PDF Generation Architecture
     - 8.3.11 Document Access Control *(updated v2.8)*
     - 8.3.12 Workspace Setting — Auto-Send Agreement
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

### 6.3 Staff Groups & Feature Permissions *(updated v2.9)*

Owners create named Staff Groups and assign **entity-based** feature permissions to each group. Each group has an identity (name, description, colour) and two permission layers: **Feature Access** (what actions can be performed) and **Field Visibility** (what data fields are visible).

Staff members are assigned to a group and inherit its permissions.

#### Entity-Based Access Model

Permissions are organized by **7 entities**, each with a master enable/disable toggle and granular action checkboxes:

| Entity | Available Actions | Dependencies |
|---|---|---|
| **Investors** | View List, View Profile, Create, Edit, Export | Edit → View Profile, Create → View Profile |
| **Loans** | View List, View Detail, Create, Edit, Change Status, Export | Edit → View Detail, Create → View Detail, Change Status → View Detail |
| **Repayments** | View Schedule, Record Payment, Upload Proof, Export | Record Payment → View Schedule, Upload Proof → View Schedule |
| **Payments** | View, Approve, Reject, Export | Approve → View, Reject → View |
| **Tasks** | View Own, View All, Create, Mark Complete | Create → View Own, Mark Complete → View Own |
| **Reports** | View, Export CSV, Export PDF | — |
| **Audit Logs** | View | — |

**Dependency auto-enabling:** When an action is enabled that depends on another (e.g. Edit depends on View Profile), the dependency is automatically enabled and marked as "(auto)". Disabling a dependency also disables all actions that depend on it.

> **Privacy note:** A staff member without the Investors entity enabled sees tasks referencing an anonymized loan reference code only — no investor name, contact, or financial detail is visible.

#### Group Identity

Each Staff Group has:
- **Name** (required) — e.g. "Loan Officer", "Finance Team"
- **Description** (optional) — brief role summary
- **Colour** — one of 8 colour options (blue, emerald, violet, amber, rose, cyan, slate, orange), used to identify the group in staff lists and task assignments

### 6.4 Feature Permission Matrix *(updated v2.9)*

| Entity / Feature | Owner | Staff (entity enabled) | Staff (entity disabled) |
|---|---|---|---|
| Investors | Full CRUD | Action-scoped access + field-scoped view (see 6.5) | Hidden |
| Loans | Full CRUD | Action-scoped access + field-scoped view (see 6.5) | Hidden |
| Repayments | Full | Action-scoped (View Schedule, Record, Upload, Export) | No access |
| Payments | Full | Action-scoped (View, Approve, Reject, Export) | No access |
| Tasks | Full | Action-scoped (View Own/All, Create, Mark Complete) | No access |
| Reports | Full | Action-scoped (View, Export CSV, Export PDF) | No access |
| Audit Logs | Full | View (if enabled) | No access |
| Agreement documents | Full | View stored files (if `view_agreements` enabled) | No access |
| Staff management | Full | No access | No access |
| Workspace settings | Full | No access | No access |

### 6.5 Field-Level Permissions *(updated v2.9)*

For each entity enabled in a Staff Group's Feature Access, the Owner can control **which data fields** are visible to that group via **tier-based presets**. This prevents staff from seeing sensitive data (e.g. bank account numbers, national IDs) that is not required for their operational role.

Only entities enabled in Feature Access appear in the Field Visibility configuration. Disabling an entity automatically sets its field visibility to `None`.

#### Design Approach: Tier Presets per Entity + Granular Overrides

Field-level permissions use a **two-layer model**:

1. **Tier Presets (all plans):** The Owner selects a named visibility tier per entity per Staff Group. Tiers are pre-defined field bundles ordered from least to most sensitive. Each entity defines its own set of tiers.
2. **Granular Overrides (Max plan only):** On top of a selected preset, the Owner can toggle individual fields on or off for precise control.

---

#### Entity Field Tiers

**Investors:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Investor Code |
| `Basic` | Investor Code, Full Name, Email |
| `Standard` | + Phone, Address, Currency |
| `Full` | + National ID, Bank Details, Tax ID, KYC Docs, Next of Kin |

**Loans:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Loan Code, Status |
| `Basic` | + Investor, Disbursement Date, Maturity Date |
| `Standard` | + Principal, Interest Rate, Monthly Repayment |
| `Full` | + Proceeds, Effective Rate, Total Interest, Notes |

**Repayments:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Due Date, Status |
| `Basic` | + Expected Amount |
| `Standard` | + Actual Paid, Payment Date, Variance |
| `Full` | + Outstanding Balance, Proof of Payment, Notes |

**Payments:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Payment Ref |
| `Basic` | + Amount, Date |
| `Standard` | + Status, Method |
| `Full` | + Currency, Exchange Rate, Proof |

**Tasks:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Basic` | Title, Due Date, Status |
| `Full` | + Description, Priority, Assigned By |

**Reports / Audit Logs:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Full` | All data |

---

#### How It Works in Practice

The Owner configures field visibility in the **Field Visibility tab** of the group editor (see Section 7.3 Step 4). The configuration UI shows:

1. Only entities enabled in Feature Access
2. A **segmented tier selector** per entity (button bar with tier names)
3. A **field preview card** below each selector showing visible fields (green chips with check marks) and hidden fields (greyed-out with strikethrough)
4. On Max plan, an "Advanced" toggle that reveals individual field checkboxes pre-populated from the selected preset

The resolved field visibility is stored as a JSONB object on the `staff_groups` table:

```json
{
  "investors": "basic",
  "loans": "standard",
  "repayments": "standard",
  "payments": "basic",
  "tasks": "basic",
  "reports": "none",
  "auditlogs": "none"
}
```

#### Backend Enforcement

- Entities are fetched in full from the database — field filtering is applied at the **DTO serialization layer**, not in SQL queries. This keeps data access logic simple and centralizes visibility control in a single `FieldVisibilityService`.
- The `FieldVisibilityService` resolves the effective field list for the requesting user's Staff Group by looking up the tier preset and applying any Max-plan overrides.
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

#### Step 3 — Loan Agreement Setup *(Required — updated v2.7)*

Defines how the workspace produces and handles loan agreements. This step has two sub-states.

---

**Sub-state 3a — Agreement Mode Picker**

Three cards are presented. The Owner selects one and clicks **Continue →**.

| Mode | Card Label | Description |
|---|---|---|
| 1 | **Builder + Full Workflow** | RepayIntel generates agreements from your configured template. Signed copies are uploaded and stored in-app. Full document trail. |
| 2 | **Builder + Track Only** | RepayIntel generates agreements from your template. You handle signing offline. App tracks status only — no file storage. |
| 3 | **External + Track Only** | You produce agreements outside RepayIntel using your own template or lawyer. App tracks loans and repayments only. Optionally upload signed copies per loan. |

A small explanatory note beneath the cards explains that this setting can be changed later in Settings → Loan Agreements.

**Privacy note** (shown for Mode 3): *"Your agreement documents stay entirely in your hands — RepayIntel never stores them unless you choose to upload."*

---

**Sub-state 3b — Mode-specific Configuration**

**If Mode 1 or Mode 2 selected (Builder modes):**

Full-page split screen. Left: configuration form. Right: live document preview.

*Header tab:*
- **Workspace Tagline** — optional; shown in the agreement header below the workspace name. If blank, the line is hidden with no gap.
- **Governing Law & Jurisdiction** — required; used in the governing law clause.
- Read-only reference grid of all auto-fill tokens.

*Clauses tab:*

An accordion list of clauses. All clauses are optional — there are no required clauses. Sensible defaults are pre-loaded as a starting point; the Owner can edit, delete, reorder, or add custom clauses freely.

- Each clause has a title field, body textarea, and a drag handle for reordering
- A **+ Add Clause** button appends a new blank clause at the end of the list
- Deleting a clause removes it entirely from the stored template
- A clause is only included in generated documents if both its title and body are non-empty
- If title is filled but body is empty (or vice versa), a validation warning is shown on Save

**Default clauses pre-loaded (all deletable and editable):**
1. Purpose of Loan
2. Repayment Obligation
3. Late Payment Penalty
4. Default
5. Early Repayment
6. Confidentiality
7. Representations & Warranties
8. Amendments
9. Investor Next of Kin *(references `{{investor_next_of_kin_name}}`, `{{investor_next_of_kin_relationship}}`, `{{investor_next_of_kin_contact}}`)*
10. Governing Law & Jurisdiction *(references `{{governing_law_jurisdiction}}`)*
11. Entire Agreement

*Page tab:*
- Paper size: A4 (default) or Letter
- Margins: top, bottom, left, right (in mm)
- Font scale: 0.85× to 1.15×

> **Note:** Document Access Control is configured per Staff Group in Settings → Staff Groups & Permissions (see Section 6.4 and Section 8.3.11), not in the template builder.

**Right panel:** Live document preview — same HTML/CSS as the Puppeteer PDF generator. Updates in real time. Token placeholders highlighted in light blue. Includes a Section 1.1 (Investor Next of Kin) sub-section under Parties displaying next-of-kin token placeholders.

**Footer:** ← Back · **Save & Continue →**

---

**If Mode 3 selected (External):**

A simple confirmation screen (no split-screen, no template editor). Displays:
- A summary of what the loan workflow will look like without in-app agreement generation
- One toggle: **Allow optional upload of signed agreements per loan** (default: OFF)
  - If ON: a file upload slot appears on each loan's detail page; uploaded files are subject to the document access control setting configured per Staff Group in Settings → Staff Groups & Permissions (see Section 8.3.11)
  - If OFF: the agreement step is skipped entirely in the loan workflow; the loan can be activated directly

**Footer:** ← Back · **Save & Continue →**

---

**Supported merge tokens (Builder modes only):**

*Template-level tokens (configured in this step):*

| Token | Resolves To |
|---|---|
| `{{workspace_tagline}}` | Tagline; hidden if blank |
| `{{governing_law_jurisdiction}}` | Governing jurisdiction |
| `{{clause_N_title}}` | Title of clause at position N |
| `{{clause_N_body}}` | Body text of clause at position N |

*Workspace auto-fill tokens:*

| Token | Resolves To |
|---|---|
| `{{workspace_name}}` | Workspace / organisation name |
| `{{owner_name}}` | Owner full name |
| `{{owner_email}}` | Owner email |
| `{{owner_phone}}` | Owner phone |
| `{{owner_address}}` | Owner address |

*Loan auto-fill tokens:*

| Token | Resolves To |
|---|---|
| `{{loan_code}}` | Unique loan code |
| `{{principal_amount}}` | Principal with currency symbol |
| `{{proceeds}}` | Disbursement proceeds |
| `{{interest_rate}}` | Nominal annual rate |
| `{{effective_rate}}` | Effective rate |
| `{{interest_model}}` | Interest model name — always auto-filled from loan |
| `{{disbursement_date}}` | Disbursement date |
| `{{maturity_date}}` | Maturity date |
| `{{maturity_amount}}` | Principal + total interest |
| `{{total_interest}}` | Total interest |
| `{{monthly_repayment}}` | Monthly repayment amount |
| `{{tenor_months}}` | Tenor in months |
| `{{repayment_periods}}` | Number of periods |
| `{{currency}}` | ISO 4217 currency code |
| `{{agreement_date}}` | Date of document generation |

*Investor auto-fill tokens:*

| Token | Resolves To |
|---|---|
| `{{investor_full_name}}` | Investor surname + first name |
| `{{investor_code}}` | Unique investor code |
| `{{investor_address}}` | Physical address |
| `{{investor_id_number}}` | National ID or passport number |
| `{{investor_email}}` | Email address |

*Per-generation tokens (entered at generation time):*

| Token | Resolves To |
|---|---|
| `{{witness_name}}` | Witness full name |
| `{{witness_email}}` | Witness email address |

---

#### Step 4 — Staff Groups Setup *(Optional — skippable, updated v2.9)*

Allows the Owner to define permission groups before inviting staff. This step can be skipped and completed later from Settings → Staff & Permissions.

The UI presents a **group list view** with an **editor overlay** that slides in when editing or creating a group.

**Group List View (Step 4a):**
- One default group pre-loaded: **Loan Officer** with sensible defaults (see Section 6.3 for default actions)
- Each group is shown as a card with:
  - Colour dot and group name (with "Default" badge for system groups)
  - Entity count summary (e.g. "5 entities enabled")
  - Permission summary chips showing enabled entity names
  - Action buttons: **Edit**, **Duplicate** (copy icon), **Delete** (trash icon, not shown for system groups)
- **+ Add a new group** button (dashed border) below the list

**Group Editor Overlay (Step 4b):**

When Edit or Add is clicked, a drawer slides in from the right with a **back button** ("← Back to groups"), a header showing the group's colour dot, name, and description, an unsaved-changes indicator dot, and **3 tabs**:

**Tab 1 — Identity:**
- Group Name (required text input)
- Description (optional textarea)
- Group Colour picker — 8 colour swatches (blue, emerald, violet, amber, rose, cyan, slate, orange)

**Tab 2 — Feature Access:**
- 7 entity sections (Investors, Loans, Repayments, Payments, Tasks, Reports, Audit Logs), each with:
  - An entity header row: icon, entity name, status text ("X actions enabled" or "Disabled"), action count fraction (e.g. "4/6"), master toggle switch, expand/collapse chevron
  - When expanded: a 3-column action grid with checkbox items
  - Dependency auto-enabling: enabling an action auto-enables its dependency (marked "(auto)"); disabling a dependency removes its dependents
  - Disabled entities grey out the action grid with `pointer-events: none`
- Tab badge shows total enabled action count

**Tab 3 — Field Visibility:**
- Intro text: "Control what fields staff in this group can see for each entity. Only entities enabled in Feature Access are shown here."
- For each enabled entity:
  - Entity icon and name
  - Segmented tier selector button bar (None / Reference / Basic / Standard / Full — varies by entity)
  - Field preview card: header "Staff in this group will see", body shows field chips — visible fields in green with check marks, hidden fields greyed-out with strikethrough
- If no entities are enabled, a centered empty state message
- Tab badge shows count of entities with a non-None tier configured

**Editor Footer:** **Discard** (left) · **Save Group** (right, emerald button)

**Step Footer:** **← Back** · **Skip for now** · **Save & Continue →**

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

### 8.3 Loan Agreement Settings & Workflow *(updated v2.7)*

#### Overview

RepayIntel recognises that loan agreements are sensitive legal documents. Different owners have fundamentally different needs — some want end-to-end digital management; others want to keep agreements entirely in their own hands. Section 8.3 defines the Agreement Mode system, which lets each workspace choose how agreements are produced, handled, and stored.

**The loan agreement step is always optional from a system standpoint** — no agreement upload is required to activate a loan unless the workspace is in a Builder mode and document handling includes upload. Owners in External mode can activate loans directly.

---

#### 8.3.1 Agreement Mode — Three Operational Modes *(new v2.7)*

Agreement behaviour is controlled by a single workspace-level setting: **Agreement Mode**. This setting has three options, configured during onboarding Step 3 and editable at any time in Settings → Loan Agreements.

---

**Mode 1 — Builder + Full Workflow**

RepayIntel generates agreement PDFs from the workspace's configured template. Signed copies are uploaded back into the app and stored in S3. The full document trail — generated agreement, signed copy, token snapshot, rendered HTML — is retained in-app.

- Loan workflow: Draft → Generate Agreement → Send → Upload Signed Copy → Verify → Active
- Generated and signed files stored in S3, access controlled by `view_agreements` staff group permission (Section 8.3.11)
- Full reproducibility: `rendered_html` + `token_snapshot` retained at generation time
- Suitable for: owners who want complete digitisation and an auditable document trail

---

**Mode 2 — Builder + Track Only**

RepayIntel generates agreement PDFs from the workspace's configured template. The Owner downloads and handles distribution and signing entirely offline. The app records status only — no files are stored in-app.

- Loan workflow: Draft → Generate Agreement (download) → [offline signing] → Mark as Signed → Active
- No files stored server-side; generated PDF is delivered to the Owner as a download only
- `rendered_html` and `token_snapshot` are still saved for audit and reproducibility
- Suitable for: owners who want professional document generation but handle signing offline for privacy or operational reasons

---

**Mode 3 — External + Track Only**

The Owner produces agreements entirely outside RepayIntel using their own template, a lawyer-drafted document, or any other external process. RepayIntel plays no role in document production.

- Loan workflow: Draft → [agreement handled externally] → Active *(agreement step skipped)*
- The loan can be activated directly without any in-app agreement action
- **Optional per-loan upload:** If the Owner enables the *Allow optional upload* toggle in Settings, a file upload slot appears on each loan's detail page. The Owner can upload signed agreements voluntarily — it is never required. Uploaded files are subject to the `view_agreements` staff group permission (Section 8.3.11).
- No generated files, no template configuration required
- Suitable for: owners with existing legal templates, those using lawyers, or anyone with a strong preference to keep sensitive documents out of third-party systems

---

**Mode comparison summary:**

| | Mode 1 | Mode 2 | Mode 3 |
|---|---|---|---|
| Agreement production | In-app (Builder) | In-app (Builder) | External |
| Template configuration required | Yes | Yes | No |
| Files stored in-app | Yes (generated + signed) | No | Optional |
| Loan activation gate | Signed copy verified | Manually marked signed | Direct activation |
| Audit trail | Full document trail | Status + token snapshot | Status only |

---

**Changing modes mid-operation:**

Owners can change Agreement Mode at any time in Settings → Loan Agreements. A warning is displayed:
- *Switching from Mode 1 → Mode 2 or 3:* "Existing stored documents will be retained but future loans will follow the updated workflow."
- *Switching from Mode 3 → Mode 1 or 2:* "Future loans will require agreement generation or upload. Existing active loans are unaffected."

---

#### 8.3.2 Mode 1: Builder + Full Workflow *(updated v2.7)*

The full end-to-end digital agreement lifecycle:

1. Owner or staff clicks **Generate Agreement** on a Draft loan
2. A lightweight generation wizard appears (witness name + email only — all other values auto-filled)
3. System assembles the full token map, renders the HTML, passes it to Puppeteer → PDF generated
4. PDF stored in S3; `loan_agreements` record created at status `Generated`
5. `rendered_html` and `token_snapshot` saved for reproducibility and auditing
6. Depending on **Auto-Send Agreement** setting (see 8.3.12):
   - **ON:** System emails agreement to investor (TO) and witness (CC); status → `Sent`; Signature Collection Task auto-created
   - **OFF:** Send Reminder Task created for Owner; Owner sends manually; marks task complete; status → `Sent`; Signature Collection Task auto-created
7. All parties sign the printed document
8. Owner or authorised staff uploads scanned signed copy against the Signature Collection Task
9. Owner verifies the uploaded document:
   - **Approve:** Signature Task → `Completed`; `loan_agreements.status` → `Signed`; loan → `Active`; repayment schedule generated; disbursement notification sent
   - **Reject:** Owner provides reason; task returns to `Assigned` for re-upload

---

#### 8.3.3 Mode 2: Builder + Track Only *(new v2.7)*

Agreement generation with offline signing:

1. Owner or staff clicks **Generate Agreement** on a Draft loan
2. Witness name + email entered in the generation wizard
3. System generates PDF → delivered as a direct download to the Owner
4. `rendered_html` and `token_snapshot` saved (no PDF stored in S3)
5. Owner distributes and collects signatures entirely offline
6. Owner returns to the loan record and clicks **Mark as Signed** → loan → `Active`; repayment schedule generated
7. No file upload step; no Signature Collection Task

---

#### 8.3.4 Mode 3: External + Track Only *(new v2.7)*

Loan management without in-app agreement involvement:

1. Loan is created in `Draft` status
2. The agreement step is absent from the loan workflow UI entirely
3. Owner activates the loan directly by clicking **Activate Loan** → loan → `Active`; repayment schedule generated
4. If optional upload is enabled in Settings: a **Upload Agreement** button is visible on the loan detail page at any time. Uploading a file does not affect loan status — it is purely for record-keeping.
5. All uploaded files are subject to the `view_agreements` staff group permission (Section 8.3.11) and are accessible only to authorised roles

---

#### 8.3.5 Template Builder — Editor & Clauses *(updated v2.7)*

The Template Editor is used during onboarding Step 3 (Builder modes) and is accessible from Settings → Loan Agreements → Edit Template. It is a full-page split-screen interface.

**Left panel — three tabs:**

*Header tab:*
- **Template Name** — display name (e.g. "Standard Loan Agreement")
- **Workspace Tagline** — optional; shown in the agreement header. If blank, the tagline line is hidden with no gap.
- **Governing Law & Jurisdiction** — the jurisdiction for the governing law clause (e.g. "Zimbabwe", "South Africa", "England and Wales")
- Read-only auto-fill token reference grid

*Clauses tab:*

An accordion list with full editorial control. **All clauses are optional** — there are no hard-required clauses. The system provides 11 default clauses as a starting point; the Owner can modify, delete, reorder, or add their own.

- Each clause: title field, body textarea, drag handle (⠿) for reorder, delete button (×)
- **+ Add Clause** button appends a new blank clause
- Clause included in generated documents if and only if both title and body are non-empty
- If title is filled but body is empty (or vice versa): a validation warning shown on Save — Owner must either complete or clear the clause
- Clause order in the stored array determines rendering order in the document; the Owner controls order freely

**Default clauses (pre-loaded, all editable and deletable):**
1. Purpose of Loan
2. Repayment Obligation *(references `{{loan_code}}`)*
3. Late Payment Penalty
4. Default
5. Early Repayment
6. Confidentiality
7. Representations & Warranties
8. Amendments
9. Investor Next of Kin *(references `{{investor_next_of_kin_name}}`, `{{investor_next_of_kin_relationship}}`, `{{investor_next_of_kin_contact}}`)*
10. Governing Law & Jurisdiction *(references `{{governing_law_jurisdiction}}`)*
11. Entire Agreement

*Page tab:*
- Paper size: A4 (default) or Letter
- Margins: top, bottom, left, right (in mm)
- Font scale: 0.85× to 1.15×

> **Note:** Document Access Control has moved to Staff Groups & Permissions (see Section 6.4 and Section 8.3.11).

**Right panel:** Scaled live preview of the agreement document — same HTML/CSS as Puppeteer output. Updates in real time. Token placeholders rendered as highlighted spans.

**Save behaviour:**
- Autosave draft every 30 seconds
- **Save & Activate** validates and sets template status to `Active`
- Unsaved changes indicated by a visual badge in the editor header

---

#### 8.3.6 Agreement Generation Wizard *(updated v2.7)*

A lightweight modal triggered when the Owner or authorised staff clicks **Generate Agreement** on a Draft loan (Builder modes only).

The wizard collects only the values that cannot be resolved automatically:
- **Witness Name** — full name of the signing witness
- **Witness Email** — used for CC on the email send (Mode 1 only)

All other values — loan terms, investor details, workspace details, template content — are resolved automatically from their respective records.

A preview button is available in the wizard to open a full-screen read-only preview of the document before generating.

---

#### 8.3.7 Signature Task & Distribution *(renumbered)*

*(Mode 1 only)*

Refer to Section 8.3.2 for the full flow. Summary of task behaviour:

- **Auto-Send ON:** Email dispatched immediately → `Sent` status → Signature Collection Task auto-created
- **Auto-Send OFF:** Send Reminder Task created → Owner sends manually → marks complete → `Sent` status → Signature Collection Task auto-created
- Manual send from within the app is always available regardless of Auto-Send setting

**Agreement email:**
- Subject: `Loan Agreement — {{loan_code}} — Action Required`
- Body: Agreement attached; request to sign and return; Owner contact details
- Attachment: Generated PDF
- CC: Witness email

---

#### 8.3.8 Signed Agreement Upload & Loan Activation *(renumbered)*

*(Mode 1 only)*

Once all parties have signed physically:

1. Authorised staff or Owner uploads the scanned signed agreement against the Signature Collection Task
2. Owner reviews and either:
   - **Verifies** → Task `Completed` → `loan_agreements.status = Signed` → Loan → `Active` → repayment schedule generated → disbursement notification sent
   - **Rejects** → Owner provides rejection reason → task returns to `Assigned` for re-upload

**Mode 2 equivalent:** Owner clicks **Mark as Signed** on the loan detail page → Loan → `Active` immediately (no upload, no task).

**Mode 3 equivalent:** Owner clicks **Activate Loan** → Loan → `Active` immediately.

---

#### 8.3.9 Loan Agreement Lifecycle Diagrams *(updated v2.7)*

**Mode 1 — Builder + Full Workflow:**
```
Draft
  │
  ├─ [Generate Agreement → witness details]
  │         │
  │    ┌────┴──────────────────────────────────┐
  │    │ Auto-Send ON                          │ Auto-Send OFF
  │    │                                       │
  │  [Email → investor + witness CC]        [Send Reminder Task]
  │  [Status → Sent]                        [Owner sends manually]
  │  [Signature Task auto-created]          [Mark Send Task complete]
  │    │                                    [Status → Sent]
  │    │                                    [Signature Task auto-created]
  │    └───────────────────┬────────────────────┘
  │                        │
  │           [Signed doc uploaded by staff/Owner]
  │                        │
  │           [Owner verifies → Approve / Reject]
  │                        │
  └──────────────────────► Active
                             │
                     [Repayment schedule generated]
                     [Disbursement notification sent]
```

**Mode 2 — Builder + Track Only:**
```
Draft
  │
  ├─ [Generate Agreement → download PDF]
  │  [token_snapshot + rendered_html saved; no S3 file]
  │
  ├─ [Owner distributes and collects signatures offline]
  │
  ├─ [Owner clicks Mark as Signed]
  │
  └─► Active
        │
    [Repayment schedule generated]
```

**Mode 3 — External + Track Only:**
```
Draft
  │
  ├─ [Agreement handled entirely outside RepayIntel]
  │  [Optional: upload signed copy at any time — no effect on status]
  │
  ├─ [Owner clicks Activate Loan]
  │
  └─► Active
        │
    [Repayment schedule generated]
```

---

#### 8.3.10 Template Storage & PDF Generation Architecture *(updated v2.7)*

*(Applies to Builder modes only)*

**Template storage:**

Template configuration is stored in `agreement_templates` as three JSONB columns:
- `header_config` — `{ workspace_tagline, governing_law_jurisdiction }`
- `clause_config` — ordered array of clause objects (see below)
- `page_config` — `{ paper_size, margin_top_mm, margin_bottom_mm, margin_left_mm, margin_right_mm, font_scale }`

**Clause array format:**

Only included clauses are stored — deleted or blank clauses are absent from the array entirely.

```json
{
  "clauses": [
    { "id": "clause_1", "order": 1, "title": "Purpose of Loan", "body": "..." },
    { "id": "clause_2", "order": 2, "title": "Repayment Obligation", "body": "..." },
    { "id": "custom_1", "order": 3, "title": "My Custom Clause", "body": "..." }
  ]
}
```

The `id` field is stable for auditing. Custom clauses use a generated `custom_N` id. The `order` field reflects rendering sequence. There are no required/optional flags — all stored clauses are included in the document.

**PDF generation pipeline (Mode 1 — files stored; Mode 2 — download only):**

1. Load `agreement_templates` → `header_config`, `clause_config`, `page_config`
2. Load `loans`, `investors`, `tenants` records
3. Accept `witness_name`, `witness_email` from generation wizard
4. Build flat `token_map` merging all sources
5. Render clause array into `{{terms_clauses}}` section of base HTML template
6. Inject all `{{token}}` placeholders using `token_map`
7. Apply tagline rule: if blank → remove tagline element before rendering
8. Send assembled HTML + `page_config` to Puppeteer microservice → receive PDF bytes
9. **Mode 1:** Upload PDF to tenant-scoped S3 path → store key in `loan_agreements.generated_file_path`
10. **Mode 2:** Return PDF bytes directly to frontend as a download response
11. Save `rendered_html` and `token_snapshot` to `loan_agreements` record (both modes)
12. Set `loan_agreements.status = GENERATED`

**Puppeteer microservice:** A lightweight Node.js Docker container. Single endpoint: `POST /render` accepting `{ html: string, pageConfig: object }` → returns PDF bytes. No business logic.

**Frontend live preview:** Template Editor right panel renders an iframe using `srcdoc` with the same HTML/CSS source. Pixel-accurate to the generated output.

**Reproducibility:** `rendered_html` + `token_snapshot` saved at generation time allow exact reproduction of any agreement regardless of future template or record changes.

---

#### 8.3.11 Document Access Control *(updated v2.8)*

Applies to any agreement file stored in-app — generated agreements (Mode 1), signed agreements (Mode 1), and voluntarily uploaded files (Mode 3 with optional upload enabled).

Document access is controlled **per Staff Group** via the `view_agreements` feature permission, configured in Settings → Staff Groups & Permissions (see Section 6.4). This follows the same pattern as other feature permissions rather than being a separate workspace-level setting.

| Staff Group Permission | Who Can View Stored Agreement Files |
|---|---|
| `view_agreements` **granted** | Staff in this group can view agreement files for loans they have access to |
| `view_agreements` **not granted** *(default)* | No access to agreement files |
| **Owner** | Always has full access to all agreement files |

Investors never have access to the raw agreement files through this permission — they receive their copy by email at send time (Mode 1) or via direct delivery from the Owner.

Files are served via presigned S3 URLs that expire after 15 minutes. Direct S3 paths are never exposed to the frontend.

---

#### 8.3.12 Workspace Setting — Auto-Send Agreement *(renumbered)*

*(Mode 1 only — has no effect in Mode 2 or Mode 3)*

Configured in Settings → Loan Agreements.

| Setting | Behaviour |
|---|---|
| **Auto-Send: ON** *(default)* | System emails the generated PDF to investor (TO) and witness (CC) immediately upon generation |
| **Auto-Send: OFF** | Agreement saved; Send Reminder Task created for Owner; no email dispatched until Owner acts |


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
| agreement_mode | ENUM | `BUILDER_FULL`, `BUILDER_TRACK`, `EXTERNAL_TRACK` — see Section 8.3.1 (default: `BUILDER_FULL`) |
| allow_external_upload | BOOLEAN | Mode 3 only: allow optional signed copy upload per loan (default: false) |
| auto_send_agreement | BOOLEAN | Mode 1 only: auto-email agreement to investor on generation (default: true) |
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

### 9.3 staff_groups *(updated v2.9)*

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| name | VARCHAR(100) | e.g. "Loan Officer", "Finance Team" |
| description | TEXT | Optional group description |
| colour | VARCHAR(20) | Group colour key: `blue`, `emerald`, `violet`, `amber`, `rose`, `cyan`, `slate`, `orange` |
| is_system | BOOLEAN | `true` for default groups created during onboarding, prevents deletion |
| feature_access | JSONB | Entity-based access map. Keys are entity names, values are `{ enabled: boolean, actions: string[] }`. See Section 6.3 for entity definitions. Example: `{ "investors": { "enabled": true, "actions": ["View List", "View Profile"] }, "loans": { "enabled": true, "actions": ["View List", "View Detail", "Create", "Edit"] } }` |
| field_visibility | JSONB | Tier preset per entity. Keys are entity names, values are tier key strings. See Section 6.5 for tier definitions. Example: `{ "investors": "basic", "loans": "standard", "repayments": "standard", "payments": "basic", "tasks": "basic", "reports": "none", "auditlogs": "none" }` |
| field_overrides | JSONB | *(Max plan only)* Per-entity per-field boolean overrides on top of the selected tier. `null` for non-Max tenants. |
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

### 9.17 agreement_templates *(updated v2.7)*

Stores the structured configuration for each agreement template. Only relevant when `tenants.agreement_mode` is `BUILDER_FULL` or `BUILDER_TRACK`. Templates are built within RepayIntel using the Template Editor and rendered to PDF at generation time.

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| name | VARCHAR(100) | Template display name (e.g. "Standard Loan Agreement") |
| description | VARCHAR(255) | Optional internal note |
| is_default | BOOLEAN | One default per tenant; pre-selected at generation |
| header_config | JSONB | `{ workspace_tagline, governing_law_jurisdiction }` |
| clause_config | JSONB | Ordered clause array — see Section 8.3.10 for structure. All clauses optional; no required/optional distinction. 11 defaults pre-loaded. |
| page_config | JSONB | `{ paper_size, margin_top_mm, margin_bottom_mm, margin_left_mm, margin_right_mm, font_scale }` |
| status | ENUM | `DRAFT`, `ACTIVE`, `ARCHIVED` |
| created_by | UUID (FK) | Owner who created the template |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 9.18 loan_agreements *(updated v2.7)*

One record per loan. Created when an agreement action is first taken (generation for Builder modes; manual upload for External mode). For Mode 2, `generated_file_path` is null (PDF delivered as download only). For Mode 3, `template_id`, `generated_file_path`, `rendered_html`, and `token_snapshot` are null unless the Owner uploads a file.

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| loan_id | UUID (FK) | References loans.id |
| agreement_mode | ENUM | `BUILDER_FULL`, `BUILDER_TRACK`, `EXTERNAL_TRACK` — snapshot of mode at time of record creation |
| template_id | UUID (FK) | Template used (Builder modes only; null for External) |
| witness_name | VARCHAR(200) | Witness full name (Builder modes only) |
| witness_email | VARCHAR(255) | Witness email (Builder modes only) |
| rendered_html | TEXT | Final assembled HTML after token injection — saved for reproducibility (Builder modes) |
| token_snapshot | JSONB | All token values at generation time (Builder modes) |
| generated_file_path | VARCHAR(500) | S3 path of generated PDF (Mode 1 only; null for Mode 2 and 3) |
| signed_file_path | VARCHAR(500) | S3 path of uploaded signed agreement (Mode 1 + Mode 3 optional upload) |
| status | ENUM | `GENERATED`, `SEND_PENDING`, `SENT`, `SIGNED`, `VERIFIED`, `REJECTED`, `EXTERNAL` |
| sent_at | TIMESTAMP | When email was dispatched (Mode 1) |
| signed_uploaded_at | TIMESTAMP | When signed copy was uploaded |
| signed_uploaded_by | UUID (FK) | User who uploaded the signed copy |
| verified_by | UUID (FK) | Owner who verified the signed agreement |
| verified_at | TIMESTAMP | |
| rejection_reason | TEXT | Populated if Owner rejects the upload |
| generated_by | UUID (FK) | User who triggered generation or upload |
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
| PDF Generation | Puppeteer (Node.js, headless Chromium) — separate Docker container | Server-side HTML-to-PDF conversion; pixel-perfect match to browser preview; independently deployable and scalable |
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
- Loan agreement template builder (structured JSONB configuration, clause editor, live preview) and PDF generation via Puppeteer microservice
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

1. **Add your investors and loans** — onboard investors, configure your agreement template, and create loan records with automatic calculations.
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
| Can I use my own loan agreement wording? | Yes. RepayIntel's template editor lets you write and configure all clause content directly within the app, with a live document preview as you type. Your workspace branding and contact details are applied automatically to every agreement generated. |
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
| Agreement Template | A named document configuration stored within RepayIntel containing clause content, header variables, and page settings. At generation time, RepayIntel assembles the full agreement HTML from this configuration, injects loan and investor token values, and converts it to PDF via the Puppeteer service. |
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
