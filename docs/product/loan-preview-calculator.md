# RepayIntel — Loan Preview Calculator
## Technical Specification v1.0 — March 2026

| | |
|---|---|
| **Status** | Draft — pending stakeholder sign-off |
| **Audience** | Development team, Technical lead |
| **Classification** | Confidential |
| **Relates to** | RepayIntel PRD § Phase 2 — Loan Agreement Management |
| **Decided** | Phase 1: frontend JS — Phase 2: backend primary + JS fallback — Admin only |

---

## 1. Purpose & Scope

The Loan Preview Calculator is a pre-creation tool that allows the owner and management (Admin role only) to model proposed loan terms before formally creating a loan agreement in RepayIntel. It produces a complete cost breakdown, repayment schedule, and portfolio impact estimate from any combination of inputs.

This specification covers:

- The calculation logic for all three RepayIntel interest models
- The input/output contract between the UI and the calculation layer
- The two-phase architecture decision: Phase 1 (frontend JS) and Phase 2 (backend Kotlin + JS fallback)
- The API endpoint design for Phase 2
- Validation rules, error handling, and precision requirements

---

## 2. Architecture Decision

### 2.1 Decision

> **DECIDED:** Phase 1 — Calculations run in the browser (JavaScript). Phase 2 — Backend Kotlin service becomes primary; JavaScript remains as a silent fallback when the API is unavailable. The JS is never removed.

### 2.2 Rationale

The core risk with a calculator that previews a loan is number drift: the preview shows $X but the saved loan records $Y due to a difference between the JS and Kotlin implementations of the same formula. This erodes trust and creates reconciliation problems.

The Phase 2 backend approach makes the Kotlin service the authoritative source under normal operation, so preview numbers match saved loan numbers. The JavaScript fallback exists purely for resilience — if the API is unreachable (network outage, server restart), the calculator continues to work rather than going blank. When the fallback is active, the UI must display a clear warning so the owner knows the numbers are indicative, not authoritative.

Both implementations must be kept in sync. The Kotlin service is the reference — any formula correction must be applied to both.

### 2.3 Access Control

> ⚠️ **The calculator is for owner / management use only. Access is restricted to the Admin role. Loan Officers, Finance users, and Investors must not have access to this tool.**

This applies to both the standalone HTML file (Phase 1) and the SPA-integrated version (Phase 2). In Phase 2, the `POST /api/v1/loans/preview` endpoint must return HTTP 403 for all roles other than Admin.

### 2.4 Phase Comparison

| Dimension | Phase 1 (MVP — Frontend JS) | Phase 2 (Backend + JS fallback) |
|---|---|---|
| Primary engine | Browser JavaScript | Kotlin LoanCalculationService |
| Fallback engine | None | Browser JavaScript (silent fallback) |
| Responsiveness | Instant — per-keystroke | Near-instant — 400ms debounce; instant in fallback |
| Matches saved loan? | Not guaranteed | Yes (API mode) — indicative only (fallback mode) |
| Fallback warning shown? | N/A | Yes — amber banner when JS fallback is active |
| New endpoint needed? | No | Yes — `POST /api/v1/loans/preview` |
| Access | Admin role — standalone HTML | Admin role — integrated in SPA |
| JS calc logic | Primary | Retained as fallback — never removed |

---

## 3. Calculator Inputs

All inputs are required. Frontend validation runs immediately on focus-out; the API call (Phase 2) fires only once all inputs pass validation.

| Input | Type | Constraints | Validation rule |
|---|---|---|---|
| Interest model | Enum | Required | Must be one of: `COMPOUNDED_BULLET`, `NON_COMPOUND_MONTHLY`, `NON_COMPOUND_BULLET` |
| Principal amount | Decimal | ≥ $1,000 | Positive number, max 2 decimal places |
| Interest rate | Decimal | > 0% | Entered as either p.a. or p.m. — converted to p.a. nominal before use |
| Rate frequency | Enum | Required | `PA` (per annum) or `PM` (per month) |
| Disbursement date | Date | Required | Cannot be in the past by more than 10 years |
| Maturity date | Date | > disbursement | Must be at least 1 month after disbursement date |
| Repayment periods | Integer | ≥ 1, ≤ 360 | Must not exceed tenor in months × 2 |

### 3.1 Rate Frequency Conversion

The rate frequency toggle allows the user to enter either per-month or per-annum rates. The conversion is applied immediately when the toggle is switched:

