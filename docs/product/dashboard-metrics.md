# METRICS_DESIGN_SPEC.md

## RepayIntel — Owner Portfolio Metrics Specification

---

| Field | Value |
|---|---|
| Document version | 1.0 |
| Date | March 2026 |
| Classification | Internal — Product & Engineering |
| Audience | Product owner, development team, UI/UX |
| Status | Draft |
| Related documents | CrediLink_Stakeholder_PRD.docx, CrediLink_Technical_Architecture.docx |

---

## Table of contents

1. [Purpose](#1-purpose)
2. [Design principles](#2-design-principles)
3. [Metric catalogue](#3-metric-catalogue)
   - 3.1 [Am I on track? — Repayment obligations](#31-am-i-on-track--repayment-obligations)
   - 3.2 [Can I afford it? — Cash flow and cost](#32-can-i-afford-it--cash-flow-and-cost)
   - 3.3 [What could go wrong? — Risk signals](#33-what-could-go-wrong--risk-signals)
   - 3.4 [Strategic — Decision support](#34-strategic--decision-support)
4. [MVP delivery plan](#4-mvp-delivery-plan)
5. [Placeholder behaviour](#5-placeholder-behaviour)
6. [Dashboard layout specification](#6-dashboard-layout-specification)
7. [Data source mapping](#7-data-source-mapping)
8. [Glossary](#8-glossary)

---

## 1. Purpose

This document defines all owner-facing portfolio metrics for RepayIntel. It specifies what each metric measures, how it is calculated, where the data comes from, when it becomes available, and how it should be displayed.

The metrics are designed to answer three questions the portfolio owner asks daily:

- **Am I on track?** — Do I know about every obligation due today and this month?
- **Can I afford it?** — What is the cost of my borrowed capital and what cash do I need and when?
- **What could go wrong?** — Which loans are at risk, and how exposed am I?

A fourth layer supports strategic decision-making: when to renew a loan, how to shape the portfolio mix, and a single composite health score for a quick daily check.

All metrics are to be built and displayed in the MVP (Phase 1). Metrics that require payment history show a standardised placeholder at launch and activate automatically once the prerequisite data exists.

---

## 2. Design principles

### 2.1 All metrics visible from day one

Every metric defined in this specification must appear on the owner dashboard at MVP launch. Metrics that depend on payment history are not hidden — they display a placeholder that makes it clear what action will activate them.

### 2.2 Effective rate, not nominal

Where interest rate is displayed, the **effective annual rate** must be used, not the nominal rate. For non-compound loans the two are identical. For compounded bullet loans they diverge — the effective rate reflects the true annual cost inclusive of compounding and is the only honest basis for comparing loans across models.

```
effective_rate = (1 + nominal_rate / 12) ^ 12 - 1   [compounded bullet only]
effective_rate = nominal_rate                          [non-compound models]
```

### 2.3 Severity through colour

Metric cards use a three-level colour system to communicate urgency at a glance:

| Level | Colour | Meaning |
|---|---|---|
| Danger | Red | Immediate action required — overdue, past maturity |
| Warning | Amber | Attention needed — due soon, approaching maturity, high concentration |
| Neutral / Good | Green / Default | On track, healthy |

### 2.4 Forward-looking by default

Static point-in-time numbers tell the owner what has happened. Forecasts tell them what to prepare for. Where a metric can be shown as a forward projection (cash flow, maturing loans), that view takes precedence over a backward-looking summary.

### 2.5 Drill-down over data density

The dashboard surface shows the key signal only. Every card links to a detail view or initiates a drill-down query. The goal is one decisive number per card — not a table.

---

## 3. Metric catalogue

Each metric is documented with the following fields:

- **Purpose** — the decision it supports
- **Formula** — the calculation in plain terms
- **Data source** — tables and columns from the RepayIntel database schema
- **Display format** — how to render the value
- **Availability** — live at launch, or activates with payment data
- **Severity rule** — when to apply danger / warning / neutral colouring
- **Notes** — edge cases and implementation guidance

---

### 3.1 Am I on track? — Repayment obligations

---

#### M-01 — Overdue amount

**Purpose:** The single most urgent number. If the owner has missed a repayment obligation or a loan has passed its maturity date without full repayment, this tells them immediately how much is outstanding across all overdue loans.

**Formula:**
```
overdue_amount = SUM(expected_amount - actual_amount_paid)
                 WHERE repayment_schedules.status = 'OVERDUE'

overdue_loan_count = COUNT(DISTINCT loan_id)
                     WHERE repayment_schedules.status = 'OVERDUE'
```

**Data source:**
- Table: `repayment_schedules`
- Columns: `expected_amount`, `actual_amount_paid`, `status`, `loan_id`

**Display format:** Dollar amount with two decimal places. Show alongside overdue loan count. Example: `$85,532.00 · 4 loans`.

**Availability:** Live at launch — computable from loan and repayment schedule data alone.

**Severity rule:** Always danger (red) when value is greater than zero.

**Notes:**
- A loan where `maturity_date < today` and `status != CLOSED` must be flagged as overdue regardless of whether individual repayment_schedule entries have been updated.
- Days overdue (today minus maturity_date) must be computed and displayed alongside each overdue loan in the detail view.
- At MVP launch, 4 of the 6 migrated loans (LNMH090224, LNQQ070824, LNNP310524, LNMA310524) will already appear as overdue.

---

#### M-02 — Due this month

**Purpose:** Cash planning. The owner needs to know the total repayment obligation for the current calendar month before the month starts, not after.

**Formula:**
```
due_this_month = SUM(expected_amount)
                 WHERE repayment_schedules.due_date BETWEEN month_start AND month_end
                 AND repayment_schedules.status = 'PENDING'

repayment_count = COUNT(id)
                  WHERE same filter as above
```

**Data source:**
- Table: `repayment_schedules`
- Columns: `expected_amount`, `due_date`, `status`

**Display format:** Dollar amount. Show alongside count of individual repayments. Example: `$22,100.00 · 3 repayments`.

**Availability:** Live at launch.

**Severity rule:** Warning (amber) when value is greater than zero and due date is within 7 days. Neutral otherwise.

**Notes:**
- `month_start` and `month_end` are calculated dynamically on each page load.
- If a repayment is PARTIAL (some amount paid, not full), the outstanding portion should be included.
- Detail view should break this down by loan code and investor name.

---

#### M-03 — Maturing soon

**Purpose:** Bullet loans create large one-off obligations at maturity. The owner needs weeks of lead time to plan the cash. This metric surfaces loans approaching their maturity date in three time bands.

**Formula:**
```
-- 30-day band
maturing_30d = loans WHERE maturity_date BETWEEN today AND today + 30
               AND status = 'ACTIVE'

-- 31–60 day band
maturing_60d = loans WHERE maturity_date BETWEEN today + 31 AND today + 60
               AND status = 'ACTIVE'

-- 61–90 day band
maturing_90d = loans WHERE maturity_date BETWEEN today + 61 AND today + 90
               AND status = 'ACTIVE'
```

For each loan in each band, show: `loan_code`, `maturity_amount`, `days_until_maturity`.

**Data source:**
- Table: `loans`
- Columns: `loan_code`, `maturity_date`, `maturity_amount`, `status`

**Display format:** List of loans grouped by band. Each row shows loan code, investor name, maturity amount, and days remaining. Highlight bullet loans (COMPOUNDED_BULLET, NON_COMPOUND_BULLET) with an additional label since their maturity amount is a single large payment.

**Availability:** Live at launch.

**Severity rule:**
- 0–30 days: warning (amber)
- 31–90 days: neutral
- A loan with maturity_amount > $50,000 in any band gets an additional danger flag

**Notes:**
- At MVP launch, LNMV150424 ($60,304 maturity) will appear in the 31–60 day band.
- LNMT310124 ($5,300 maturity) will appear far outside the 90-day window and should not appear in this card.

---

#### M-04 — Collection rate

**Purpose:** A falling collection rate is an early warning signal before loans formally go overdue. It tells the owner whether payments are being received reliably over time.

**Formula:**
```
collection_rate = SUM(actual_amount_paid) / SUM(expected_amount) * 100
                  WHERE repayment_schedules.due_date <= today
                  AND repayment_schedules.status IN ('PAID', 'PARTIAL', 'OVERDUE')
```

Per-loan collection rate uses the same formula filtered to a single `loan_id`.

**Data source:**
- Table: `repayment_schedules`
- Columns: `actual_amount_paid`, `expected_amount`, `due_date`, `status`, `loan_id`

**Display format:** Percentage to one decimal place. Example: `88.9%`. Show as a trend line (monthly) when sufficient history exists.

**Availability:** Activates — placeholder shown at launch. Activates when the first payment record has `status = 'APPROVED'` in the `payments` table.

**Severity rule:**
- 95% and above: good (green)
- 80–94%: warning (amber)
- Below 80%: danger (red)

**Notes:**
- WAIVED repayments should be excluded from both numerator and denominator.
- Collection rate should be available at both portfolio level and per-loan level.

---

### 3.2 Can I afford it? — Cash flow and cost

---

#### M-05 — Total principal under management

**Purpose:** The headline number — how much borrowed capital the owner is currently responsible for. Tracks whether the portfolio is growing or contracting over time.

**Formula:**
```
total_principal = SUM(principal_amount)
                  WHERE loans.status IN ('ACTIVE', 'OVERDUE')

loan_count = COUNT(id)
             WHERE loans.status IN ('ACTIVE', 'OVERDUE')
```

**Data source:**
- Table: `loans`
- Columns: `principal_amount`, `status`

**Display format:** Dollar amount. Show alongside active loan count. Example: `$160,211.00 · 6 loans`.

**Availability:** Live at launch.

**Severity rule:** Neutral at all times. This is an informational metric, not an alert.

**Notes:**
- CLOSED and MATURED loans are excluded — they no longer represent an active obligation.
- As the portfolio grows beyond a single investor, this metric should be breakable by investor in the detail view.

---

#### M-06 — 30 / 60 / 90 day cash flow forecast

**Purpose:** The most operationally important forward-looking metric. Because the portfolio contains a mix of monthly-interest and bullet loans, cash demands are uneven. A maturity balloon can dwarf regular monthly repayments. The owner must see what is coming, not just what has been paid.

**Formula:**
```
-- For each month bucket, sum all pending repayment schedule entries
forecast_30d = SUM(expected_amount)
               WHERE repayment_schedules.due_date BETWEEN today AND today + 30
               AND status = 'PENDING'

forecast_60d = SUM(expected_amount)
               WHERE repayment_schedules.due_date BETWEEN today + 31 AND today + 60
               AND status = 'PENDING'

forecast_90d = SUM(expected_amount)
               WHERE repayment_schedules.due_date BETWEEN today + 61 AND today + 90
               AND status = 'PENDING'
```

**Data source:**
- Table: `repayment_schedules`
- Columns: `expected_amount`, `due_date`, `status`, `loan_id`

**Display format:** Three horizontal bars (one per band) scaled relative to the largest value. Show dollar amount per band. Flag any band containing a bullet maturity event with a contextual note identifying the loan code and maturity amount.

**Availability:** Live at launch — scheduled repayment amounts are known from loan terms even before payments are recorded.

**Severity rule:** Any band where a bullet maturity contributes more than 50% of the total is flagged danger (red) to signal a large one-off cash requirement.

**Notes:**
- At MVP launch, the 61–90 day band will show a spike driven by LNMV150424's $60,304 bullet maturity. This must be explicitly annotated on the chart.
- PARTIAL repayments: include only the outstanding portion (expected_amount minus actual_amount_paid where status = 'PARTIAL').

---

#### M-07 — Blended effective cost of capital

**Purpose:** The true annual cost of all borrowed capital, weighted by principal. Enables the owner to assess whether their cost of capital is improving or worsening as they negotiate new loan terms.

**Formula:**
```
blended_effective_rate = SUM(principal_amount * effective_rate) / SUM(principal_amount)
                          WHERE loans.status IN ('ACTIVE', 'OVERDUE')
```

Where `effective_rate` per loan is:
```
-- Compounded bullet
effective_rate = (1 + nominal_rate / 12) ^ 12 - 1

-- Non-compound models
effective_rate = nominal_rate
```

**Data source:**
- Table: `loans`
- Columns: `principal_amount`, `effective_rate`, `interest_rate`, `interest_model`, `status`

**Display format:** Percentage to two decimal places. Example: `6.48%`. Label as "Weighted by principal" to distinguish from simple average.

**Availability:** Live at launch, contingent on `effective_rate` being correctly populated for all loans during data migration. Migration validation check #5 (per CrediLink_Data_Migration_Plan.docx) must confirm this field is accurate for all 6 migrated loans before go-live.

**Severity rule:** Neutral — this is an informational metric. A trend view (monthly blended rate over time) should be available in the reports module in Phase 2.

**Notes:**
- Never use nominal rate for this calculation — the compounded bullet loans (LNMH090224 at 8.62% effective vs 6.0% nominal) would materially distort the result if nominal rates were used.
- This metric does not currently exist in the source spreadsheet. It must be computed by RepayIntel at runtime.

---

#### M-08 — Total interest cost (accrued vs remaining)

**Purpose:** Shows the owner the full cost of borrowed capital — both what has already been incurred and what is still to be paid. Helps them understand the true burden of active loans.

**Formula:**
```
total_interest_all_loans = SUM(total_interest)
                            WHERE loans.status IN ('ACTIVE', 'OVERDUE')

-- Accrued split (requires payment dates — activates with payment data)
interest_accrued = total_interest * (days_run / tenor_days)
interest_remaining = total_interest - interest_accrued
```

Where `days_run = today - disbursement_date`.

**Data source:**
- Table: `loans`
- Columns: `total_interest`, `disbursement_date`, `maturity_date`, `tenor_days`, `status`

**Display format:** At launch, show `total_interest` as a single figure. Once payment data exists, split into two figures: interest accrued to date and interest still to run.

**Availability:** Total interest — live at launch ($11,113.58 from migrated data). Accrued/remaining split — activates with payment dates.

**Severity rule:** Neutral — informational metric.

**Notes:**
- The accrued split uses linear interpolation as an approximation for both simple and compounded interest loans at MVP. A more precise accrual calculation can be introduced in Phase 2.

---

### 3.3 What could go wrong? — Risk signals

---

#### M-09 — Overdue loan count and severity

**Purpose:** Days overdue matters more than count alone. One loan 90 days past maturity is a more serious situation than three loans 5 days overdue. This metric surfaces both the count and the severity of overdue exposure.

**Formula:**
```
overdue_loans = loans WHERE status = 'OVERDUE'
                OR (maturity_date < today AND status != 'CLOSED')

days_overdue per loan = today - maturity_date   [where result > 0]
```

**Data source:**
- Table: `loans`, `repayment_schedules`
- Columns: `loans.status`, `loans.maturity_date`, `loans.loan_code`, `loans.maturity_amount`

**Display format:** List of overdue loans, each row showing: loan code, interest model, days overdue, maturity amount outstanding. Sort by days overdue descending (most severe first).

**Availability:** Live at launch.

**Severity thresholds per loan:**

| Days overdue | Severity |
|---|---|
| 1–14 days | Warning |
| 15–30 days | Danger |
| 31+ days | Danger + escalation flag |

**Notes:**
- Escalation notifications (per Section 6.4 of the PRD) trigger at 14+ days overdue. The dashboard severity flag and the notification trigger must use the same threshold.
- At MVP launch: LNQQ070824 will show 57 days overdue (most severe). LNMH090224, LNNP310524, LNMA310524 will each show 35 days overdue.

---

#### M-10 — Loan status breakdown

**Purpose:** A portfolio snapshot — the owner can see at a glance what proportion of their capital is in each loan state, both by count and by dollar value.

**Formula:**
```
status_breakdown = GROUP loans BY status
                   SELECT status, COUNT(id) as loan_count, SUM(principal_amount) as principal_total
                   WHERE status IN ('ACTIVE', 'OVERDUE', 'MATURED', 'DEFAULTED', 'CLOSED', 'RESTRUCTURED')
```

**Data source:**
- Table: `loans`
- Columns: `status`, `principal_amount`

**Display format:** Doughnut chart. Two values displayed: count and principal value per segment. Custom legend showing percentage of total principal per status. Colour mapping:

| Status | Colour |
|---|---|
| Active | Green |
| Overdue | Red |
| Matured | Neutral grey |
| Defaulted | Dark red |
| Closed | Light grey |
| Restructured | Amber |

**Availability:** Live at launch.

**Severity rule:** Card-level severity is danger if any OVERDUE or DEFAULTED segment exists.

---

#### M-11 — Investor concentration risk

**Purpose:** If one investor holds a disproportionate share of the portfolio and that relationship becomes strained, the owner's exposure is severe. This metric tracks how concentrated the capital base is.

**Formula:**
```
concentration_per_investor = SUM(principal_amount) / total_portfolio_principal * 100
                              GROUP BY investor_id
                              WHERE loans.status IN ('ACTIVE', 'OVERDUE')
```

**Data source:**
- Table: `loans`, `investors`
- Columns: `loans.principal_amount`, `loans.investor_id`, `loans.status`, `investors.surname`, `investors.first_name`

**Display format:** Bar per investor showing their percentage of total portfolio principal. Flag investors above threshold.

**Availability:** Live at launch.

**Severity rule:**
- Single investor at 100%: warning (amber) — current state at MVP launch
- Any investor above 50%: warning (amber)
- Any investor above 70%: danger (red)
- No investor above 33%: good (green)

**Notes:**
- At MVP launch this metric will always show 100% for Mutanda, Hopewell since there is only one investor. The metric has limited decision value at this stage but must be present so the owner sees the risk and is reminded to diversify the investor base.
- As new investors are onboarded, the threshold colours will activate automatically.

---

#### M-12 — Interest model mix

**Purpose:** The mix of interest models in the portfolio determines the shape of future cash demands. A portfolio heavy in bullet loans creates lumpy, large, infrequent obligations. Monthly interest loans spread the load. The owner should understand their current mix as they negotiate new loan terms.

**Formula:**
```
model_mix = GROUP loans BY interest_model
            SELECT interest_model, COUNT(id), SUM(principal_amount),
                   SUM(principal_amount) / total_principal * 100 as pct
            WHERE status IN ('ACTIVE', 'OVERDUE')
```

**Data source:**
- Table: `loans`
- Columns: `interest_model`, `principal_amount`, `status`

**Display format:** Doughnut chart with three segments (one per model). Legend shows percentage of total principal per model.

| Model | Colour |
|---|---|
| Compounded bullet | Purple |
| Non-compound monthly | Green |
| Non-compound bullet | Amber |

**Availability:** Live at launch.

**Severity rule:** Neutral — informational metric. A note should be appended if bullet loans (compounded or non-compound bullet combined) exceed 60% of portfolio principal, flagging the cash flow concentration risk.

**Notes:**
- At MVP launch the mix is exactly 33% / 33% / 33% across the three models.

---

### 3.4 Strategic — Decision support

---

#### M-13 — Renewal candidates

**Purpose:** Proactively surfaces which investor relationships are healthy enough to offer renewal terms — before a loan simply lapses at maturity. Pairs maturity proximity with repayment track record.

**Formula:**
```
renewal_candidates = loans WHERE maturity_date BETWEEN today AND today + 60
                     AND status = 'ACTIVE'

-- Per candidate, append:
loan_collection_rate = SUM(actual_amount_paid) / SUM(expected_amount) * 100
                       WHERE repayment_schedules.loan_id = loan.id
                       AND due_date <= today

-- Flag as strong renewal candidate if:
loan_collection_rate >= 95%
```

**Data source:**
- Tables: `loans`, `repayment_schedules`
- Columns: `loans.maturity_date`, `loans.status`, `loans.loan_code`, `loans.principal_amount`, `repayment_schedules.actual_amount_paid`, `repayment_schedules.expected_amount`, `repayment_schedules.due_date`

**Display format:** List card. Each candidate shows: loan code, days to maturity, principal, and collection rate badge (or placeholder if no payment history). Action button to initiate renewal workflow.

**Availability:** Loan proximity component — live at launch. Collection rate badge — activates with payment history.

**Severity rule:** A candidate with collection rate below 80% should display a warning rather than a renewal recommendation.

**Notes:**
- At MVP launch, LNMV150424 (matures in approximately 45 days) will appear as a renewal candidate. Collection rate will show a placeholder until payments are recorded.

---

#### M-14 — Portfolio health score

**Purpose:** A single composite number (0–100) that tells the owner whether the portfolio is healthy enough to move on with their day, or whether they need to dig deeper. Designed for the daily morning check.

**Formula:**
```
health_score = (collection_rate_score * 0.40)
             + (non_overdue_score * 0.40)
             + (on_time_maturity_score * 0.20)

Where:
  collection_rate_score = MIN(collection_rate / 100 * 100, 100)
  non_overdue_score     = (1 - overdue_principal / total_principal) * 100
  on_time_maturity_score = loans_matured_on_time / total_matured_loans * 100
                           [100 if no loans have matured yet]
```

**Data source:**
- Tables: `loans`, `repayment_schedules`, `payments`
- Columns: as per M-04, M-09, M-10

**Display format:** Single integer 0–100. Display in the top navigation bar on all pages. Contextual label:

| Score | Label | Colour |
|---|---|---|
| 85–100 | Healthy | Green |
| 70–84 | Watch | Amber |
| Below 70 | Action needed | Red |

**Availability:** Partial score — live at launch using `non_overdue_score` only (collection_rate and on_time_maturity unavailable until payment history exists). Display as partial with label: `"Partial — activates fully with payment history"`.

At MVP launch, non_overdue_score = (1 - 107009 / 160211) * 100 ≈ 33. Weighted partial score ≈ 33 * 0.40 = approximately 13 out of a possible 40. Shown as 13/40 (partial) until collection rate data is available.

**Notes:**
- The weighting (40/40/20) should be reviewed with the product owner after 3 months of live data. If overdue risk is found to be the dominant concern, the non_overdue_score weight should increase.
- The health score is not a substitute for reading the individual metrics — it is an entry point that tells the owner where to focus.

---

## 4. MVP delivery plan

All 14 metrics are to be built in Phase 1 (Weeks 1–8). The table below summarises availability status at launch and the prerequisite for full activation.

| ID | Metric | Status at launch | Activates when |
|---|---|---|---|
| M-01 | Overdue amount | Live | — |
| M-02 | Due this month | Live | — |
| M-03 | Maturing soon | Live | — |
| M-04 | Collection rate | Placeholder | First payment approved |
| M-05 | Total principal | Live | — |
| M-06 | 30/60/90d forecast | Live | — |
| M-07 | Blended effective rate | Live | Migration complete with effective_rate |
| M-08 | Total interest cost | Partial (total only) | Payment dates recorded |
| M-09 | Overdue severity | Live | — |
| M-10 | Status breakdown | Live | — |
| M-11 | Investor concentration | Live | — |
| M-12 | Interest model mix | Live | — |
| M-13 | Renewal candidates | Partial (no track record) | First payment approved |
| M-14 | Portfolio health score | Partial (33%) | Collection rate available |

**10 of 14 metrics are fully live at launch.** 4 show placeholders and activate automatically as payment data is recorded.

---

## 5. Placeholder behaviour

Metrics that cannot be fully computed at launch must follow a consistent placeholder pattern.

### 5.1 Visual specification

- Border: 1px dashed, `border-color: rgba(0,0,0,0.14)`
- Background: surface secondary (light grey)
- Icon: clock or activity icon in tertiary grey, 32px circle container
- Title: metric name, 13px medium weight, secondary text colour
- Subtitle: one sentence explaining what action activates the metric

### 5.2 Placeholder copy

| Metric | Placeholder subtitle |
|---|---|
| M-04 Collection rate | Record and approve first payment to activate collection rate tracking |
| M-08 Interest accrued vs remaining | Payment dates are needed to calculate the accrued/remaining split |
| M-13 Renewal track record | Repayment history will appear here once payments are recorded for this loan |
| M-14 Full health score | Full score activates once collection rate history is established |

### 5.3 Activation behaviour

Activation must be automatic — no manual intervention required. The system checks prerequisite conditions on each dashboard load and replaces the placeholder with live data as soon as the condition is met.

---

## 6. Dashboard layout specification

### 6.1 Page structure

```
┌─────────────────────────────────────────────────────────────┐
│ Topbar: page title · date · currency · health score pill    │
├─────────────────────────────────────────────────────────────┤
│ Alert banner (conditional — danger only, dismissible)        │
├─────────────────────────────────────────────────────────────┤
│ KPI row: M-01 · M-02 · M-05 · M-07      (4 columns)        │
├───────────────────────┬─────────────────────────────────────┤
│ M-10 Status breakdown │ M-12 Interest model mix  (2 columns)│
├─────────────────────────────────────────────────────────────┤
│ M-06 Cash flow forecast 30/60/90d        (full width)       │
├───────────────────────┬─────────────────────────────────────┤
│ M-03 Maturing soon    │ M-09 Overdue severity    (2 columns)│
├───────────────────────┬─────────────────────────────────────┤
│ M-11 Concentration    │ M-13 Renewal candidates  (2 columns)│
├─────────────────────────────────────────────────────────────┤
│ Placeholder row: M-04 · M-08 · M-14     (3 columns)        │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 KPI card specification

| Property | Value |
|---|---|
| Background | White (surface primary) |
| Border | 1px, border-tertiary |
| Border radius | 16px |
| Top accent bar | 3px, colour per severity rule |
| Label | 11px, secondary text, sentence case |
| Value | 26px, light weight, serif typeface |
| Sub-label | 11px, tertiary text |
| Tag pill | 10px, coloured background per severity |

### 6.3 Alert banner

The alert banner appears at the top of the content area when any of the following conditions are true:

- M-01 overdue amount > $0
- M-03 any loan maturing within 14 days
- M-09 any loan more than 30 days overdue

The banner is dismissible per session but reappears on next login if the condition persists.

Banner copy format: `{count} loan(s) are past maturity — ${amount} outstanding. Oldest overdue: {days} days ({loan_code}).`

### 6.4 Responsive behaviour

| Breakpoint | Layout change |
|---|---|
| Below 900px | 4-column KPI row collapses to 2 columns. 2-column sections stack to 1 column. Sidebar hidden. |
| Below 560px | 2-column KPI row collapses to 1 column. All sections single column. |

---

## 7. Data source mapping

The following table maps each metric to its primary database entities, as defined in CrediLink_Technical_Architecture.docx Section 3.

| Metric | Primary tables | Key columns |
|---|---|---|
| M-01 Overdue amount | `repayment_schedules` | `expected_amount`, `actual_amount_paid`, `status`, `loan_id` |
| M-02 Due this month | `repayment_schedules` | `expected_amount`, `due_date`, `status` |
| M-03 Maturing soon | `loans` | `maturity_date`, `maturity_amount`, `status`, `loan_code` |
| M-04 Collection rate | `repayment_schedules`, `payments` | `actual_amount_paid`, `expected_amount`, `due_date`, `status` |
| M-05 Total principal | `loans` | `principal_amount`, `status` |
| M-06 Cash flow forecast | `repayment_schedules`, `loans` | `expected_amount`, `due_date`, `status`, `loan_id`, `interest_model` |
| M-07 Blended eff. rate | `loans` | `principal_amount`, `effective_rate`, `interest_model`, `status` |
| M-08 Total interest cost | `loans`, `repayment_schedules` | `total_interest`, `disbursement_date`, `tenor_days`, `actual_amount_paid` |
| M-09 Overdue severity | `loans` | `status`, `maturity_date`, `loan_code`, `maturity_amount` |
| M-10 Status breakdown | `loans` | `status`, `principal_amount` |
| M-11 Investor concentration | `loans`, `investors` | `principal_amount`, `investor_id`, `status` |
| M-12 Interest model mix | `loans` | `interest_model`, `principal_amount`, `status` |
| M-13 Renewal candidates | `loans`, `repayment_schedules` | `maturity_date`, `status`, `actual_amount_paid`, `expected_amount` |
| M-14 Health score | `loans`, `repayment_schedules`, `payments` | Composite of M-04, M-09, M-10 |

---

## 8. Glossary

| Term | Definition |
|---|---|
| Nominal rate | The interest rate stated in the loan agreement, expressed as an annual percentage |
| Effective rate | The true annual interest rate inclusive of compounding. For non-compound loans this equals the nominal rate. For compounded bullet loans it is calculated as `(1 + nominal/12)^12 - 1` |
| Blended effective rate | The weighted average effective rate across all active loans, weighted by principal amount |
| Collection rate | The percentage of scheduled repayment amounts that have been actually received, measured over all due periods to date |
| Days overdue | The number of calendar days between a loan's maturity date and today, where the result is positive (i.e. the loan has passed its maturity date) |
| Bullet loan | A loan where the full repayment (principal plus all interest) is made in a single payment at maturity. Applies to both Compounded Bullet and Non-Compound Bullet models |
| Placeholder | A UI element displayed in place of a metric when the prerequisite data for that metric does not yet exist. Activates automatically when data becomes available |
| Portfolio health score | A composite score from 0–100 derived from collection rate, overdue exposure, and on-time maturity history. Used as a daily top-level health indicator |
| Tenor | The total duration of a loan agreement, measured in days or months |
| Maturity amount | The total amount due at loan maturity: principal plus all interest accrued over the loan term |

---

*Document prepared March 2026. Review after 90 days of live system data to validate metric weightings and severity thresholds.*
