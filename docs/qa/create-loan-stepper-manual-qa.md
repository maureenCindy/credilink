# Create Loan Stepper — Manual QA Plan

Run this checklist:
- before any release that touches the create or edit loan flow,
- after permission-system changes,
- after schema changes (loan fields, product engine, validation),
- after wizard layout or step structure changes,
- when migrating from legacy interest models to the product engine.

Backend tests cover the activation contract (`LoanServiceActivationTest`) and key permission
gates. This plan covers form interaction, validation feedback, mobile/desktop layout, and
the dual creation paths (product template vs manual configuration).

---

## Prerequisites — test users

| ID | Role | Permissions |
|----|------|-------------|
| **A** | Owner | full access |
| **B** | STAFF | `loans:View List` only — should be locked out of create |
| **C** | STAFF | `loans:View List` + `loans:Create` (no Edit) |
| **D** | STAFF | `loans:View List` + `loans:Edit` (no Create) — for edit-mode testing |
| **E** | Owner | with **multiple portfolios** in different currencies (test reactive currency) |

## Prerequisites — test data

- ≥ 2 active loan products in the test portfolio (one with a min/max rate, one without bounds)
- ≥ 5 lenders (some with `lenderCode`, some without)
- ≥ 1 portfolio member with role "STAFF" (for officer dropdown)
- A draft loan (DRAFT status) for edit-mode testing

---

## 1. Permission gating

- [ ] As **User A** — `/loans/new` loads the stepper
- [ ] As **User B** (no Create) — `/loans/new` shows "You don't have permission to create loans" + Back link
- [ ] As **User D** — `/loans/new` shows the deny screen (D has Edit but not Create)
- [ ] As **User D** — `/loans/new?edit={draftId}` loads the stepper in edit mode
- [ ] As **User C** (no Edit) — `/loans/new?edit={draftId}` shows the deny screen
- [ ] **Backend gate is enforced**: even if you bypass the UI by calling `POST /api/v1/loans` directly, the server returns 403

## 2. Step bar

### Desktop
- [ ] All 4 step labels visible (3 in edit mode)
- [ ] Done steps show emerald check icon
- [ ] Current step has primary glow
- [ ] Connector lines fill emerald between done steps

### Mobile (≤ sm breakpoint)
- [ ] Only the **current** step's label visible — others show numbered circle only
- [ ] Connector lines hidden — circles render edge-to-edge
- [ ] All 4 step circles fit on a phone screen (no horizontal scroll)
- [ ] Screen reader announces "Step X of N: Label" (sr-only text present)

### a11y
- [ ] `<ol>` with `aria-label="Create loan progress"`
- [ ] `aria-current="step"` on the active step
- [ ] Live region announces step subtitle on transition (test with VoiceOver/NVDA)

## 3. Step 1 — Lender (create mode only)

- [ ] Lender dropdown lists up to 1000 lenders (was 100, now expanded)
- [ ] Loading state shows "Loading lenders..." while fetching
- [ ] Selecting "" and clicking Next shows "Lender is required" error under the field
- [ ] Selecting a valid lender clears the error immediately (mode: 'onTouched')
- [ ] Hidden currency input persists portfolio default

## 4. Step 2 — Loan Terms

### Product template path
- [ ] Select a product from the dropdown — all dependent fields auto-fill (interest method, compounding, rate, frequency, principal type, tenor)
- [ ] **Existing field-level errors clear immediately** when product fills the field (regression check — previously errors persisted until user re-touched each input)
- [ ] Min/max bounds shown beneath rate, principal, tenor inputs
- [ ] Out-of-bounds value shows red helper ("Below minimum of X" / "Exceeds maximum of X")
- [ ] Next button disabled while bounds errors exist
- [ ] "Manual configuration" option clears the product selection

### Manual configuration path (no product selected)
- [ ] Each required field shows its own "X is required" error when missing — **never the cross-field "Select a loan product or fill in all loan term fields"** message (regression check)
- [ ] Errors only appear for fields the user has actually touched (regression check — used to blast errors across all required fields when one was touched)
- [ ] Error clears as user types valid input
- [ ] Compounding frequency only shown when interest method = COMPOUND

### Number inputs (regression checks for clearing → 0 bug)
- [ ] Type `1000` in Principal Amount → clear it → input is **empty**, NOT `0`
- [ ] Same check for Interest Rate and Loan Term
- [ ] Submitting with cleared required field shows "Required" error (not "Must be positive" against 0)
- [ ] `inputMode="decimal"` brings up the decimal keypad on mobile for Principal/Rate
- [ ] `inputMode="numeric"` brings up the numeric keypad on mobile for Loan Term

## 5. Step 3 — Assignment & Notes

- [ ] Officer dropdown lists **only portfolio members** (regression check — used to list all tenant users including those without portfolio access)
- [ ] Members with status `ACTIVE` or `ACCEPTED` only — `INVITED` / `SUSPENDED` excluded
- [ ] Notes textarea allows newlines (Enter no longer advances steps — regression check)
- [ ] Both fields optional — Next advances without input

## 6. Step 4 — Review & Confirm

