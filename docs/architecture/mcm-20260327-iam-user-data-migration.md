# MCM: Migrate existing users, roles, and permissions to IAM plugin tables

**MCM ID**: MCM-20260327-001
**Date created**: 2026-03-27
**Proposed by**: Maureen — Engineering
**System / service**: RepayIntel Backend — PostgreSQL (users, iam_users, iam_roles, iam_user_roles tables)
**Environment**: Production (Render)
**Risk level**: High
**Status**: Draft

---

## 1. Change Summary

**What is changing**:
Three Flyway migrations (V200, V201, V202) will run against the production PostgreSQL database. They will:

1. **V200**: Copy every row from `users` into `iam_users`, setting `external_id = users.id::text` as the link. IAM users get empty `password_hash` (passwordless OTP auth doesn't need one). The `iam_users` table is created by the IAM plugin's own Flyway migrations (V1–V19) which will have already run when the backend starts with the IAM starter dependency.
2. **V201**: Create three IAM roles per tenant (`OWNER`, `STAFF`, `LENDER`) in `iam_roles`.
3. **V202**: Assign each IAM user to the correct role in `iam_user_roles`, based on the RepayIntel `users.role` column.

After these migrations, every existing user will have a corresponding IAM user record. The `RepayIntelResourceSeeder` (application startup) will also register domain resources (lenders, loans, tasks, etc.) and their actions in IAM's `iam_resources` and `iam_actions` tables.

**Current state**: IAM tables exist (created by plugin migrations V1–V19) but are empty. Auth still runs through RepayIntel's own `JwtAuthFilter` and `SecurityConfig`. No runtime dependency on IAM tables yet.

**Target state**: IAM tables populated with all existing users, roles, and resource definitions. Old auth still active — this migration is data-only, no behaviour change.

**Why this change is needed**:
Prerequisite for Sprint 4 (auth cutover). IAM's auth endpoints need users in `iam_users` to authenticate against. Without this data, switching to IAM auth would lock out every user.

Reference: [IAM Migration Implementation Guide](./iam-migration-implementation.md), Sprint 3.

**Type of change**:
- [x] Database data migration / backfill
- [x] Configuration change (resource seeder runs at startup)

---

## 2. Blast Radius

**Who is affected if this change fails?**

| Dimension | Impact |
|---|---|
| Users / tenants affected | All tenants — shared database, single PostgreSQL instance on Render |
| Transactions / requests affected | None during migration (INSERT-only, no locks on existing tables). Risk is on startup if Flyway fails mid-migration — backend won't start. |
| Downstream systems affected | None — frontend is on Vercel and doesn't touch IAM tables. No other services depend on `iam_*` tables yet. |
| Geographic scope | Global — single Render instance |
| Business impact | **If Flyway fails mid-migration**: backend won't start → full API outage until fixed. **If migration succeeds with wrong data**: no immediate impact (old auth is still active), but Sprint 4 will fail when users can't authenticate via IAM. |

**Is the impact immediate or delayed?**
Immediate if Flyway fails — backend container won't start, Render health check fails, service stays down. Delayed if data is wrong — discovered during Sprint 4 auth cutover testing.

**Is this change reversible?**
- [x] Fully reversible — fast (2–15 minutes)

The migrations only INSERT into IAM tables. Rollback is: delete the inserted rows and remove the Flyway version entries. No existing RepayIntel tables are modified.

---

## 3. Pre-Change Verification

**Testing completed**:

| Test type | Environment | Result | Date |
|---|---|---|---|
| Flyway migration dry run (V200–V202) | Local Docker PostgreSQL | [Pending] | |
| Verify IAM plugin migrations (V1–V19) run without conflict against RepayIntel (V1–V50) | Local Docker PostgreSQL | [Pending] | |
| Verify `iam_users` records match `users` (count, email, tenant_id) | Local | [Pending] | |
| Verify `iam_user_roles` assignments match `users.role` | Local | [Pending] | |
| ResourceSeeder creates expected resources on startup | Local | [Pending] | |
| Rollback test: DELETE from IAM tables, remove Flyway history entries | Local | [Pending] | |
| Backend starts and serves requests normally after migration | Local | [Pending] | |

**Known gaps in testing**:
- Production database may have data edge cases not present locally (NULL emails from early signups, deactivated tenants, orphan users). V200 should use `WHERE email IS NOT NULL AND tenant_id IS NOT NULL` guards.
- Production row counts are unknown. If there are thousands of users, the INSERT may take longer than expected — but INSERT-only operations don't lock existing tables, so this should not affect uptime.
- IAM plugin Flyway migrations use `V1__` through `V19__` numbering. RepayIntel uses `V1__` through `V50__`. These are in separate Flyway locations (`classpath:db/migration` vs IAM's internal location). Must verify Flyway treats them as separate migration histories or resolves conflicts. If conflicts exist, IAM migrations may need to be baselined.

**Dependencies confirmed**:
- [ ] IAM starter dependency added and building locally (Sprint 1 prerequisite)
- [ ] IAM plugin Flyway migrations run successfully alongside RepayIntel's
- [ ] Redis provisioned on Render (IAM requires it for permission caching)
- [ ] All SPI extension beans tested locally (Sprint 2 prerequisite)
- [ ] Render deployment tested with IAM plugin enabled (Sprint 1 exit criteria)

---

## 4. Deployment Plan

**Deployment window**:
- Start: [TBD — low traffic period, ideally weekend or early morning SAST]
- End (hard stop): Start + 60 minutes
- Rationale: Migrations are INSERT-only and should complete in seconds. The 60-minute window accounts for Render cold start, Flyway execution, and verification. Low traffic minimizes impact if the backend fails to start.

**Executing engineer**: Maureen
**On-call engineer**: N/A (solo team — Maureen monitors)
**Communication channel**: N/A (internal project)

**Step-by-step deployment sequence**:

| Step | Action | Executed by | Est. duration | Success criteria |
|---|---|---|---|---|
| 1 | Take note of current production state: open Render dashboard, confirm backend is healthy. Record current user count: `SELECT COUNT(*) FROM users` via Render's database shell. | Maureen | 3 min | Health check UP, user count recorded |
| 2 | Ensure Redis service is running on Render (provisioned in Sprint 1) | Maureen | 1 min | Redis service status: healthy |
| 3 | Commit migrations V200–V202 to `main` branch (or deploy specific commit via Render "Manual Deploy") | Maureen | 1 min | Commit pushed / deploy triggered |
| 4 | Watch Render deploy logs: Flyway should show `Migrating schema "public" to version 200`, `201`, `202` | Maureen | 5–10 min | All three migrations show "Successfully applied". No errors in logs. Backend starts and health check returns UP. |
| 5 | Verify user migration via DB shell: `SELECT COUNT(*) FROM iam_users` — should match user count from step 1 | Maureen | 2 min | Counts match |
| 6 | Verify role assignment: `SELECT u.email, r.name FROM iam_user_roles ur JOIN iam_users u ON u.id = ur.user_id JOIN iam_roles r ON r.id = ur.role_id LIMIT 10` | Maureen | 2 min | Users have expected roles |
| 7 | Verify resource seeder ran: `SELECT code, display_name FROM iam_resources ORDER BY code` | Maureen | 2 min | Resources listed: analytics, auditlogs, lenders, loans, payments, repayments, reports, tasks |
| 8 | Smoke test: log in via the existing auth flow (OTP or Google). Confirm normal app behaviour. | Maureen | 3 min | Login succeeds. Dashboard loads. Lenders/loans visible. |
| 9 | Verify old auth still works — IAM is not yet handling auth, so everything should be identical to before | Maureen | 2 min | No changes in user-facing behaviour |
| 10 | Monitor Render logs for 15 minutes. Check for any repeated errors or exceptions. | Maureen | 15 min | No errors beyond normal baseline |

**Abort criteria**:
- If Flyway fails on any migration (V200, V201, or V202) — backend won't start. Proceed to rollback immediately.
- If backend starts but health check fails within 5 minutes — check logs, assess whether IAM plugin startup is the cause.
- If user count in `iam_users` doesn't match `users` — investigate before proceeding. Do NOT proceed to Sprint 4.

---

## 5. Rollback Plan

**Rollback trigger**:
- Flyway migration fails (backend won't start)
- Backend starts but exhibits errors not present before deployment
- Data verification (steps 5–7) shows incorrect results

**Rollback decision owner**: Maureen

**Rollback sequence**:

| Step | Action | Executed by | Est. duration | Success criteria |
|---|---|---|---|---|
| R1 | If backend is down: revert to previous commit via Render "Manual Deploy" → select the last known good commit | Maureen | 5–8 min | Backend starts, health check UP |
| R2 | If backend is up but data is wrong: connect to Render DB shell and clean up IAM data | Maureen | 5 min | See SQL below |
| R3 | Remove Flyway history for failed migrations: `DELETE FROM flyway_schema_history WHERE version IN ('200', '201', '202')` | Maureen | 1 min | Flyway entries removed |
| R4 | Verify backend is serving normally: test login, check dashboard | Maureen | 3 min | Normal operation confirmed |

**Rollback SQL (R2)**:
```sql
-- Remove user-role assignments
DELETE FROM iam_user_roles WHERE role_id IN (
    SELECT id FROM iam_roles WHERE name IN ('OWNER', 'STAFF', 'LENDER')
);

-- Remove roles created by our migration
DELETE FROM iam_roles WHERE name IN ('OWNER', 'STAFF', 'LENDER') AND is_system = true;

-- Remove migrated users (only those with external_id linking back to RepayIntel)
DELETE FROM iam_users WHERE external_id IS NOT NULL;

-- Remove Flyway migration history
DELETE FROM flyway_schema_history WHERE version IN ('200', '201', '202');
```

**Data implications of rollback**:
No data loss. The migration only INSERTs into IAM tables — RepayIntel's `users`, `staff_groups`, and all domain tables are untouched. Rolling back removes only the IAM copies. Old auth continues to work as before.

**Has this rollback been tested?**
- [ ] Yes — tested locally on [date]. Result: [outcome]
- [ ] No — untested. Risk accepted because: rollback is DELETE-only on new tables, low complexity.

**Post-rollback actions**:
- Investigate why the migration failed (check Flyway logs, SQL syntax, data edge cases)
- Fix the migration script
- Re-test locally
- Re-attempt deployment

---

## 6. Monitoring and Detection Plan

**Metrics to monitor during and after deployment**:

| Metric | Baseline value | Alert threshold | Dashboard / tool |
|---|---|---|---|
| Backend health check | UP | DOWN for > 30 seconds | Render dashboard — service status |
| Render deploy logs | Clean startup, no exceptions | Any `ERROR` or `FATAL` log line during startup | Render dashboard — deploy logs |
| Flyway migration status | V50 (current latest) | Migration failure (non-zero exit) | Deploy log: "Successfully applied" vs error |
| Login success | Users can log in | Login fails | Manual smoke test (step 8) |
| API response | 200 on `/actuator/health` | Non-200 | `curl https://api.repayintel.com/actuator/health` |

**Observation period post-deployment**: 15 minutes monitoring Render logs after successful deploy.

**What does success look like?**
All of the following must be true:
- Backend is UP and healthy on Render
- `SELECT COUNT(*) FROM iam_users` matches `SELECT COUNT(*) FROM users`
- `SELECT COUNT(*) FROM iam_user_roles` matches `SELECT COUNT(*) FROM users WHERE role IS NOT NULL`
- `SELECT COUNT(*) FROM iam_resources` shows 8 registered resources
- Existing login flow works identically to before
- No new error patterns in Render logs for 15 minutes post-deploy

---

## 7. Communication Plan

**Who is notified before the change window?**

| Audience | Method | When | Message |
|---|---|---|---|
| N/A — internal project, no external users affected by this data-only migration | | | |

**Who is notified if the change causes an incident?**

| Audience | Method | Escalation trigger |
|---|---|---|
| Maureen (self) | Render email alerts | Backend health check fails |

Note: This is a data-only migration with no user-facing behaviour change. If the backend goes down due to a Flyway failure, the fix is to rollback and redeploy — standard procedure for any failed Render deploy.

---

## 8. Approvals

| Role | Name | Approved | Date |
|---|---|---|---|
| Proposing engineer | Maureen | [ ] | |
| Peer reviewer | (code review on migration SQL) | [ ] | |

**Approval deadline**: Before Sprint 4 begins.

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
| Record actual production user count migrated for Sprint 4 reference | Maureen | Day of execution |
| Verify StaffGroup → IAM Group migration if StaffGroupMigrator runs | Maureen | Day of execution |
| Update deployment docs with Redis requirement | Maureen | Within 3 days |

**Lessons learned**: _(to be completed post-execution)_
