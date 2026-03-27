# MCM: Cut over authentication from RepayIntel custom auth to IAM plugin

**MCM ID**: MCM-20260327-002
**Date created**: 2026-03-27
**Proposed by**: Maureen — Engineering
**System / service**: RepayIntel Backend — Authentication layer (SecurityConfig, JwtAuthFilter, TenantFilter, AuthController)
**Environment**: Production (Render)
**Risk level**: Critical
**Status**: Draft

---

## 1. Change Summary

**What is changing**:
The entire authentication pipeline is switching from RepayIntel's custom implementation to the IAM plugin. Specifically:

| Component | Before (current) | After (IAM) |
|---|---|---|
| Security filter chain | `SecurityConfig.kt` (custom) | IAM's `SecurityConfig` + `RepayIntelSecurityCustomizer` |
| JWT filter | `JwtAuthFilter.kt` (custom, Order 1) | IAM's `JwtAuthenticationFilter` |
| Tenant context | `TenantFilter.kt` (Order 2) | IAM's JWT filter (sets `TenantContext` from JWT `tid` claim) |
| Token generation | `JwtTokenProvider.kt` | IAM's `JwtTokenService` + `RepayIntelClaimsEnricher` |
| OTP login | `AuthController.requestOtp` + `AuthService.verifyOtp` | OTP request stays (RepayIntel endpoint); verify goes through IAM's `POST /api/iam/v1/auth/login` via `OtpAuthenticationProvider` SPI |
| Google OAuth | `GoogleAuthService.kt` | IAM's `OAuth2AuthenticationService` |
| Token refresh | `POST /api/v1/auth/refresh` (cookie) | `POST /api/iam/v1/auth/refresh` (cookie) |
| Logout | `POST /api/v1/auth/logout` | `POST /api/iam/v1/auth/logout` |
| Rate limiting | `RateLimitFilter.kt` (in-memory) | IAM's `RateLimitFilter` (in-memory, configurable) |

The old auth components are disabled via `@ConditionalOnProperty` flags — they remain in the codebase but don't execute. If rollback is needed, re-enable the flags and redeploy.

**Current state**: RepayIntel custom auth active. IAM tables populated (MCM-20260327-001 completed). IAM plugin running but not handling auth.

**Target state**: IAM handles all authentication. JWTs issued by IAM contain domain claims (via enricher). Old auth components disabled.

**Why this change is needed**:
This is the core of the IAM migration. All subsequent work (permission cutover, frontend migration, 2FA, password reset) depends on IAM being the auth provider.

Reference: [IAM Migration Implementation Guide](./iam-migration-implementation.md), Sprint 4.

**Type of change**:
- [x] Code deployment
- [x] Configuration change
- [x] Access / permissions change

---

## 2. Blast Radius

**Who is affected if this change fails?**

| Dimension | Impact |
|---|---|
| Users / tenants affected | **All users across all tenants**. Auth is a shared, global service — there is no per-tenant isolation for authentication. |
| Transactions / requests affected | **Every authenticated API request**. If IAM's JWT filter rejects tokens or fails to issue them, no API call succeeds except public endpoints. |
| Downstream systems affected | Frontend (Vercel) — will show login errors or 401s on all API calls. WebSocket connections will fail (JWT validation in `WebSocketAuthInterceptor`). Scheduled jobs (`NotificationScheduler`) may fail if they touch auth context. |
| Geographic scope | Global — single Render instance |
| Business impact | **Complete auth outage**. No user can log in, no authenticated API call succeeds, no data is accessible. Dashboard, loans, payments, tasks — all inaccessible. |

**Is the impact immediate or delayed?**
Immediate. The first user who tries to log in or make an API call after deployment will either succeed or fail. There is no grace period — old JWTs issued before the cutover may or may not be accepted by IAM's filter depending on whether the JWT secret and claims format match.