```
// Convert PM → PA (used internally in all formulas)
annualNominalRate = monthlyRate × 12

// Convert PA → PM (for display only when toggle is switched)
monthlyRate = annualNominalRate ÷ 12

// Example: investor quotes 0.5% p.m.
// annualNominalRate = 0.5 × 12 = 6.0% p.a.
// All formulas use 6.0% p.a. internally
```

> **Note:** All internal calculations use the annual nominal rate regardless of how the rate was entered. The rate frequency toggle only affects the display and entry format, never the formula inputs.

---

## 4. Calculation Logic

Three interest models are supported, matching the models used in the RepayIntel loan agreement system exactly. The same formulas must be implemented in both the Phase 1 JavaScript and Phase 2 Kotlin service — the Kotlin implementation takes precedence as the reference.

### 4.1 Compounded Bullet

Interest compounds monthly. The full maturity amount (principal plus compounded interest) is due at maturity, divided equally across repayment periods.

```
monthlyRate      = annualNominalRate / 12
effectiveRate    = (1 + monthlyRate) ^ 12 - 1
maturityAmount   = principal × (1 + monthlyRate) ^ tenorMonths
totalInterest    = maturityAmount - principal
monthlyRepayment = maturityAmount / repaymentPeriods
```

**Example** (from migrated data): Principal $45,000, 5.0% p.a., 6-month tenor, 12 periods

- `effectiveRate` = (1 + 0.05/12)^12 − 1 = 5.116%
- `maturityAmount` = 45,000 × (1 + 0.05/12)^6 = $46,132.28
- `totalInterest` = $1,132.28
- `monthlyRepayment` = $46,132.28 / 12 = $3,844.36

### 4.2 Non-Compound Monthly Interest

Simple interest applied monthly. Interest is calculated on the principal for each month of the tenor.

```
monthlyRate      = annualNominalRate / 12
effectiveRate    = annualNominalRate   // no compounding
monthlyInterest  = principal × monthlyRate
totalInterest    = monthlyInterest × tenorMonths
maturityAmount   = principal + totalInterest
monthlyRepayment = maturityAmount / repaymentPeriods
```

**Example**: Principal $60,000, 6.6% p.a., 6-month tenor, 8 periods

- `monthlyInterest` = 60,000 × (0.066/12) = $330.00/month
- `totalInterest` = $330.00 × 6 = $1,980.00
- `maturityAmount` = $61,980.00
- `monthlyRepayment` = $61,980.00 / 8 = $7,747.50

### 4.3 Non-Compound Bullet

Simple interest calculated for the full loan term in one calculation. Entire maturity amount due at maturity, divided across periods.

```
effectiveRate    = annualNominalRate   // no compounding
totalInterest    = principal × annualNominalRate × (tenorMonths / 12)
maturityAmount   = principal + totalInterest
monthlyRepayment = maturityAmount / repaymentPeriods
```

**Example**: Principal $8,890, 5.0% p.a., 3-month tenor, 3 periods

- `totalInterest` = 8,890 × 0.05 × (3/12) = $111.13
- `maturityAmount` = $9,001.13
- `monthlyRepayment` = $9,001.13 / 3 = $3,000.38

### 4.4 Derived Fields

```
tenorDays         = maturityDate - disbursementDate   // in calendar days
tenorMonths       = tenorDays / 30.4375               // average days per month
interestAsPercent = totalInterest / principal × 100   // % of principal
daysRun           = today - disbursementDate
daysToMaturity    = maturityDate - today              // negative = overdue
```

### 4.5 Repayment Schedule Generation

A schedule entry is generated for each repayment period. The due date for each period is calculated by dividing the total tenor proportionally across periods:

```
for period = 1 to repaymentPeriods:
    fractionComplete = period / repaymentPeriods
    dueDate          = disbursementDate + (tenorMonths × fractionComplete) months
    amountDue        = monthlyRepayment
    runningBalance  -= amountDue
    isFinalPeriod    = (period == repaymentPeriods)
```

> **Rounding:** All intermediate values are carried to 10 decimal places. The final rounding to 2 decimal places is applied only at output. This prevents compounding rounding errors across schedule periods.

### 4.6 Precision Rules

