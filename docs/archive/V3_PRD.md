# RepayIntel SaaS
## Loan Management Platform — Product Requirements Document

| | |
|---|---|
| **Document Version** | 3.0 |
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
| **3.0** | **Mar 2026** | **Replaced in-app template builder and Puppeteer PDF generation with a document-upload workflow. Agreement Mode now has three modes: NONE (no document management — loans activate immediately), TEMPLATE (org uploads Word/PDF template with `{{PLACEHOLDER}}` tags — system generates pre-filled drafts per loan, signed copy required before activation), UPLOAD (no template — signed document uploaded per loan before activation). Removed agreement_templates table, clause editor, live preview, generation wizard, Puppeteer microservice. Added template file columns to tenants table, new loan_documents table for per-loan document state tracking. Rewrote Section 8.3 entirely, updated Section 7.3 Step 3, updated Sections 9.1, 9.17, 9.18, and 10.1. Tag analysis (recognised/unrecognised placeholder scanning) added to template upload flow.** |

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
   - 8.3 Loan Agreement Document Workflow *(updated v3.0)*
     - 8.3.1 Agreement Mode — Three Operational Modes
     - 8.3.2 Mode: NONE — No Document Management
     - 8.3.3 Mode: TEMPLATE — Upload Template with Placeholders
     - 8.3.4 Mode: UPLOAD — Upload Signed Documents Per Loan
     - 8.3.5 Supported Placeholder Tags
     - 8.3.6 Loan Document States & Lifecycle
     - 8.3.7 Loan Creation & Activation Flow
     - 8.3.8 Document Access Control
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

RepayIntel is an intelligent repayment management platform designed to help individuals and businesses track, manage, and optimize their loan obligations in one unified system. It is built for any individual, business, or organization that raises capital from private investors and needs a structured, auditable, and efficient way to manage loan agreements, repayment schedules, staff task workflows, and liquidity visibility.

The platform replaces ad hoc spreadsheet tracking with a role-based, subscription-gated web application that automates repayment scheduling, assigns and tracks staff tasks, captures proof of payment, and provides owners with real-time insight into portfolio health and cash flow pressure.

RepayIntel is technology-agnostic in its user base — it serves sole traders, SMEs, investment clubs, cooperatives, and corporate treasuries alike — and is designed to scale from a single investor to an unlimited portfolio under the Max subscription tier.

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

RepayIntel solves each of these problems through automation, role-based access, and a dashboard designed to create daily operational habits around repayment management.

---

## 3. Product Vision & SaaS Model

RepayIntel is delivered as a cloud-hosted, subscription-based SaaS product. Each subscribing customer (an **Owner**) operates within an isolated workspace (tenant). The Owner manages their own investors, loans, staff, and configurations independently of all other tenants on the platform.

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

RepayIntel defines two primary roles within a tenant workspace: **Owner** and **Staff**. Staff permissions are further controlled by **Staff Groups**, which are configured by the Owner.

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

#### Step 3 — Loan Agreement Documents *(Required — updated v3.0)*

Defines how the workspace handles loan agreement documents. The Owner selects one of three modes.

Three radio cards are presented. The Owner selects one and clicks **Save & Continue →**.

| Mode | Card Label | Description |
|---|---|---|
| `NONE` | **We manage agreements outside the system** | Loans are activated without document upload. Agreement handling stays entirely in the Owner's hands. |
| `TEMPLATE` | **Use a template with placeholders** *(Recommended)* | Upload a Word/PDF agreement template with `{{PLACEHOLDER}}` tags. The system generates pre-filled drafts per loan. Signed copy required before activation. |
| `UPLOAD` | **Upload signed documents per loan** | No template needed. A signed agreement document must be uploaded for each loan before it can be activated. |

A note beneath the cards explains that this setting can be changed later in Settings.

---

**If TEMPLATE selected:**