**Critical detail — JWT compatibility**:
Old JWTs (issued by RepayIntel's `JwtTokenProvider`) use claims: `sub` (userId), `tenantId`, `email`, `role`. IAM's `JwtAuthenticationFilter` expects: `sub` (userId), `tid` (tenantId), `roles` (list). **These are different claim names.** This means:

- Old access tokens will be **rejected** by IAM's filter (missing `tid` claim)
- Users with active sessions will be forced to re-authenticate
- The refresh flow will fail for old tokens — users must do a fresh login

This is the **primary risk** of this change. Every active user will experience a forced re-login.

**Is this change reversible?**
- [x] Fully reversible — fast (2–15 minutes)

Rollback: re-enable old auth components via config property, redeploy. Old JWTs are no longer valid (users already re-authenticated with IAM tokens), but re-enabling old auth + having users log in again restores full functionality.

---

## 3. Pre-Change Verification

**Testing completed**:

| Test type | Environment | Result | Date |
|---|---|---|---|
| OTP login via IAM (request OTP → verify via IAM `/auth/login`) | Local | [Pending] | |
| Google OAuth via IAM (full redirect flow) | Local | [Pending] | |
| Token refresh via IAM (cookie-based) | Local | [Pending] | |
| Logout via IAM (clears cookie, revokes refresh token) | Local | [Pending] | |
| JWT claims enricher adds crediUserId, crediRole, lenderId, subscriptionTier | Local | [Pending] | |
| AuthContext helper correctly extracts all claims | Local | [Pending] | |
| All controllers work with IAM JWT (AuthContext instead of CustomUserDetails) | Local | [Pending] | |
| WebSocket connection works with IAM JWT | Local | [Pending] | |
| Rate limiting works on IAM auth endpoints | Local | [Pending] | |
| Frontend login flow works against IAM endpoints | Local (full stack) | [Pending] | |
| Rollback test: re-enable old auth, verify login works | Local | [Pending] | |

**Known gaps in testing**:
- Google OAuth2 callback URL change: IAM uses `/api/iam/v1/auth/oauth2/google/callback` vs the old `/api/v1/auth/google`. Google Cloud Console must have both redirect URIs registered before cutover. Cannot test production OAuth flow locally.
- Render cold start behaviour with IAM: the IAM plugin bootstraps resources, caches permissions in Redis, and runs health checks. First-request latency may be higher than current.
- Old refresh tokens in httpOnly cookies: browsers will send the old `refresh_token` cookie to `/api/v1/auth/refresh` (old endpoint). IAM's refresh is at `/api/iam/v1/auth/refresh`. The old cookie will be ignored by IAM, but the stale cookie will persist until it expires (7 days) or the frontend clears it.

**Dependencies confirmed**:
- [ ] MCM-20260327-001 (data migration) executed successfully — users exist in `iam_users`
- [ ] Google OAuth redirect URI for IAM callback added in Google Cloud Console
- [ ] Redis running and healthy on Render
- [ ] Frontend updated to call IAM auth endpoints (Sprint 6 may run in parallel or after)
- [ ] `REDIS_HOST` environment variable set in Render backend service
- [ ] `IAM_JWT_SECRET` set to same value as current `JWT_SECRET` (or accept forced re-login)

**Critical decision — JWT secret**:
If IAM uses the **same JWT secret** as RepayIntel's current `JwtTokenProvider`, old access tokens might partially work (depending on claim validation). If IAM uses a **different secret**, all old tokens are immediately invalid.

**Recommendation**: Use the **same secret** during cutover to reduce blast radius. Old tokens will still fail claim validation (`tid` vs `tenantId`), forcing re-login — but at least the transition is clean. Switch to a new secret in a later maintenance window.

---

## 4. Deployment Plan

**Deployment window**:
- Start: [TBD — low traffic period, weekend morning SAST recommended]
- End (hard stop): Start + 90 minutes
- Rationale: Auth cutover is the highest-risk change in the migration. Low traffic means fewer users experience forced re-login. 90-minute window allows for testing, monitoring, and rollback if needed.

**Executing engineer**: Maureen
**On-call engineer**: N/A (solo — Maureen monitors)
**Communication channel**: N/A (internal project)

**Pre-deployment preparation** (day before):

| # | Action | Done |
|---|---|---|
| P1 | Verify Google Cloud Console has both old and new OAuth redirect URIs | [ ] |
| P2 | Verify `REDIS_HOST` env var is set in Render backend service | [ ] |
| P3 | Verify IAM JWT secret config matches current JWT secret | [ ] |
| P4 | Verify `iam_users` count matches `users` count (MCM-001 verification) | [ ] |
| P5 | Have the rollback commit ready (old auth re-enabled) as a Git branch | [ ] |

**Step-by-step deployment sequence**:

| Step | Action | Executed by | Est. duration | Success criteria |
|---|---|---|---|---|
| 1 | Capture baseline: confirm backend UP, test login in browser, note current behaviour | Maureen | 3 min | Login works, dashboard loads |
| 2 | Create a Git tag on current production commit: `git tag pre-iam-auth-cutover` | Maureen | 1 min | Tag created |
| 3 | Deploy the auth cutover commit to Render (includes: disabled old SecurityConfig/JwtAuthFilter/TenantFilter, controller AuthContext changes, IAM config enabled for auth) | Maureen | 8–12 min | Render deploy succeeds. Backend starts. Health check UP. Logs show IAM security chain initializing. |
| 4 | Verify IAM is handling auth: check Render logs for `IamAutoConfiguration` and `JwtAuthenticationFilter` bean registration | Maureen | 2 min | IAM beans registered in logs |
| 5 | Test OTP login: request OTP → receive email → enter code → verify JWT issued by IAM | Maureen | 3 min | Login succeeds. JWT contains `tid`, `roles`, `crediUserId` claims. Dashboard loads. |
| 6 | Test Google OAuth login: click "Sign in with Google" → complete flow → verify JWT | Maureen | 3 min | OAuth flow completes. JWT issued. Dashboard loads. |
| 7 | Test token refresh: wait for access token expiry or manually trigger refresh → verify new token issued | Maureen | 3 min | Refresh succeeds. New access token works. |
| 8 | Test logout: click logout → verify cookie cleared → verify re-login required | Maureen | 2 min | Logout works. Session ended. |
| 9 | Test API calls: navigate through app — view lenders, view loans, create a test entity, check dashboard | Maureen | 5 min | All pages load. CRUD operations work. No 401/403 errors. |
| 10 | Test WebSocket: check if real-time notifications still connect (browser dev tools → WS tab) | Maureen | 2 min | WebSocket connects. Or if broken, note for follow-up (non-blocking). |
| 11 | Monitor Render logs for 30 minutes. Watch for repeated 401s, exceptions, or error patterns. | Maureen | 30 min | No new error patterns. Requests succeeding at normal rate. |
| 12 | If another user account exists (test account), log in with that account to verify multi-user auth | Maureen | 3 min | Second user can log in and see their own tenant data |
| 13 | Declare success or decide to rollback | Maureen | 1 min | Decision recorded |

**Abort criteria**:
- If backend fails to start after deploy — rollback immediately (step R1)
- If OTP login fails (step 5) — attempt one more time. If it fails again, rollback.
- If Google OAuth fails (step 6) — check redirect URI config. If fixable in < 10 minutes, fix. Otherwise rollback.
- If API calls return 401/403 for authenticated users (step 9) — rollback.
- If error rate in Render logs exceeds 10 errors/minute during observation (step 11) — rollback.
- If hard stop is reached — rollback.

---

## 5. Rollback Plan

**Rollback trigger**:
- Any auth flow (OTP, Google, refresh) fails after deploy
- Backend fails to start
- API calls fail with 401/403 for authenticated users
- Hard stop reached before step 13

**Rollback decision owner**: Maureen

**Rollback sequence**:

| Step | Action | Executed by | Est. duration | Success criteria |
|---|---|---|---|---|
| R1 | Deploy the rollback branch (old auth re-enabled) via Render "Manual Deploy" OR deploy the `pre-iam-auth-cutover` tag | Maureen | 8–12 min | Backend starts with old security chain. Health check UP. |
| R2 | Verify old auth works: request OTP → login → dashboard loads | Maureen | 3 min | Login succeeds on old flow |
| R3 | Verify API calls work: navigate through app | Maureen | 3 min | All pages load normally |
| R4 | Monitor for 10 minutes | Maureen | 10 min | No errors |

**Data implications of rollback**:
- Users who logged in via IAM during the cutover window received IAM JWTs. These tokens will be **invalid** after rollback (old auth filter doesn't recognize IAM JWT format). Those users will need to re-login — but this is the same experience they had during the cutover.
- IAM `refresh_tokens` table may have new entries from the cutover window. These are harmless — old auth doesn't read from IAM tables.
- No data loss. No domain data (lenders, loans, payments) is affected.

**Has this rollback been tested?**
- [ ] Yes — tested locally on [date]. Result: [outcome]
- [ ] No — untested. Risk accepted because: [reason]

**Rollback must be tested locally before this MCM is approved.** The test: deploy with IAM auth → verify login works → re-enable old auth → redeploy → verify old login works. Both directions.

**Post-rollback actions**:
- Investigate what failed (check Render logs, reproduce locally)
- Fix the issue
- Re-test the full auth flow locally
- Re-attempt deployment in next maintenance window

---

## 6. Monitoring and Detection Plan

**Metrics to monitor during and after deployment**:

| Metric | Baseline value | Alert threshold | Dashboard / tool |
|---|---|---|---|
| Backend health | UP | DOWN for > 30s | Render dashboard service status |
| Deploy log | Clean startup | Any `ERROR` or `FATAL` | Render deploy logs |
| Login success | OTP + Google both work | Either fails | Manual test (steps 5–6) |
| API auth | 200 on authenticated endpoints | 401/403 on any | Manual navigation (step 9) |
| Render log errors | < 2/min baseline | > 10/min | Render logs — filter for ERROR |
| Redis connectivity | Connected | Connection refused / timeout | Render logs — look for Redis exceptions |

**Observation period post-deployment**: 30 minutes active monitoring (step 11). Then periodic checks over the next 24 hours.

**What does success look like?**
All of the following must be true:
- Backend UP and healthy
- OTP login works end-to-end (request → email → verify → JWT → dashboard)
- Google OAuth works end-to-end (click → redirect → callback → JWT → dashboard)
- Token refresh works (old tokens cause re-login; new tokens refresh correctly)
- Logout clears session
- All app pages load for authenticated users
- No new error patterns in Render logs for 30 minutes
- WebSocket connects (or documented as known issue for follow-up)

---

## 7. Communication Plan

**Who is notified before the change window?**

| Audience | Method | When | Message |
|---|---|---|---|
| Active users (if any) | In-app banner or email | 24 hours before | "We're upgrading our authentication system on [date]. You may need to log in again. No action required." |

**Who is notified if the change causes an incident?**

| Audience | Method | Escalation trigger |
|---|---|---|
| Maureen (self) | Render email alerts | Backend DOWN |

Note: If there are active paying customers, consider posting to a status page. For an internal/early-stage product, monitoring Render is sufficient.

---

## 8. Approvals

| Role | Name | Approved | Date |
|---|---|---|---|
| Proposing engineer | Maureen | [ ] | |
| Peer reviewer | (code review on auth cutover PR) | [ ] | Required — Critical risk |

**Approval deadline**: Before deployment window.

**Additional approval requirement for Critical risk**:
This MCM is rated **Critical** because a failure causes complete auth outage for all users. Before execution:
- [ ] All pre-change tests passed (section 3)
- [ ] Rollback tested locally (both directions)
- [ ] Google OAuth redirect URIs verified in Cloud Console
- [ ] Redis confirmed healthy on Render
- [ ] Frontend changes deployed (or frontend can handle both old and new auth endpoints gracefully)

---

## 9. Post-Execution Record

> Complete this section after execution.

**Outcome**: [ ] Succeeded as planned  [ ] Succeeded with deviations  [ ] Rolled back  [ ] Partially executed

**Actual start time**: ___
**Actual end time**: ___
**Actual duration**: ___

**Deviations from plan**: ___

**Issues encountered**: ___

**Follow-up actions**:

| Action | Owner | Due date |
|---|---|---|
| Monitor auth success rate for 48 hours post-cutover | Maureen | +2 days |
| Clean up old refresh_token cookie if frontend still sends it | Maureen | +1 week |
| Rotate JWT secret to new IAM-specific value (after old tokens expire) | Maureen | +2 weeks |
| Set up basic uptime monitoring on login endpoint (e.g., UptimeRobot) | Maureen | +1 week |
| Consider adding Sentry or similar error tracking before Sprint 5 | Maureen | +2 weeks |

**Lessons learned**: _(to be completed post-execution)_