| Field | Precision | Notes |
|---|---|---|
| Interest rates (internal) | 10 decimal places | Never round intermediate rates |
| Monetary amounts (output) | 2 decimal places | Round half-up (HALF_UP mode) |
| Tenor in months (internal) | 6 decimal places | e.g. 12.671233 months |
| Effective rate (display) | 4 decimal places | e.g. 5.1162% |
| Exchange rate | Not applicable | Calculator works in a single currency |

---

## 5. Calculator Outputs

The calculator produces two groups of outputs: the loan cost breakdown for the proposed loan, and the portfolio impact showing before/after metrics.

### 5.1 Loan Cost Outputs

| Output field | Format | Description |
|---|---|---|
| Principal | $X,XXX.XX | Echo of input principal |
| Total interest | $X,XXX.XX | Cost of borrowing over the full term |
| Interest as % of principal | X.XX% | Total interest / principal × 100 |
| Maturity amount | $X,XXX.XX | Total repayable (principal + interest) |
| Monthly repayment | $X,XXX.XX | Maturity amount / repayment periods |
| Effective annual rate | X.XXXX% | True annualised cost of the loan |
| Tenor (months) | X.XX months | Derived from date inputs |
| Tenor (days) | XXX days | Calendar days between dates |
| Repayment schedule | Table | One row per period: due date, amount, balance |

### 5.2 Portfolio Impact Outputs

The portfolio impact section compares current portfolio metrics against the hypothetical post-addition state. These calculations use the current live portfolio data (hardcoded in Phase 1, fetched from the API in Phase 2).

| Metric | Before formula | After formula |
|---|---|---|
| Total principal | SUM(active loans.principal) | Before + new principal |
| Total interest cost | SUM(active loans.totalInterest) | Before + new totalInterest |
| Blended effective rate | SUM(p × r) / SUM(p) for active loans | SUM(p × r) / SUM(p) including new loan |
| Loan count | COUNT(active loans) | Before + 1 |
| Health score (estimated) | Current score from dashboard | Recalculated with new non-overdue ratio |

**Blended effective rate formula (expanded):**

```
// Existing loans
weightedSum = SUM(loan.principal × loan.effectiveRate) for each active loan

// Add proposed loan
weightedSum    += newPrincipal × newEffectiveRate
totalPrincipal  = existingPrincipal + newPrincipal

blendedRate = weightedSum / totalPrincipal
```

---

## 6. Phase 2 — Backend API Endpoint

### 6.1 Endpoint Definition

```
POST /api/v1/loans/preview
Access: Admin only | Auth: Bearer JWT required | Does NOT persist any data
```

This endpoint accepts the same inputs as the loan creation endpoint but does not persist a loan. It calls `LoanCalculationService` directly and returns the full calculation result.

### 6.2 Request Body

```json
{
  "interestModel": "COMPOUNDED_BULLET",
  "principal": 50000.00,
  "annualNominalRate": 0.06,
  "disbursementDate": "2026-03-13",
  "maturityDate": "2027-03-13",
  "repaymentPeriods": 12,
  "currency": "USD"
}
```

| Field | Type | Notes |
|---|---|---|
| `interestModel` | Enum | `COMPOUNDED_BULLET` \| `NON_COMPOUND_MONTHLY` \| `NON_COMPOUND_BULLET` |
| `principal` | Decimal | ≥ 1000 |
| `annualNominalRate` | Decimal | Stored as fraction — 6% = 0.06 |
| `disbursementDate` | ISO 8601 date | |
| `maturityDate` | ISO 8601 date | |
| `repaymentPeriods` | Integer | ≥ 1, ≤ 360 |
| `currency` | ISO 4217 | Optional — defaults to USD |

> **Note:** The frontend always sends `annualNominalRate`, never the raw user-entered value. The rate frequency conversion (PM → PA) happens in the browser before the API call fires.

### 6.3 Response Body

```json
{
  "data": {
    "loanCost": {
      "principal": 50000.00,
      "totalInterest": 3083.94,
      "interestAsPctOfPrincipal": 6.17,
      "maturityAmount": 53083.94,
      "monthlyRepayment": 4423.66,
      "effectiveAnnualRate": 0.061678,
      "tenorMonths": 12.00,
      "tenorDays": 365
    },
    "repaymentSchedule": [
      {
        "periodNumber": 1,
        "dueDate": "2026-04-13",
        "amountDue": 4423.66,
        "outstandingBalance": 48660.28,
        "isFinalPeriod": false
      }
      // ... one entry per repaymentPeriod
    ],
    "portfolioImpact": {
      "existingPrincipal": 160211.00,
      "newTotalPrincipal": 210211.00,
      "existingBlendedRate": 0.0648,
      "newBlendedRate": 0.0634,
      "existingTotalInterest": 11113.58,
      "newTotalInterest": 14197.52,
      "loanCountBefore": 6,
      "loanCountAfter": 7
    }
  },
  "message": "Preview calculated successfully",
  "status": "SUCCESS"
}
```