A file upload zone appears below the radio cards:
- Drag & drop or click to upload · `.docx`, `.pdf` — Max 10MB
- After upload, the server performs **tag analysis**: scanning the document for `{{TAG_NAME}}` patterns and classifying them as recognised or unrecognised
- A compact file info bar shows the uploaded file name, size, and a tag summary badge (e.g. "15/28 tags", "2 unknown")
- A **document preview panel** appears on the right side of the step, rendering the uploaded template (PDF via iframe, DOCX via HTML conversion)
- A **Download supported placeholder tags** link generates a CSV with all 28 supported tags, their category, and description
- "Save & Continue" is disabled until a template file is uploaded and analysed

**If UPLOAD selected:**

An info note: *"A signed agreement document must be uploaded for each loan before it can be activated."*

**If NONE selected:**

An info note: *"Loans will be activated immediately upon creation. No document management required."*

**Footer:** ← Back · **Save & Continue →**

---

**Supported placeholder tags (TEMPLATE mode):**

See Section 8.3.5 for the full tag reference. Tags use the format `{{TAG_NAME}}` and are case-sensitive. 28 tags are supported across four categories: Investor (7), Loan (16), Organisation (3), and Date (2).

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
3. RepayIntel generates a **unique, time-limited invitation link** (valid for 72 hours) and sends it to the staff member's email address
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

RepayIntel must support the full lifecycle of loan agreements with the following capabilities:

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

### 8.3 Loan Agreement Document Workflow *(updated v3.0)*

#### Overview

RepayIntel supports a configurable, workspace-level document workflow for loan agreements. The workflow mode is set once during organisation onboarding (Step 3) and can be updated at any time via the Settings page. The selected mode applies to all new loans created in the workspace.

---

#### 8.3.1 Agreement Mode — Three Operational Modes *(updated v3.0)*

Agreement behaviour is controlled by a single workspace-level setting: **Agreement Mode**. This setting has three options, configured during onboarding Step 3 and editable at any time in Settings → Loan Agreement.

| Mode | Description |
|---|---|
| `NONE` | No document management. Loans are activated immediately upon creation. |
| `TEMPLATE` | Organisation uploads a Word/PDF template with supported `{{PLACEHOLDER}}` tags. The system generates a pre-filled draft for each loan. A signed copy must be uploaded before the loan can be activated. |
| `UPLOAD` | No template. A signed agreement document must be uploaded for each loan before it can be activated. |

**Hard Rule:** In `TEMPLATE` and `UPLOAD` modes, a loan **cannot be activated** until a signed document has been uploaded. The activation button is disabled and gated at both the UI and API level.

**Mode comparison summary:**

| | NONE | TEMPLATE | UPLOAD |
|---|---|---|---|
| Template required | No | Yes (file upload) | No |
| Draft generated per loan | No | Yes (placeholder fill) | No |
| Signed doc required for activation | No | Yes | Yes |
| Loan activation | Immediate | After signed upload | After signed upload |

**Changing modes mid-operation:**

Owners can change Agreement Mode at any time in Settings → Loan Agreement. A confirmation modal is displayed:
- *"You are changing the document workflow from [current] to [new]. This will apply to all new loans. Loans already in progress will not be affected."*
- Switching away from `TEMPLATE` does **not** delete the uploaded template — it is retained in case the Owner switches back.

---

#### 8.3.2 Mode: NONE — No Document Management *(updated v3.0)*

```
Loan Created → DRAFT → Activated (ACTIVE)
```

- Loans are activated directly without any document workflow
- No agreement generation, no file upload required
- Suitable for: owners who manage agreements entirely outside the system

---

#### 8.3.3 Mode: TEMPLATE — Upload Template with Placeholders *(updated v3.0)*

The organisation uploads a `.docx` or `.pdf` template containing `{{PLACEHOLDER}}` tags. When a loan is created, the system fills the placeholders with actual loan/investor data and generates a pre-filled draft document. A signed copy must be uploaded before the loan can be activated.

```
Loan Created → DRAFT
→ System fills placeholders in template
→ Draft document generated & stored
→ AWAITING_SIGNED_DOC
→ Loan Officer uploads signed document
→ SIGNED_DOC_UPLOADED
→ Loan Officer activates loan
→ ACTIVE
```

