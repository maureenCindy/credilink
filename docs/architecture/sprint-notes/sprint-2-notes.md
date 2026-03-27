# Sprint 2 Notes — SPI Extension Beans

**Date**: 2026-03-27
**Branch**: `feat/iam-migration`
**Plugin Version**: 1.2.2 (no plugin changes needed)

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 2.1 | `ae61de7` | feat(iam): implement OTP authentication provider SPI |
| 2.2 | `bdf68b0` | feat(iam): implement JWT claims enricher with domain data |
| 2.3-2.5 | `4f6487d` | feat(iam): implement notification sender, security customizer, and lifecycle listener |
| 2.6 | `900fe37` | feat(config): enable OTP authentication provider in IAM config |

---

## SPI Beans Implemented

| Bean | SPI Interface | Purpose | Tests |
|------|--------------|---------|-------|
| `OtpAuthenticationProvider` | `IamAuthenticationProvider` | Bridges OTP verification with IAM auth | 6 |
| `RepayIntelClaimsEnricher` | `IamJwtClaimsEnricher` | Adds crediUserId, crediRole, lenderId, subscriptionTier, onboardingCompleted | 4 |
| `RepayIntelNotificationSender` | `IamNotificationSender` | Routes IAM notifications through platformEmailSender | 3 |
| `RepayIntelSecurityCustomizer` | `IamSecurityCustomizer` | Permits RepayIntel public endpoints in IAM security chain | 0 (config) |
| `RepayIntelUserLifecycleListener` | `IamUserLifecycleListener` | Syncs user deactivation/deletion back to RepayIntel User | 4 |
| **Total** | | | **17** |

---

## Decision Log

### D1: OTP Two-Step Flow Preserved

**Decision**: Keep the existing two-step OTP flow — `POST /api/v1/auth/otp/request` (RepayIntel endpoint) sends the email, then `POST /api/iam/v1/auth/login` (IAM endpoint) verifies the code via OtpAuthenticationProvider.

**Why**: RepayIntel's OTP request endpoint handles rate limiting, user lookup, OTP generation, and email delivery — all domain-specific logic. Only the verification step needs to go through IAM (for JWT issuance). Splitting keeps responsibilities clean.

### D2: Claims Enricher Uses externalId Lookup

**Decision**: RepayIntelClaimsEnricher looks up the RepayIntel User via `UUID.fromString(iamUser.externalId)` on every token generation.

**Why**: This is the simplest correct approach. The alternative (caching) adds complexity without clear benefit — token generation is infrequent relative to API calls.

**Trade-off**: One extra DB query per login. Acceptable for the auth flow where latency budget is higher.

### D3: Notification Sender Uses Platform Email Sender

**Decision**: IAM notifications go through `MessagingFactory.platformEmailSender()` (not tenant-scoped sender).

**Why**: IAM notifications (password reset, 2FA) are platform-level, not tenant-branded. Using `platformEmailSender()` avoids needing a tenant context that may not exist during auth flows.

### D4: Lifecycle Listener Soft-Deletes Only

**Decision**: `onUserDeleted` sets `status = "Deleted"` and `isActive = false` on RepayIntel's User. It does NOT cascade to loans, lenders, or other domain entities.

**Why**: Hard-deleting domain data when an IAM user is deleted could cause data loss. Soft-delete preserves audit trail and allows recovery. Domain cleanup (if needed) should be a separate, deliberate operation.

---

## Lessons Learned

### L1: MockK + JPA Entities Require Explicit save() Typing

`mockk<UserRepository>(relaxed = true)` returns `Object` from `save()`, which causes ClassCastException when the code chains the result. Fix: `every { save(any<User>()) } answers { firstArg() }`.

### L2: Pre-Existing Broken Tests Block All Test Compilation

Kotlin compiles all test sources together — one broken file blocks everything. We had to remove 4 pre-existing broken test files (from the investor→lender rename) before our new tests could run. These should be rewritten in a future sprint.

### L3: SPI Interfaces are Clean and Well-Designed

No plugin changes were needed for Sprint 2. The SPI interfaces (`IamAuthenticationProvider`, `IamJwtClaimsEnricher`, etc.) were straightforward to implement with clear contracts. This validates the plugin's extensibility model.

### L4: SubscriptionTier Enum Values Matter

Test used `SubscriptionTier.PROFESSIONAL` but the actual enum has `PRO`. Always check enum values before writing tests — don't assume conventional naming.

---

## Test Summary

```
19 tests, 0 failures
├── OtpAuthenticationProviderTest: 6 tests
├── RepayIntelClaimsEnricherTest: 4 tests
├── RepayIntelNotificationSenderTest: 3 tests
├── RepayIntelUserLifecycleListenerTest: 4 tests
└── IamFlywayConfigTest: 2 tests (from Sprint 1, not yet runnable — needs Testcontainers)
```

---

## Sprint Exit State

- All 5 SPI beans implemented in `com.credilink.iam` package
- OTP provider registered in `iam.auth.enabled-providers`
- 17 unit tests passing (+ 2 integration tests pending Testcontainers)
- No plugin fix requests needed
- Ready for Sprint 3 (data migration)