### 6.4 Error Responses

| HTTP Status | Error code | Condition |
|---|---|---|
| 400 | `INVALID_INPUT` | Any required field missing or out of range |
| 400 | `INVALID_DATE_RANGE` | `maturityDate` is not after `disbursementDate` |
| 400 | `INVALID_TENOR` | Tenor is less than 1 month |
| 400 | `INVALID_PERIODS` | `repaymentPeriods` exceeds `tenorMonths` × 2 |
| 401 | `UNAUTHORIZED` | Missing or expired JWT token |
| 403 | `FORBIDDEN` | Role is not Admin |

### 6.5 Debounce & Caching

The frontend applies a 400ms debounce before firing the preview request. Every time an input changes, the debounce timer resets.

```typescript
// Frontend debounce pattern (TypeScript)
const debouncedPreview = debounce(async (inputs: LoanPreviewInputs) => {
  const result = await loanApi.preview(inputs);
  setPreviewResult(result);
}, 400);

// Called on every input change
onInputChange(inputs) {
  setLoading(true);  // show spinner immediately
  debouncedPreview(inputs);
}
```

No server-side caching is required for preview responses — the calculation is fast (<50ms) and the inputs change frequently enough that caching adds complexity without benefit.

---

## 7. Validation Rules

### 7.1 Frontend Validation (Both Phases)

Frontend validation runs immediately and provides inline feedback. It never waits for the API. These checks run before any API call fires:

1. Principal is a positive number greater than zero
2. Annual nominal rate is greater than 0% and less than 200%
3. Disbursement date is a valid calendar date
4. Maturity date is a valid calendar date and strictly after disbursement date
5. Maturity date is at least 1 month (30 days) after disbursement date
6. Repayment periods is an integer between 1 and 360 inclusive
7. Interest model is one of the three valid enum values

When any validation rule fails, the corresponding input field shows an inline error message in red beneath the field. The results panel shows a disabled/blank state and does not calculate.

### 7.2 Backend Validation (Phase 2 Only)

The backend re-validates all inputs independently, never trusting client-side validation. Additional backend-only checks:

- `principal` must be a valid `BigDecimal` with no more than 2 decimal places
- `annualNominalRate` stored as a decimal fraction — values above 2.0 (200%) are rejected
- Dates must be parseable as ISO 8601 and represent real calendar dates
- `repaymentPeriods` must not exceed `tenorMonths` × 2 (prevents nonsensical sub-daily payments)

---

## 8. Kotlin Service Reference (Phase 2)

The following is the reference implementation for the Kotlin calculation service. This is the authoritative version. The Phase 1 JavaScript must match this logic exactly and must be kept in sync with any future changes to this service.

```kotlin
@Service
class LoanPreviewService(private val loanRepository: LoanRepository) {

    fun calculate(request: LoanPreviewRequest): LoanPreviewResult {
        val tenorMonths = ChronoUnit.DAYS.between(
            request.disbursementDate, request.maturityDate
        ).toBigDecimal().divide(BigDecimal("30.4375"), 10, RoundingMode.HALF_UP)

        val calc = when (request.interestModel) {
            InterestModel.COMPOUNDED_BULLET    -> calcCompoundedBullet(request, tenorMonths)
            InterestModel.NON_COMPOUND_MONTHLY -> calcNonCompoundMonthly(request, tenorMonths)
            InterestModel.NON_COMPOUND_BULLET  -> calcNonCompoundBullet(request, tenorMonths)
        }

        val schedule        = buildSchedule(request, calc, tenorMonths)
        val portfolioImpact = calcPortfolioImpact(request.principal, calc.effectiveRate)

        return LoanPreviewResult(loanCost = calc, repaymentSchedule = schedule,
                                 portfolioImpact = portfolioImpact)
    }

    private fun calcCompoundedBullet(req: LoanPreviewRequest, tenor: BigDecimal): LoanCostResult {
        val monthlyRate      = req.annualNominalRate.divide(BigDecimal(12), 10, RoundingMode.HALF_UP)
        val effectiveRate    = (BigDecimal.ONE + monthlyRate).pow(12) - BigDecimal.ONE
        val maturityAmount   = req.principal * (BigDecimal.ONE + monthlyRate).pow(tenor.toInt())
        val totalInterest    = maturityAmount - req.principal
        val monthlyRepayment = maturityAmount.divide(req.repaymentPeriods.toBigDecimal(), 10, RoundingMode.HALF_UP)
        return LoanCostResult(totalInterest, maturityAmount, monthlyRepayment, effectiveRate)
    }

    // ... similar methods for NON_COMPOUND_MONTHLY and NON_COMPOUND_BULLET
}
```