**Template upload:**
- Supported formats: `.docx`, `.pdf` — Max 10MB
- On upload, the server performs **tag analysis**: scanning for `{{TAG_NAME}}` patterns and returning recognised vs unrecognised tags
- Template is stored on disk in a tenant-scoped directory
- Template can be replaced at any time from Settings → Loan Agreement
- A **Preview** action allows the Owner to view the current template in a new browser tab
- A **Download supported placeholder tags** action generates a CSV reference of all 28 supported tags

**Placeholder filling:**
- For `.docx`: Apache POI replaces `{{TAG}}` patterns in paragraphs and table cells
- For `.pdf`: Apache PDFBox extracts and replaces text
- If a tag's source field is `null` or empty, the tag is replaced with a blank space — no error thrown
- Unrecognised tags are left unchanged in the output document

---

#### 8.3.4 Mode: UPLOAD — Upload Signed Documents Per Loan *(updated v3.0)*

```
Loan Created → DRAFT
→ AWAITING_SIGNED_DOC
→ Loan Officer uploads signed document
→ SIGNED_DOC_UPLOADED
→ Loan Officer activates loan
→ ACTIVE
```

- No template configuration required
- A signed agreement document must be uploaded for each loan before it can be activated
- Suitable for: owners who produce agreements externally but want the system to enforce document collection

---

#### 8.3.5 Supported Placeholder Tags *(new v3.0)*

The system maintains a **fixed list** of 28 supported placeholder tags. Tags use the format `{{TAG_NAME}}` and are **case-sensitive**.

**Investor tags (7):**

| Tag | Source Field |
|---|---|
| `{{INVESTOR_FULL_NAME}}` | Investor full name |
| `{{INVESTOR_CODE}}` | Unique investor code |
| `{{INVESTOR_ID_NUMBER}}` | National ID or passport number |
| `{{INVESTOR_EMAIL}}` | Email address |
| `{{INVESTOR_PHONE}}` | Phone number |
| `{{INVESTOR_ADDRESS}}` | Physical address |
| `{{INVESTOR_NATIONALITY}}` | Nationality |

**Loan tags (16):**

| Tag | Source Field |
|---|---|
| `{{LOAN_CODE}}` | Unique loan reference code |
| `{{LOAN_CURRENCY}}` | Loan currency (e.g. USD, KES) |
| `{{LOAN_PRINCIPAL_AMOUNT}}` | Principal amount invested |
| `{{LOAN_PROCEEDS}}` | Net proceeds after fees |
| `{{LOAN_INTEREST_RATE}}` | Nominal interest rate |
| `{{LOAN_EFFECTIVE_RATE}}` | Effective annual rate |
| `{{LOAN_DISBURSEMENT_DATE}}` | Date of disbursement |
| `{{LOAN_MATURITY_DATE}}` | Maturity / end date |
| `{{LOAN_TENOR_MONTHS}}` | Tenor in months |
| `{{LOAN_TENOR_DAYS}}` | Tenor in days |
| `{{LOAN_TOTAL_INTEREST}}` | Total interest amount |
| `{{LOAN_MATURITY_AMOUNT}}` | Amount at maturity |
| `{{LOAN_MONTHLY_REPAYMENT}}` | Monthly repayment amount |
| `{{LOAN_REPAYMENT_PERIODS}}` | Number of repayment periods |
| `{{LOAN_INTEREST_MODEL}}` | Interest calculation model |
| `{{LOAN_ASSET_CLASS}}` | Asset class / product type |

**Organisation tags (3):**

| Tag | Source Field |
|---|---|
| `{{ORG_NAME}}` | Organisation name |
| `{{ORG_ADDRESS}}` | Organisation address |
| `{{ORG_REG_NUMBER}}` | Registration number |

**Date tags (2):**

| Tag | Source Field |
|---|---|
| `{{AGREEMENT_DATE}}` | Date the agreement is generated |
| `{{AGREEMENT_YEAR}}` | Year the agreement is generated |

