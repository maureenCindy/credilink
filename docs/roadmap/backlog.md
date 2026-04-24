# RepayIntel — Technical Backlog

Prioritized findings from the architecture review.

## P0 — Critical

- **Tenant isolation gaps**: Add `tenantId` filtering to `KycDocumentRepository`, `LoanDocumentRepository`, and `NextOfKinRepository`. These repositories currently lack tenant scoping and could expose cross-tenant data.
- **Scheduler query audit**: Verify and document that `RepaymentScheduleRepository` and `TaskReminderRepository` queries used by scheduled jobs are correctly scoped or intentionally cross-tenant.

## P1 — High

- **CI/CD**: Set up GitHub Actions pipeline — build, test, and lint on every pull request.
- **Observability**: Add Micrometer metrics and request correlation IDs for tracing across services.
- **Test coverage**: Write tests for critical paths: authentication, tenant isolation, and payment processing.
- **IAM plugin adoption**: Migrate auth/authorization to the IAM plugin pattern (see `roadmap/iam-plugin-adoption.md`).

## P1 — High (Loan Product Engine Enhancements)

- **Delinquency policies**: Formal delinquency rules per portfolio/product — grace period days, delinquent-after-days, default-after-days, cure period. Currently overdue detection is basic (status flip when past due date). Needed for proper arrears management.

- **Penalty policies**: Late fees (percentage or fixed, per-instalment or one-off) and penalty interest (additional rate on outstanding balance). Affects payment recording, balance calculations, and reporting. No penalty tracking exists today.

- **Loan product — rate & tenor bounds**: Add `minRate`, `maxRate`, `minTenor`, `maxTenor` to `LoanProduct` entity. Currently only principal bounds are enforced. Prevents mis-configured loans.

- **First payment offset**: Add `firstPaymentOffset: Int` to `RepaymentModelConfig`. Allows "first payment 45 days after disbursement" instead of hardcoded 1-period offset. Common in car loans and mortgages.

- **Balloon payment support**: Add `balloonPaymentEnabled: Boolean` and `balloonPaymentPercentage: BigDecimal?` to `RepaymentModelConfig`. Enables loans where small regular payments are followed by a large final payment.

## P2 — Medium

- **Centralise currency list**: Create a backend `/api/v1/currencies` endpoint serving supported currencies (code, symbol, name) and replace all frontend hardcoded lists. Currently duplicated across:

  | File | Constant | Source |
  | --- | --- | --- |
  | `frontend/src/pages/settings/tabs/PreferencesTab.tsx` | `CURRENCIES` | Frontend |
  | `frontend/src/lib/constants.ts` | `EXCHANGE_CURRENCIES` | Frontend |
  | `frontend/src/lib/constants.ts` | `LENDER_CURRENCIES` | Frontend |
  | `frontend/src/lib/currency.ts` | `SUPPORTED_CURRENCIES` | Frontend |

- **Database indexes**: Add composite indexes on `(tenant_id, status)` for `loans`, `investors`, and `tasks` tables.
- **JWT secret**: Remove the default JWT secret from `application.yml`; require it via environment variable.
- **Audit log mapping**: Fix Hibernate jsonb column mapping on `audit_logs` (`after_state`, `before_state` columns).
- **Rate limiting**: Implement Redis-backed rate limiting when scaling to two or more backend instances.

## P3 — Low (Loan Engine — Future Precision)

- **Day count conventions**: Add `dayCountConvention` (ACTUAL_365, ACTUAL_360, THIRTY_360) to `InterestModelConfig`. Matters for institutional lending precision; marginal impact for SME/personal loan tracking.
- **Daily accrual**: Add `accrualFrequency` to `InterestModelConfig` for daily interest accrual. Bank-grade feature; our per-period accrual is sufficient for current users.
- **Per-product lifecycle policies**: Allow loan products to override portfolio-level lifecycle stages. Currently portfolio-level is sufficient.
- **Per-product notification policies**: Allow loan products to define custom reminder schedules instead of inheriting portfolio rules.

## P3 — Low

- **Accessibility**: Frontend WCAG compliance audit.
- **Route error boundaries**: Add lazy route error boundaries to handle chunk load failures gracefully.
- **WebSocket reconnection**: Implement exponential backoff for WebSocket reconnection logic.
- **Package rename**: Rename Java package from `com.credilink` to `com.repayintel`.