- [ ] Every field from earlier steps appears in the review grid
- [ ] "Total Payments" derived from tenor / payment frequency
- [ ] Edit-mode review shows existing officer (if assigned)
- [ ] Click "Create loan" / "Save changes" — submits and navigates to detail page (or closes modal)

## 7. Validation feedback

- [ ] Click Next on step 2 with required fields empty → toast "Interest method is required" (or whichever field), errors visible under those inputs
- [ ] Click Create on step 4 with a missing field → toast surfaces the message **AND** the wizard auto-jumps back to the offending step (regression check — was just a generic toast before)
- [ ] After fix, errors clear on touch; submit works
- [ ] Submit failure (network/backend error) shows red banner with `getErrorMessage` text below footer (replaces the previous `as any` cast)

## 8. Modal mode (from Loan list)

- [ ] Click "New Loan" on `/loans` — modal opens, stepper renders inside
- [ ] **Mobile**: modal is **full-bleed** (no margin), stepper fills the viewport
- [ ] **Desktop**: modal centred, max-width 3xl, with backdrop padding
- [ ] X button on top-right closes modal
- [ ] Click backdrop closes modal
- [ ] `role="dialog"` + `aria-modal="true"` on the wrapper (test with screen reader)
- [ ] After successful create, modal closes and list refreshes
- [ ] Permission-deny screen renders correctly inside the modal too

## 9. Edit mode

- [ ] `/loans/new?edit={draftId}` — header reads "Edit draft loan {code}"
- [ ] Step bar shows 3 steps (Loan Terms → Assignment → Review), no Lender step
- [ ] Existing values pre-fill correctly:
  - Interest method, compounding, rate, frequency, principal type from snapshots
  - Principal, tenor, disbursement date from loan fields
  - Officer ID maps to assigned member
  - Notes preserved
- [ ] Edit and save — backend updates draft; navigates to detail
- [ ] Try to edit a non-DRAFT loan — should show error or redirect (backend rejects)

## 10. Reactive currency

- [ ] **User E** — switch portfolio with different currency before opening stepper
- [ ] Currency hidden field reflects the new portfolio's `defaultCurrency`
- [ ] Open stepper, fill principal, click Review — formatted amount uses the new portfolio currency
- [ ] Edit mode — existing loan's currency takes precedence (not overwritten by reactive default)

## 11. Activation regression checks (backend NPE fix)

These can't be fully tested via the create form alone — combine with activation flow on `/loans/{id}`.

- [ ] Create a loan via "Manual configuration" (no product template, fill all fields manually) → activate → **does not NPE**, schedule generates correctly via the new engine
- [ ] Create a loan via product template → activate → schedule generates via new engine
- [ ] Open a legacy DRAFT loan (created before product engine, has `interestModel` field set) → activate → uses legacy calculator
- [ ] All three paths produce a viewable repayment schedule

**Backend tests pin these contracts** (`LoanServiceActivationTest`), but verifying end-to-end with a real database confirms the integration.

## 12. Accessibility

### Keyboard
- [ ] Tab order: Lender → Hidden currency → Cancel → Next
- [ ] On step 2: Product → Interest Method → Compounding (if visible) → Rate → Rate Frequency → Repayment Frequency → Principal Type → Principal → Tenor → Disbursement Date → Cancel → Next
- [ ] Pressing Enter in an empty input does NOT advance the step (regression check — was broken before)
- [ ] Pressing Enter in the Notes textarea **inserts a newline**, doesn't advance
- [ ] Pressing Enter on the focused Next button advances
- [ ] Each error message is linked via `aria-describedby` from its input
- [ ] Each invalid input has `aria-invalid="true"` (test with browser dev tools)

### Screen reader
- [ ] Step transitions announced via `role="status"` live region
- [ ] Active step announced via `aria-current="step"`
- [ ] Error messages read after invalid input due to `aria-describedby`
- [ ] Modal announces as "Create loan dialog" via `aria-label`

## 13. Mobile-specific

- [ ] On a phone (< 640px width) the stepper is usable end-to-end
- [ ] Step bar fits without horizontal scroll
- [ ] Body padding tight (`p-4` instead of `p-6`)
- [ ] `max-h-[70vh]` on body lets the keyboard appear without obscuring the input
- [ ] Footer Next button reachable above the keyboard
- [ ] Number inputs trigger numeric/decimal keypad

---

## Smoke test (3-min path)

For quick re-verification after small changes:

1. Open `/loans/new` as Owner — stepper renders.
2. Skip lender → click Next → "Lender is required" under that field.
3. Pick a lender → click Next.
4. Click Next without filling Step 2 → each missing field shows its own "Required" error.
5. Pick a product template → all fields auto-fill, errors clear instantly.
6. Click through to Review → click Create → loan created, redirected to detail page.

---

## Notes on coverage

- **Activation contract** is pinned by `LoanServiceActivationTest` (backend) — both legacy and manual product-engine paths covered.
- **Permission gating** is pinned by frontend redirect + backend `@RequiresPermission`.
- **Form validation logic** has no automated coverage — manual QA is the gate. If this becomes a frequent regression, consider a Vitest + RTL component test that drives the wizard through happy + invalid paths.
- **Cross-portfolio currency reactivity** is hard to test without integration setup; manual smoke as User E covers it.