**Placeholder behaviour rules:**
- Tags are case-sensitive and must match exactly (including double curly braces)
- If a tag's source field is `null` or empty, the tag is replaced with a blank space
- Unrecognised tags (not in the supported list) are left unchanged in the output document
- A downloadable **Placeholder Reference CSV** is available from both the onboarding step and the Settings page

---

#### 8.3.6 Loan Document States & Lifecycle *(new v3.0)*

These are document-specific sub-states that exist alongside the main loan status (`DRAFT`, `ACTIVE`, etc.):

| Document State | Applicable Modes | Description |
|---|---|---|
| `NOT_REQUIRED` | `NONE` | No document workflow; loan activates directly |
| `DRAFT_GENERATED` | `TEMPLATE` | System has generated a pre-filled draft from the template |
| `AWAITING_SIGNED_DOC` | `TEMPLATE`, `UPLOAD` | Waiting for signed document to be uploaded |
| `SIGNED_DOC_UPLOADED` | `TEMPLATE`, `UPLOAD` | Signed document received; loan ready for activation |

**Lifecycle state machine:**

```
                          ┌─────────────────────────────────────┐
                          │           LOAN CREATED               │
                          └──────────────┬──────────────────────┘
                                         │
                    ┌────────────────────┼────────────────────┐
                    │                    │                     │
              Mode: NONE          Mode: TEMPLATE         Mode: UPLOAD
                    │                    │                     │
                    ▼                    ▼                     ▼
                 ACTIVE          DRAFT_GENERATED        AWAITING_SIGNED
                              → AWAITING_SIGNED              _DOC
                                     _DOC                     │
                                      │                       │
                                      └──────────┬────────────┘
                                                 │
                                    Signed doc uploaded
                                                 │
                                                 ▼
                                      SIGNED_DOC_UPLOADED
                                                 │
                                    Loan Officer activates
                                                 │
                                                 ▼
                                              ACTIVE
```

---

#### 8.3.7 Loan Creation & Activation Flow *(new v3.0)*

Loan creation form is the same across all modes. After creation:

- **NONE**: Loan moves directly to `ACTIVE`; "Activate Loan" button is enabled
- **TEMPLATE**: System generates draft in the background; loan enters `AWAITING_SIGNED_DOC`; status banner shown
- **UPLOAD**: Loan enters `AWAITING_SIGNED_DOC`; status banner shown

**Activation gate:**

| Mode | Condition | Button State |
|---|---|---|
| `NONE` | Always | Enabled |
| `TEMPLATE` | No signed doc uploaded | Disabled + tooltip: *"Upload the signed agreement to activate this loan"* |
| `TEMPLATE` | Signed doc uploaded | Enabled |
| `UPLOAD` | No signed doc uploaded | Disabled + tooltip: *"Upload the signed agreement to activate this loan"* |
| `UPLOAD` | Signed doc uploaded | Enabled |

The activation gate is enforced at both the UI and service layer. The backend throws `LoanActivationBlockedException` (HTTP 422) if activation is attempted without a signed document in `TEMPLATE` or `UPLOAD` modes.

**Loan detail page — Agreement Document section** (shown when mode is `TEMPLATE` or `UPLOAD`):
- Document state badge
- Draft document download link (TEMPLATE mode only)
- Signed document upload zone or file info (with Replace/Download)

---

#### 8.3.8 Document Access Control *(updated v3.0)*

Document access is controlled **per Staff Group** via the `view_agreements` feature permission, configured in Settings → Staff Groups & Permissions (see Section 6.4).

| Staff Group Permission | Who Can View Stored Agreement Files |
|---|---|
| `view_agreements` **granted** | Staff in this group can view agreement files for loans they have access to |
| `view_agreements` **not granted** *(default)* | No access to agreement files |
| **Owner** | Always has full access to all agreement files |

Files are served via authenticated endpoints. Direct storage paths are never exposed to the frontend.

---

### 8.4 Repayment Schedule & Task Workflow

