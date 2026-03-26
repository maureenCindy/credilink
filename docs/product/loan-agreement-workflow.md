# Agreement Document Workflow
## RepayIntel — Feature Design Document

| | |
|---|---|
| **Feature** | Loan Agreement Document Workflow |
| **Version** | 1.0 |
| **Date** | March 2026 |
| **Status** | Draft |
| **Audience** | Product, Frontend, Backend |

---

## Table of Contents

1. [Overview](#overview)
2. [Workflow Modes](#workflow-modes)
3. [Loan Lifecycle by Mode](#loan-lifecycle-by-mode)
4. [Supported Placeholder Tags](#supported-placeholder-tags)
5. [Frontend Design — Onboarding Step](#frontend-design--onboarding-step)
6. [Frontend Design — Settings Page](#frontend-design--settings-page)
7. [Frontend Design — Loan Creation & Activation Flow](#frontend-design--loan-creation--activation-flow)
8. [Backend Design](#backend-design)
9. [Database Schema Changes](#database-schema-changes)
10. [API Endpoints](#api-endpoints)
11. [Notifications](#notifications)
12. [Validation & Business Rules](#validation--business-rules)
13. [Open Items](#open-items)

---

## 1. Overview

RepayIntel supports a configurable, workspace-level document workflow for loan agreements. The workflow mode is set once during organisation onboarding and can be updated at any time via the Settings page. The selected mode applies to all new loans created in the workspace.

The feature has three modes:

| Mode | Description |
|---|---|
| `NONE` | No document management. Loans are activated immediately upon creation. |
| `TEMPLATE` | Organisation uploads a Word/PDF template with supported placeholder tags. The system generates a pre-filled draft for each loan. A signed copy must be uploaded before the loan can be activated. |
| `UPLOAD` | No template. A signed agreement document must be uploaded for each loan before it can be activated. |

**Hard Rule:** In `TEMPLATE` and `UPLOAD` modes, a loan **cannot be activated** until a signed document has been uploaded. The activation button is disabled and gated at both the UI and API level.

---

## 2. Workflow Modes

### Mode: NONE
```
Loan Created → DRAFT → Activated (ACTIVE)
```

### Mode: TEMPLATE
```
Loan Created → DRAFT
→ System fills placeholders in template
→ Draft document generated & stored
→ Investor notified (if contact info available)
→ AWAITING_SIGNED_DOC
→ Loan Officer uploads signed document
→ SIGNED_DOC_UPLOADED
→ Loan Officer activates loan
→ ACTIVE
```

### Mode: UPLOAD
```
Loan Created → DRAFT
→ Investor notified (if contact info available)
→ AWAITING_SIGNED_DOC
→ Loan Officer uploads signed document
→ SIGNED_DOC_UPLOADED
→ Loan Officer activates loan
→ ACTIVE
```

---

## 3. Loan Lifecycle by Mode

### 3.1 Loan Document States

These are document-specific sub-states that exist alongside the main loan status (`DRAFT`, `ACTIVE`, etc.):

| Document State | Applicable Modes | Description |
|---|---|---|
| `NOT_REQUIRED` | `NONE` | No document workflow; loan activates directly |
| `DRAFT_GENERATED` | `TEMPLATE` | System has generated a pre-filled draft from the template |
| `AWAITING_SIGNED_DOC` | `TEMPLATE`, `UPLOAD` | Waiting for signed document to be uploaded |
| `SIGNED_DOC_UPLOADED` | `TEMPLATE`, `UPLOAD` | Signed document received; loan ready for activation |

### 3.2 Loan Status State Machine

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
                                                 │
                              ┌──────────────────┼──────────────────┐
                              │                  │                  │
                           MATURED           DEFAULTED        RESTRUCTURED
```

---

## 4. Supported Placeholder Tags

The system maintains a **fixed, versioned list** of supported placeholder tags. When a template is uploaded, only these exact tags will be replaced. Any unrecognised tags in the template will remain as-is in the generated draft.

### 4.1 Investor Placeholders

| Tag | Source Field | Example Output |
|---|---|---|
| `{{INVESTOR_FULL_NAME}}` | `investors.surname + first_name` | Hopewell Mutanda |
| `{{INVESTOR_CODE}}` | `investors.investor_code` | INV-0001 |
| `{{INVESTOR_ID_NUMBER}}` | `investors.national_id` | 63-123456A78 |
| `{{INVESTOR_EMAIL}}` | `investors.email` | h.mutanda@email.com |
| `{{INVESTOR_PHONE}}` | `investors.phone` | +263771234567 |
| `{{INVESTOR_ADDRESS}}` | `investors.physical_address` | 12 Main Street, Harare |
| `{{INVESTOR_NATIONALITY}}` | `investors.nationality` | Zimbabwean |

### 4.2 Loan Placeholders

| Tag | Source Field | Example Output |
|---|---|---|
| `{{LOAN_CODE}}` | `loans.loan_code` | LNMH090224 |
| `{{LOAN_CURRENCY}}` | `loans.currency` | USD |
| `{{LOAN_PRINCIPAL_AMOUNT}}` | `loans.principal_amount` | $45,000.00 |
| `{{LOAN_PROCEEDS}}` | `loans.proceeds` | $45,000.00 |
| `{{LOAN_INTEREST_RATE}}` | `loans.interest_rate` | 6.00% |
| `{{LOAN_EFFECTIVE_RATE}}` | `loans.effective_rate` | 6.78% |
| `{{LOAN_DISBURSEMENT_DATE}}` | `loans.disbursement_date` | 03 January 2025 |
| `{{LOAN_MATURITY_DATE}}` | `loans.maturity_date` | 03 July 2025 |
| `{{LOAN_TENOR_MONTHS}}` | `loans.tenor_months` | 6 months |
| `{{LOAN_TENOR_DAYS}}` | `loans.tenor_days` | 180 days |
| `{{LOAN_TOTAL_INTEREST}}` | `loans.total_interest` | $2,550.72 |
| `{{LOAN_MATURITY_AMOUNT}}` | `loans.maturity_amount` | $47,550.72 |
| `{{LOAN_MONTHLY_REPAYMENT}}` | `loans.monthly_repayment` | $7,925.12 |
| `{{LOAN_REPAYMENT_PERIODS}}` | `loans.repayment_periods` | 6 |
| `{{LOAN_INTEREST_MODEL}}` | `loans.interest_model` | Non-Compound Monthly Interest |
| `{{LOAN_ASSET_CLASS}}` | `loans.asset_class` | Investment |

### 4.3 Organisation / Date Placeholders

| Tag | Source | Example Output |
|---|---|---|
| `{{ORG_NAME}}` | `workspace.organisation_name` | MH Capital (Pvt) Ltd |
| `{{ORG_ADDRESS}}` | `workspace.address` | 5 Borrowdale Road, Harare |
| `{{ORG_REG_NUMBER}}` | `workspace.registration_number` | 1234/2020 |
| `{{AGREEMENT_DATE}}` | System date at draft generation | 13 March 2026 |
| `{{AGREEMENT_YEAR}}` | System year at draft generation | 2026 |

### 4.4 Placeholder Behaviour Rules

- Tags are **case-sensitive** and must match exactly (including double curly braces)
- If a tag's source field is `null` or empty, the tag is replaced with a blank space — it does **not** throw an error
- Unrecognised tags (not in the supported list above) are left unchanged in the output document
- A downloadable **Placeholder Reference Sheet** (PDF or plain text) is available to the user from both the onboarding step and the settings page

---

## 5. Frontend Design — Onboarding Step

### 5.1 Placement

This step appears as **Step 4 of the onboarding wizard**, after:
1. Organisation Details
2. Admin User Setup
3. Branding / Preferences
4. **→ Loan Agreement Documents** *(this step)*

### 5.2 Step Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Step 4 of 5 — Loan Agreement Documents                     │
│                                                             │
│  How would you like to handle loan agreement documents?     │
│  This setting applies to all loans in your workspace.       │
│  You can change it later in Settings.                       │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ○  We manage agreements outside the system          │   │
│  │    Loans will be activated without document upload  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ○  Use a template with placeholders          [REC.] │   │
│  │    Upload your agreement template. The system will  │   │
│  │    auto-fill loan details for each new loan.        │   │
│  │                                                     │   │
│  │    [Only shown when this option is selected:]       │   │
│  │    ┌───────────────────────────────────────────┐   │   │
│  │    │  📄 Upload Template                        │   │   │
│  │    │  Drag & drop or click to upload            │   │   │
│  │    │  Supported: .docx, .pdf — Max 10MB         │   │   │
│  │    └───────────────────────────────────────────┘   │   │
│  │    📥 Download supported placeholder tags           │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ○  Upload signed documents per loan                 │   │
│  │    We'll prompt for a signed upload before each     │   │
│  │    loan can be activated.                           │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│              [Back]                    [Next →]            │
└─────────────────────────────────────────────────────────────┘
```

### 5.3 UX Rules

- Default selection: **no option pre-selected** — user must actively choose
- "Next" button is **disabled** until a selection is made
- If `TEMPLATE` is selected, "Next" is disabled until a template file is uploaded
- If the user selects `TEMPLATE` but skips the upload (navigates back), the selection resets to unselected
- The placeholder tags download link opens a PDF/text reference in a new tab — does not interrupt the wizard flow
- On mobile, radio cards stack vertically; file upload uses native file picker

### 5.4 Validation

| Condition | Behaviour |
|---|---|
| No option selected | "Next" disabled; no inline error shown until user attempts to proceed |
| `TEMPLATE` selected, no file | Inline error: *"Please upload your agreement template to continue"* |
| File type not `.docx` or `.pdf` | Inline error: *"Only .docx and .pdf files are supported"* |
| File exceeds 10MB | Inline error: *"File size must be under 10MB"* |

---

## 6. Frontend Design — Settings Page

### 6.1 Placement

Located at: **Settings → Document Management**

Accessible by: **Admin role only**

### 6.2 Page Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Settings / Document Management                             │
│                                                             │
│  Loan Agreement Document Workflow                           │
│  ─────────────────────────────────────────────────────────  │
│  Controls how loan agreement documents are handled          │
│  across your workspace. Changes apply to new loans only.   │
│  Loans already in progress are not affected.               │
│                                                             │
│  Current Mode: [USE A TEMPLATE]           [Edit Mode]      │
│                                                             │
│  ┌── [Shown when Edit Mode is active] ──────────────────┐  │
│  │                                                       │  │
│  │  ○  No document management                           │  │
│  │  ●  Use a template with placeholders                 │  │
│  │  ○  Upload signed documents per loan                 │  │
│  │                                                       │  │
│  │  [Save Changes]   [Cancel]                           │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ─────────────────────────────────────────────────────────  │
│  Agreement Template                                         │
│  [Only shown when mode is TEMPLATE]                        │
│                                                             │
│  Current template:  agreement_v2.docx                      │
│  Uploaded:          10 March 2026 by Admin                 │
│                                                             │
│  [Replace Template]   [Download Current]                   │
│  📥 Download supported placeholder tags                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 6.3 UX Rules

- The current mode is shown as a **read-only badge** by default; user clicks "Edit Mode" to change it
- Switching modes triggers a **confirmation modal** before saving:
  - *"You are changing the document workflow from [current] to [new]. This will apply to all new loans. Loans already in progress will not be affected. Continue?"*
- Switching away from `TEMPLATE` to another mode does **not** delete the uploaded template — it is retained in case the user switches back
- If switching **to** `TEMPLATE` and no template has ever been uploaded, the template upload section appears immediately below the mode selector with a required upload prompt
- "Replace Template" opens a file picker; on successful upload the filename and upload date update inline
- All changes are logged in the audit trail

### 6.4 Validation

| Condition | Behaviour |
|---|---|
| Switching to `TEMPLATE` with no existing template | Save blocked; inline error: *"Please upload a template before switching to this mode"* |
| Replacing template with invalid file type | Inline error: *"Only .docx and .pdf files are supported"* |
| Replacing template with file over 10MB | Inline error: *"File size must be under 10MB"* |

---

## 7. Frontend Design — Loan Creation & Activation Flow

### 7.1 Loan Creation (All Modes)

Loan creation form is the same across all modes. The document workflow has no impact on the data the Loan Officer enters. After creation:

- **NONE**: Loan moves directly to `ACTIVE`; an "Activate Loan" button is shown and enabled
- **TEMPLATE**: System generates draft in the background; loan enters `AWAITING_SIGNED_DOC`; a status banner is shown
- **UPLOAD**: Loan enters `AWAITING_SIGNED_DOC`; a status banner is shown

### 7.2 Loan Detail Page — Document Section

A **"Agreement Document"** section appears on the loan detail page whenever the workspace mode is `TEMPLATE` or `UPLOAD`.

```
┌─────────────────────────────────────────────────────────────┐
│  Agreement Document                                         │
│                                                             │
│  Status: ● Awaiting Signed Document                        │
│                                                             │
│  [TEMPLATE mode only:]                                      │
│  Draft Agreement:  LNMH090224_draft.docx   [Download]      │
│                                                             │
│  Signed Document:  No document uploaded yet                 │
│  ┌───────────────────────────────────────────────────┐     │
│  │  📎 Upload Signed Agreement                        │     │
│  │  Supported: .docx, .pdf — Max 10MB                │     │
│  └───────────────────────────────────────────────────┘     │
│                                                             │
│  [Once signed doc is uploaded:]                             │
│  Signed Document:  LNMH090224_signed.pdf                   │
│  Uploaded:         12 March 2026, 14:32 by J. Moyo         │
│  [Replace]  [Download]                                      │
└─────────────────────────────────────────────────────────────┘
```

### 7.3 Activation Gate

The **"Activate Loan"** button on the loan detail page:

| Mode | Condition | Button State |
|---|---|---|
| `NONE` | Always | Enabled |
| `TEMPLATE` | No signed doc uploaded | Disabled + tooltip: *"Upload the signed agreement to activate this loan"* |
| `TEMPLATE` | Signed doc uploaded | Enabled |
| `UPLOAD` | No signed doc uploaded | Disabled + tooltip: *"Upload the signed agreement to activate this loan"* |
| `UPLOAD` | Signed doc uploaded | Enabled |

---

## 8. Backend Design

### 8.1 Workspace Settings Service

A `WorkspaceSettingsService` manages reading and updating the document workflow configuration.

```kotlin
// WorkspaceSettings entity field additions
data class WorkspaceSettings(
    val documentWorkflowMode: DocumentWorkflowMode, // NONE, TEMPLATE, UPLOAD
    val agreementTemplatePath: String?,              // S3 key or file path
    val agreementTemplateFileName: String?,
    val agreementTemplateUploadedAt: Instant?,
    val agreementTemplateUploadedBy: UUID?
)

enum class DocumentWorkflowMode {
    NONE, TEMPLATE, UPLOAD
}
```

### 8.2 Loan Document Service

A `LoanDocumentService` handles draft generation, document storage, and activation gating.

```kotlin
interface LoanDocumentService {

    // Called immediately after loan is created (if mode = TEMPLATE)
    fun generateDraft(loanId: UUID): LoanDocument

    // Called when a signed document is uploaded
    fun uploadSignedDocument(loanId: UUID, file: MultipartFile, uploadedBy: UUID): LoanDocument

    // Called before loan activation — throws if signed doc missing
    fun assertSignedDocumentUploaded(loanId: UUID)

    // Returns the loan's current document state
    fun getDocumentState(loanId: UUID): LoanDocumentState
}
```

### 8.3 Template Placeholder Filling

The placeholder engine runs after loan creation when mode is `TEMPLATE`. It resolves all supported tags from the loan and investor entities, then performs a find-and-replace on the template file.

```kotlin
class PlaceholderEngine {

    fun fill(templatePath: String, context: PlaceholderContext): ByteArray {
        // For .docx: use Apache POI XWPFDocument
        // For .pdf: use Apache PDFBox
        // Iterate over supported tags, replace each with resolved value
        // Unrecognised tags are left unchanged
        // Return filled document as byte array for storage
    }
}

data class PlaceholderContext(
    val investor: Investor,
    val loan: Loan,
    val organisation: WorkspaceSettings,
    val agreementDate: LocalDate = LocalDate.now()
)
```

**Library recommendations:**
- `.docx` filling: **Apache POI** (`org.apache.poi:poi-ooxml`)
- `.pdf` filling: **Apache PDFBox** (`org.apache.pdfbox:pdfbox`)

### 8.4 Loan Activation Guard

The loan activation endpoint must call `assertSignedDocumentUploaded()` before proceeding when the workspace mode is `TEMPLATE` or `UPLOAD`. This is enforced at the **service layer**, not just the UI.

```kotlin
fun activateLoan(loanId: UUID, activatedBy: UUID) {
    val mode = workspaceSettingsService.getDocumentWorkflowMode()
    if (mode != DocumentWorkflowMode.NONE) {
        loanDocumentService.assertSignedDocumentUploaded(loanId)
        // throws LoanActivationBlockedException if no signed doc
    }
    // proceed with activation
    loan.status = LoanStatus.ACTIVE
    loanRepository.save(loan)
    auditLogService.log(...)
    notificationService.sendDisbursementConfirmation(loan)
}
```

### 8.5 Notification Trigger

When a loan enters `AWAITING_SIGNED_DOC`, the notification service checks whether the linked investor has a valid email or phone number and sends the appropriate notification.

```kotlin
fun notifyInvestorAgreementReady(loan: Loan) {
    val investor = investorRepository.findById(loan.investorId)
    if (investor.email != null || investor.phone != null) {
        notificationService.send(
            userId = investor.linkedUserId,
            type = NotificationType.AGREEMENT_AWAITING_SIGNATURE,
            channel = investor.preferredChannel,
            referenceType = "LOAN",
            referenceId = loan.id
        )
    }
    // If no contact info: silently skip, log warning in audit trail
}
```

---

## 9. Database Schema Changes

### 9.1 Table: `workspace_settings` (additions)

| Column | Type | Nullable | Description |
|---|---|---|---|
| `document_workflow_mode` | ENUM | No | `NONE`, `TEMPLATE`, `UPLOAD` — default: `NONE` |
| `agreement_template_path` | VARCHAR(500) | Yes | Storage path for uploaded template |
| `agreement_template_file_name` | VARCHAR(255) | Yes | Original filename of uploaded template |
| `agreement_template_uploaded_at` | TIMESTAMP | Yes | When template was uploaded |
| `agreement_template_uploaded_by` | UUID (FK) | Yes | User who uploaded the template |

### 9.2 New Table: `loan_documents`

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | UUID (PK) | No | Primary key |
| `loan_id` | UUID (FK) | No | References `loans.id` |
| `document_state` | ENUM | No | `NOT_REQUIRED`, `DRAFT_GENERATED`, `AWAITING_SIGNED_DOC`, `SIGNED_DOC_UPLOADED` |
| `draft_file_path` | VARCHAR(500) | Yes | Path to system-generated draft (TEMPLATE mode only) |
| `draft_generated_at` | TIMESTAMP | Yes | When draft was generated |
| `signed_file_path` | VARCHAR(500) | Yes | Path to uploaded signed document |
| `signed_file_name` | VARCHAR(255) | Yes | Original filename of signed document |
| `signed_uploaded_at` | TIMESTAMP | Yes | When signed document was uploaded |
| `signed_uploaded_by` | UUID (FK) | Yes | User who uploaded the signed document |
| `created_at` | TIMESTAMP | No | Record creation timestamp |
| `updated_at` | TIMESTAMP | No | Last modification timestamp |

### 9.3 Notification Type Addition

Add `AGREEMENT_AWAITING_SIGNATURE` to the `notifications.type` ENUM.

---

## 10. API Endpoints

### 10.1 Workspace Settings

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/settings/document-workflow` | Admin | Get current document workflow settings |
| `PUT` | `/api/v1/settings/document-workflow` | Admin | Update document workflow mode |
| `POST` | `/api/v1/settings/document-workflow/template` | Admin | Upload or replace agreement template |
| `GET` | `/api/v1/settings/document-workflow/template` | Admin | Download current agreement template |
| `GET` | `/api/v1/settings/document-workflow/placeholder-tags` | Admin, LO | Download supported placeholder tag reference |

### 10.2 Loan Document Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/loans/{id}/agreement` | Admin, LO, Finance, Investor(own) | Get loan document state and file info |
| `GET` | `/api/v1/loans/{id}/agreement/draft` | Admin, LO | Download generated draft document |
| `POST` | `/api/v1/loans/{id}/agreement/signed` | Admin, LO | Upload signed agreement document |
| `GET` | `/api/v1/loans/{id}/agreement/signed` | Admin, LO, Finance, Investor(own) | Download signed agreement document |

### 10.3 Request / Response Shapes

**GET `/api/v1/loans/{id}/agreement`**
```json
{
  "data": {
    "loanId": "uuid",
    "documentState": "AWAITING_SIGNED_DOC",
    "draftFileName": "LNMH090224_draft.docx",
    "draftGeneratedAt": "2026-03-13T09:00:00Z",
    "signedFileName": null,
    "signedUploadedAt": null,
    "signedUploadedBy": null
  },
  "message": "OK",
  "status": 200
}
```

**POST `/api/v1/loans/{id}/agreement/signed`**
- Request: `multipart/form-data` with field `file`
- Response: Updated loan document object with `documentState: SIGNED_DOC_UPLOADED`

---

## 11. Notifications

| Event | Trigger | Recipient | Channels | Template Key |
|---|---|---|---|---|
| Agreement ready for signature | Loan enters `AWAITING_SIGNED_DOC` | Investor | Email, SMS, In-App | `AGREEMENT_AWAITING_SIGNATURE` |
| Signed document uploaded | Loan Officer uploads signed doc | Admin, assigned Loan Officer | In-App | `SIGNED_DOC_RECEIVED` |

**Fallback rule:** If investor has no email and no phone number at the time of notification, the notification is silently skipped. A warning entry is written to the audit log: *"Investor notification skipped — no contact details on file."*

---

## 12. Validation & Business Rules

| Rule | Enforcement |
|---|---|
| Workspace mode must be set before any loan can be created | Onboarding wizard blocks progression until mode is selected |
| In `TEMPLATE` mode, a template must be uploaded before mode can be saved | Backend validation on settings update + UI gate |
| Loan cannot be activated in `TEMPLATE` or `UPLOAD` mode without a signed document | Service layer throws `LoanActivationBlockedException`; API returns HTTP 422 |
| Template file must be `.docx` or `.pdf`, max 10MB | Frontend + backend validation |
| Signed document must be `.docx` or `.pdf`, max 10MB | Frontend + backend validation |
| Changing workspace mode does not affect loans already in `AWAITING_SIGNED_DOC` or beyond | Service layer reads mode at loan creation time and stores it on `loan_documents` |
| Unrecognised placeholder tags in a template are left unchanged — no error thrown | Placeholder engine behaviour |
| If a tag's source value is null, the tag is replaced with an empty string | Placeholder engine behaviour |
| All document uploads and mode changes are logged in the audit trail | `AuditLogService` called in all relevant service methods |

---

## 13. Open Items

| # | Item | Owner | Priority |
|---|---|---|---|
| 1 | Confirm final template format decision: `.docx` only, `.pdf` only, or both | Product Owner | High |
| 2 | Agree on notification copy/templates for `AGREEMENT_AWAITING_SIGNATURE` | Product Owner | Medium |
| 3 | Confirm file storage destination: S3 bucket vs local storage vs other | Tech Lead | High |
| 4 | Determine if investors can download the draft agreement from their portal | Product Owner | Medium |
| 5 | Confirm whether a Loan Officer can replace an already-uploaded signed document | Product Owner | Low |

---

*Document prepared as part of V3_PRD.md