---

## 9. Phase 1 → Phase 2 Migration

### 9.1 Migration Steps

1. Build and deploy `POST /api/v1/loans/preview` in Kotlin, restricted to Admin role only
2. Write integration tests confirming Phase 2 API output matches Phase 1 JS output within $0.01 for all 6 migrated loans across all three interest models
3. Implement fallback detection in the frontend: wrap the API call in a `try/catch`; on any network error or non-200 response, silently switch to the local JS calculation
4. Implement the fallback warning banner: when JS fallback is active, display an amber banner reading *"Offline mode — calculations are indicative. Connect to RepayIntel to get authoritative figures."*
5. Integrate the calculator into the RepayIntel SPA (React) as a modal or dedicated Admin page
6. Remove the standalone HTML file from any shared or public locations — it is not secured and must not be accessible to non-Admin users
7. Verify that the endpoint returns HTTP 403 for Finance, Loan Officer, and Investor roles

### 9.2 Fallback Behaviour Specification

The fallback must be invisible to the user except for the warning banner. The switch between API mode and fallback mode must happen automatically with no user action required.

| Scenario | Behaviour | UI signal |
|---|---|---|
| API responds in time (<5s) | Use API result, update display | None — normal operation |
| API timeout or network error | Run JS calculation as fallback | Amber banner: Offline mode |
| API returns 4xx (bad inputs) | Show validation error from API | Red inline field error |
| API returns 401/403 | Do not fall back — show access error | Red: not authorised |
| API returns 500 | Fall back to JS calculation | Amber banner: Offline mode |
| API recovers (next request succeeds) | Return to API mode silently | Banner disappears |

> ⛔ **401 and 403 responses must NEVER trigger the JS fallback.** If the user is not authenticated or not authorised, they should see the error — not a silent calculation that bypasses access control.

### 9.3 Acceptance Criteria for Phase 2

Phase 2 is considered complete when all of the following pass:

- [ ] All three interest model calculations match Phase 1 JS output within $0.01 tolerance for all 6 migrated loans
- [ ] Creating a loan from the calculator (clicking "Create this loan") pre-fills the loan creation form with the previewed values
- [ ] The preview result and the resulting saved loan record show identical monetary values when in API mode
- [ ] The fallback warning banner appears correctly when the API is unreachable and disappears when it recovers
- [ ] The endpoint returns 403 for Finance, Loan Officer, and Investor roles
- [ ] The standalone HTML calculator file is not accessible to non-Admin users
- [ ] Response time is under 300ms for 95% of requests under normal load

---

## 10. Glossary

| Term | Definition |
|---|---|
| Annual nominal rate | The stated interest rate per annum, not accounting for compounding. Used as the base input for all formulas. |
| Effective annual rate | The true annualised cost after accounting for compounding. For non-compound models, equals the nominal rate. |
| Compounded bullet | Interest compounds monthly; full maturity amount repaid at end, split across periods. |
| Non-compound monthly | Simple interest per month; no compounding effect. |
| Non-compound bullet | Simple interest for full term calculated once; no compounding. |
| Tenor | Duration of the loan in months or days, derived from disbursement and maturity dates. |
| Blended effective rate | Weighted average of effective rates across all active loans, weighted by principal. |
| Debounce (400ms) | A technique that delays the API call until the user has stopped typing for 400ms, preventing excessive requests. |
| HALF_UP rounding | Standard financial rounding: 0.5 rounds up. Used for all monetary outputs. |
| Fallback mode | State where the calculator uses local JavaScript rather than the backend API, triggered by network/server errors. |

---

*RepayIntel Loan Preview Calculator — Technical Specification v1.0 — March 2026 — Confidential*