The repayment and task workflow is the operational core of RepayIntel. It connects the financial schedule (truth) to the staff execution layer (action).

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

Every significant action in RepayIntel must be recorded in an immutable, append-only audit log (available on Max plan; limited on Pro).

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

The following tables define RepayIntel's core data schema. All tenant-scoped tables carry a `tenant_id` column. All tables include `created_at` and `updated_at` audit timestamps.

### 9.1 tenants

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| owner_user_id | UUID (FK) | References users.id |
| name | VARCHAR(200) | Workspace / business name |
| subscription_plan | ENUM | STARTER, PRO, MAX |
| preferred_currency | VARCHAR(3) | ISO 4217 default currency |
| country | VARCHAR(50) | |
| agreement_mode | ENUM | `NONE`, `TEMPLATE`, `UPLOAD` — see Section 8.3.1 (default: `NONE`) |
| allow_external_upload | BOOLEAN | Legacy; retained for compatibility (default: false) |
| agreement_template_file_name | VARCHAR(255) | Original filename of uploaded template (TEMPLATE mode) |
| agreement_template_file_path | VARCHAR(500) | Storage path for uploaded template file |
| agreement_template_uploaded_at | TIMESTAMPTZ | When template was last uploaded |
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

### 9.17 ~~agreement_templates~~ *(removed v3.0)*

This table has been removed. Agreement templates are now uploaded as files (.docx/.pdf) and stored on disk. Template metadata (file name, file path, upload timestamp) is stored directly on the `tenants` table. See Section 9.1.

### 9.18 loan_documents *(updated v3.0)*

One record per loan. Tracks the document state for each loan based on the workspace's agreement mode at the time the loan was created.

| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| tenant_id | UUID (FK) | |
| loan_id | UUID (FK) | References loans.id |
| document_state | ENUM | `NOT_REQUIRED`, `DRAFT_GENERATED`, `AWAITING_SIGNED_DOC`, `SIGNED_DOC_UPLOADED` |
| draft_file_path | VARCHAR(500) | Path to system-generated draft (TEMPLATE mode only) |
| draft_generated_at | TIMESTAMP | When draft was generated |
| signed_file_path | VARCHAR(500) | Path to uploaded signed document |
| signed_file_name | VARCHAR(255) | Original filename of signed document |
| signed_uploaded_at | TIMESTAMP | When signed document was uploaded |
| signed_uploaded_by | UUID (FK) | User who uploaded the signed document |
| created_at | TIMESTAMP | Record creation timestamp |
| updated_at | TIMESTAMP | Last modification timestamp |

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
| Document Processing | Apache POI (DOCX) + Apache PDFBox (PDF) | Server-side placeholder tag extraction and replacement in uploaded Word/PDF templates |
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
- **Owner onboarding wizard** (Welcome → Workspace Setup → Loan Agreement Documents → Staff Groups → Invite Staff → Setup Complete) with wizard progress persistence
- **Getting Started Checklist** widget on Owner Dashboard
- Staff invitation, Staff Groups, and permission assignment (including field-level presets)
- Investor onboarding with full profile, next-of-kin, and KYC document upload
- Loan agreement document workflow: three modes (NONE, TEMPLATE, UPLOAD) with template file upload, placeholder tag analysis, and document preview
- Loan agreement creation with all 3 interest models and auto-calculated fields
- Per-loan document state tracking (draft generation, signed document upload, activation gate)
- Template placeholder filling via Apache POI (DOCX) and Apache PDFBox (PDF)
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

The RepayIntel landing page is a high-conversion SaaS marketing page. Its single goal is to move a visitor from awareness to account creation. All primary CTAs across the page scroll to the `#auth-section` at the bottom.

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

**Left:** RepayIntel logo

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

Show visitors that RepayIntel understands their pain before presenting the solution.

**Section title:** Sound familiar?

