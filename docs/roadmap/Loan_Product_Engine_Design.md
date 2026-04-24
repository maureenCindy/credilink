# Loan Product Engine Design

## Overview

This design introduces a **modular, reusable loan configuration system** by separating:

- Interest Accrual Logic (math)
- Repayment Behavior (cash flow)
- Loan Product (composition)
- Loan Instance (execution)

This ensures:
- Reusability
- Consistency
- Flexibility across loan types

---

# 1. Core Concepts

## 1.1 Interest Model

Defines **how interest is calculated** (pure math, no payments).

### Fields

| Field | Type | Description | Options |
|------|------|-------------|--------|
| id | UUID | Unique identifier | |
| name | String | Human-readable name | |
| interestRate | Decimal | Interest rate (%) | |
| rateType | Enum | Fixed or variable | FIXED / VARIABLE |
| interestMethod | Enum | Calculation type | SIMPLE / COMPOUND |
| compoundingFrequency | Enum | Frequency of compounding | DAILY / MONTHLY / QUARTERLY / YEARLY |
| calculationBase | Enum | Balance used for calculation | ORIGINAL / DECLINING / DAILY |
| dayCountConvention | Enum | Day count basis | ACTUAL_365 / ACTUAL_360 / THIRTY_360 |
| accrualFrequency | Enum | Internal accrual frequency | DAILY / MONTHLY / QUARTERLY |

### Notes

- No repayment logic here
- Used across multiple loan products
- Default: DECLINING + MONTHLY + ACTUAL_365

---

## 1.2 Repayment Model

Defines **how payments are structured**.

### Fields

| Field | Type | Description | Options |
|------|------|-------------|--------|
| id | UUID | Unique identifier | |
| name | String | Human-readable name | |
| paymentFrequency | Enum | Payment interval | MONTHLY / QUARTERLY / YEARLY |
| principalPaymentType | Enum | Principal repayment structure | AMORTIZED / EQUAL_PRINCIPAL / BULLET / NONE |
| interestPaymentTiming | Enum | When interest is paid | PERIODIC / UPFRONT / CAPITALIZED |
| firstPaymentOffset | Integer | Delay before first payment (in periods) | |
| gracePeriodType | Enum | Grace type | NONE / PRINCIPAL / FULL |
| gracePeriodDuration | Integer | Number of periods | |

### Notes

- Defines **cash flow only**
- Does not define interest math

---

## 1.3 Loan Product

Combines **Interest Model + Repayment Model**

### Fields

| Field | Type | Description |
|------|------|-------------|
| id | UUID | Unique identifier |
| name | String | Product name |
| interestModelId | UUID | Reference to Interest Model |
| repaymentModelId | UUID | Reference to Repayment Model |
| defaultTenor | Integer | Default duration (months) |
| minPrincipal | Decimal | Minimum loan amount |
| maxPrincipal | Decimal | Maximum loan amount |
| currency | String | Currency code |
| feesConfig | JSON | Fees configuration (optional) |

---

## 1.4 Loan (Instance)

Represents an actual loan issued to a borrower.

### Fields

| Field | Type | Description |
|------|------|-------------|
| id | UUID | Unique identifier |
| productId | UUID | Loan product |
| borrowerId | UUID | Customer reference |
| principal | Decimal | Loan amount |
| startDate | Date | Disbursement date |
| tenor | Integer | Loan duration |
| interestModelSnapshot | JSON | Snapshot of interest config |
| repaymentModelSnapshot | JSON | Snapshot of repayment config |

### Notes

- Snapshots ensure historical consistency
- Changes to models do not affect existing loans

---

## 1.5 Repayment Schedule

Generated from:
- Interest Model
- Repayment Model
- Loan Instance

### Fields

| Field | Type | Description |
|------|------|-------------|
| id | UUID | Unique identifier |
| loanId | UUID | Associated loan |
| installmentNumber | Integer | Sequence number |
| dueDate | Date | Payment date |
| principalDue | Decimal | Principal component |
| interestDue | Decimal | Interest component |
| totalDue | Decimal | Total payment |
| remainingBalance | Decimal | Remaining principal |

---

# 2. Supported Loan Types (via Composition)

| Loan Type | Interest Model | Repayment Model |
|----------|--------------|----------------|
| Amortized Loan | Declining + Compound | AMORTIZED + PERIODIC |
| Interest-Only Loan | Original + Compound | BULLET + PERIODIC |
| Bullet Loan | Any | BULLET + CAPITALIZED |
| Flat Rate Loan | Original + Simple | AMORTIZED / EQUAL_PRINCIPAL |
| Revolving Credit | Daily Balance | NONE |

---

# 3. Validation Rules

## Required Validations

- InterestModel.calculationBase = DAILY → RepaymentModel.principalPaymentType must be NONE
- InterestPaymentTiming = UPFRONT → Compounding should be SIMPLE
- CAPITALIZED interest → PrincipalPaymentType must be BULLET or AMORTIZED
- AMORTIZED → CalculationBase must be DECLINING or ORIGINAL (not DAILY)

---

# 4. Schedule Generation Engine

## Inputs
- Loan
- Interest Model
- Repayment Model

## Steps

1. Determine schedule dates using payment frequency
2. Apply grace period logic
3. For each period:
   - Calculate interest using:
     - rate
     - balance
     - day count convention
   - Allocate principal based on repayment type
4. Adjust final payment for rounding
5. Output schedule entries

---

# 5. Architecture Components

## Domain

- InterestModel
- RepaymentModel
- LoanProduct
- Loan
- RepaymentSchedule

## Services

- InterestCalculator
- ScheduleGenerator
- LoanService
- ValidationService

---

# 6. Key Design Principles

- Separation of concerns (math vs cash flow)
- Reusability of models
- Snapshotting for auditability
- Validation to prevent invalid combinations
- Extensibility for future loan types

---

# 7. Future Extensions

- Variable interest rates (index + spread)
- Multi-disbursement loans
- Early repayment handling
- Penalty interest logic
- Floating rate resets

---

# Summary

This design enables:

- Configurable loan products
- Reusable interest and repayment models
- Support for diverse loan structures
- Clean separation of financial logic