**Problems to highlight:**
- Tracking loans across multiple spreadsheets
- Missing repayment deadlines and chasing investors manually
- No visibility into cash flow pressure or portfolio exposure
- Difficulty coordinating staff on repayment follow-ups
- Sensitive investor data shared too broadly with team members
- No audit trail when disputes arise

**Visual suggestion:** Side-by-side contrast — messy spreadsheet on the left, clean RepayIntel dashboard on the right.

---

### 12.4 Solution Section

**Section title:** RepayIntel replaces the spreadsheet chaos with a structured loan management workflow.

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
| Do I need accounting knowledge? | No. RepayIntel is designed for operational loan tracking, not accounting. If you can manage a spreadsheet, you can use RepayIntel. |
| Can I use my own loan agreement wording? | Yes. RepayIntel's template editor lets you write and configure all clause content directly within the app, with a live document preview as you type. Your workspace branding and contact details are applied automatically to every agreement generated. |
| How does the signing process work? | RepayIntel generates a populated agreement and emails it to your investor and witness. Once signed, you or your staff upload the scanned copy and activate the loan. |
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

**Bottom bar:** © 2026 RepayIntel. All rights reserved. | Cookie consent notice.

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
| Signed document not uploaded (TEMPLATE/UPLOAD mode) | Loan stuck in AWAITING_SIGNED_DOC indefinitely | Low | Dashboard indicators highlight loans awaiting documents; activation gate prevents accidental activation without signed doc |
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
| Agreement Mode | A workspace-level setting (`NONE`, `TEMPLATE`, `UPLOAD`) that controls how loan agreement documents are handled. Set during onboarding and editable in Settings. |
| Agreement Template | A Word (.docx) or PDF (.pdf) file uploaded by the Owner containing `{{PLACEHOLDER}}` tags. The system scans for recognised tags and uses the template to generate pre-filled draft documents per loan. |
| Placeholder Tag | A token in an agreement template (e.g. `{{INVESTOR_FULL_NAME}}`) that is replaced with actual loan/investor data during draft generation. 28 tags are supported across Investor, Loan, Organisation, and Date categories. |
| Tag Analysis | The server-side process of scanning an uploaded template for `{{TAG_NAME}}` patterns and classifying them as recognised (supported) or unrecognised. Results are shown to the user after template upload. |
| Document State | A per-loan sub-state tracking agreement document progress: `NOT_REQUIRED`, `DRAFT_GENERATED`, `AWAITING_SIGNED_DOC`, `SIGNED_DOC_UPLOADED`. |
| Activation Gate | The enforcement rule that prevents loan activation in `TEMPLATE` and `UPLOAD` modes until a signed document has been uploaded. Enforced at both UI and API level. |
| Field-Level Permission | A permission control that restricts which individual fields within an entity (e.g. investor profile, loan record) are visible to a Staff Group. |
| Field Preset Tier | A named bundle of fields representing a visibility level for an entity. Owners assign a preset tier per Staff Group (e.g. Contact, Standard). |
| Granular Override | A Max plan feature allowing the Owner to toggle individual fields on or off on top of a selected preset tier. |
| FieldVisibilityService | The backend service responsible for resolving the effective list of visible fields for a given Staff Group and applying it at the DTO serialization layer. |
| Getting Started Checklist | A persistent, collapsible widget on the Owner Dashboard that guides the Owner through the first 5 meaningful actions in their workspace. Items are checked off automatically as actions are completed. |
| Product Tour | A guided, overlay-based walkthrough of the Owner Dashboard, available from the Setup Complete screen and the Getting Started Checklist widget. |
| Onboarding Wizard | The structured multi-step setup flow presented to new Owners after authentication. Consists of 6 steps: Welcome, Workspace Setup, Loan Agreement Documents, Staff Groups, Invite Staff, and Setup Complete. |
| ui_theme | A per-user preference stored in the users table controlling the application's colour scheme. Values: LIGHT, DARK, SYSTEM. |
| Tenant | An isolated workspace belonging to one Owner. All data in RepayIntel is scoped to a tenant. |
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
| MVP | Minimum Viable Product — the first functional release of RepayIntel with core features only. |
