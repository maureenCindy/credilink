# Dashboard — Manual QA Plan

Run this checklist:
- before any release that touches the dashboard,
- after permission-system changes (new entity, new action, role-editor changes),
- after timezone or locale changes,
- when adding a new KPI tile, event kind, or section.

Backend tests cover the wire contracts (permission gating, timezone-aware summaries). This
plan covers what the wire tests can't: what the user actually sees, where clicks land,
visual states, and cross-portfolio behavior.

---

## Prerequisites — test users

Set these up once and reuse. Each row is a permission shape; use the role editor under
Portfolio Settings → Roles.

| ID | Role | Permissions |
|----|------|-------------|
| **A** | Owner | (default — full access, no portfolio-role row) |
| **B** | STAFF | `tasks:View Own` + `tasks:Create` only |
| **C** | STAFF | none — empty role |
| **D** | STAFF | `repayments:View Schedule` + `tasks:View Own` (no loans permission) |
| **E** | Owner | with **multiple portfolios in different currencies** (e.g. USD + ZAR) |

Most checks below run as A; gating checks call out which user to use.

---

## 1. Page-level

- [ ] First load shows `DashboardSkeleton` (layout-shaped placeholders, **not** a centred spinner)
- [ ] Greeting reads "Good morning/afternoon/evening, {firstName}" matching local hour
- [ ] Tab toggle (Overview / Upcoming) switches content without full reload
- [ ] Browser back after deep-link returns to dashboard with previous tab restored
- [ ] On `/dashboard` with **no portfolios**, the onboarding wizard renders (not the empty dashboard)

## 2. KPI Strip

### Owner (A)
- [ ] All 4 tiles visible: Overdue, Due This Week, Remaining This Month, Maturing This Month
- [ ] Each tile is a real `<button>` — Tab cycles through them, focus ring visible
- [ ] Pressing Enter on focused Overdue tile → `/payments`
- [ ] Pressing Enter on focused Maturing tile → `/loans`
- [ ] Screen reader announces tile content via `aria-label` (e.g. "Overdue: $1,200 across 3 payments. View payments.")
- [ ] URGENT-vs-zero state: when overdueCount = 0, tile color is green not red

### Permission gating
- [ ] **User C** — strip hidden entirely (no dashed-border placeholder either)
- [ ] **User B** (tasks-only) — strip hidden entirely
- [ ] **User D** (repayments only) — 3 money tiles visible, Maturing tile **absent**
- [ ] **DevTools network tab as User C** — `/dashboard/borrower` response has `dueThisWeek: null`, `overdueAmount: null`, `loansMaturingThisMonth: null` (no leaked numbers)

### All Portfolios mode (User A or E)
- [ ] Switch portfolio dropdown to "All Portfolios"
- [ ] Strip is hidden; replaced with dashed-border note: "Pick a portfolio to see money-flow metrics…"
- [ ] Switch back to a single portfolio — strip reappears with that portfolio's currency

## 3. Tasks Card

### Owner (A)
- [ ] Card title reads "My Tasks"
- [ ] Three metric tiles: My tasks, Overdue, Due today (counts match `/tasks` page)
- [ ] Click "My tasks" → `/tasks?filter=mine`, lands on My Tasks pill
- [ ] Click "Overdue" → `/tasks?filter=overdue`, lands on Overdue pill
- [ ] Click "Due today" → `/tasks?filter=mine`
- [ ] Top-3 list shows highest-priority OPEN/IN_PROGRESS tasks
- [ ] Click a task row → `/tasks/{id}` loads that task's detail
- [ ] URGENT priority badge is red; HIGH is **orange** (visually distinct)

### Permission gating
- [ ] **User C** — Tasks card hidden entirely
- [ ] **User B** — card visible with personal counts only

### Loading / error states
- [ ] Throttle network in DevTools, hard-refresh — card shows skeleton rows (3 placeholder lines)
- [ ] Block `/tasks/summary` (DevTools → Block request URL) — card shows "Couldn't load your tasks. Try again"
- [ ] Click "Try again" — refetches both summary and my-tasks queries

## 4. Recent Activity

### Owner (A)
- [ ] Card title reads "Your Recent Activity"
- [ ] Up to 4 entries shown
- [ ] **No Mine/All toggle** — always personal scope
- [ ] Each entry: icon (CREATE → green Plus, APPROVE → blue check, etc.), description, relative time ("5 minutes ago")
- [ ] "View all" link → `/audit-logs` (only visible if user has `auditlogs:View`)
- [ ] After performing an action elsewhere (e.g. record payment), refresh dashboard — new entry appears at top

### Empty state
- [ ] Brand-new user with no actions sees "Nothing here yet" + helpful copy
- [ ] User C (no permissions) — Recent Activity is still visible (your own actions are always yours)

### Loading / error
- [ ] Throttle network — skeleton rows render
- [ ] Block `/dashboard/borrower` — error message + Try again button

## 5. Quick Create

### Owner (A)
- [ ] Card title reads "Quick Create"
- [ ] Three actions: New Loan, Add Lender, New Task
- [ ] Click "New Loan" → `/loans/new`
- [ ] Click "Add Lender" → `/lenders/new`
- [ ] Click "New Task" → `/tasks?new=1`, modal opens automatically
- [ ] After modal opens, the URL strips `?new=1` (refresh shouldn't reopen modal, back-button shouldn't toggle modal state)

### Permission gating
- [ ] **User C** — panel hidden entirely
- [ ] **User B** (tasks:Create only) — only "New Task" visible
- [ ] **User D** — only "New Task" + (no others, since D has neither loans:Create nor lenders:Create)

### Edge case
- [ ] Manually navigate to `/tasks?new=1` as User C (no tasks:Create) — modal does **not** open (gracefully ignored)

## 6. Upcoming Timeline

### Owner (A) — switch to Upcoming tab
- [ ] Events grouped under: Overdue / Today / Tomorrow / This week / Next week
- [ ] Empty groups don't render — only sections with content
- [ ] Each row is a real `<button>` (Tab cycles through, focus visible)
- [ ] **TASK** row: purple icon, click → `/tasks/{taskId}`
- [ ] **LOAN_MATURITY** row: blue icon, click → `/loans/{loanId}`, label reads "Loan {code} matures"
- [ ] **REPAYMENT** row: amber icon, click → `/loans/{loanId}`, label reads "Loan {code} payment", subtitle includes amount + currency
- [ ] Overdue rows show "Overdue · {date}" in red
- [ ] Empty state ("Nothing on the horizon") renders only when zero events ship

### Permission gating
- [ ] **User D** (repayments + tasks, no loans) — sees TASK + REPAYMENT rows; no LOAN_MATURITY rows
- [ ] **User B** (tasks-only) — sees only TASK rows
- [ ] **User C** — sees "Nothing on the horizon" (or no card at all if empty)
- [ ] **DevTools as User B** — `/dashboard/borrower` response has no LOAN_MATURITY or REPAYMENT entries in `upcomingEvents`

### Window edges
- [ ] Create a task with `dueDate = today+15` — should **not** appear (forward window cap)
- [ ] Create an overdue task `dueDate = today-30` — **should** appear under Overdue (backward unbounded)
- [ ] Repayment due tomorrow appears under "Tomorrow"; due in 8 days appears under "Next week"

## 7. Timezone correctness

Test with portfolio TZ at least 6h offset from your browser's TZ — easiest setup:
1. In Portfolio Settings → General, set `timezone` to `Pacific/Auckland` (or any TZ where it's already "tomorrow" relative to your browser).
2. Trigger the test near your browser's late-evening local time.

- [ ] "Due today" count matches the portfolio's local day, not browser's
- [ ] Tasks with `dueDate` set to **portfolio's tomorrow** appear under the "Today" group when browser is still on the previous day
- [ ] No tasks falsely flagged Overdue because the browser thinks "today" is later than the portfolio's "today"
- [ ] DevTools: `myDueToday` field on `/tasks/summary` matches the portfolio TZ's calendar day

## 8. Multi-portfolio (User E)

- [ ] Switch between two portfolios with different currencies via PortfolioSwitcher
- [ ] KPI strip values render in the **active portfolio's** currency (no `$` for ZAR portfolios)
- [ ] Tasks card refreshes (counts shift per portfolio scope)
- [ ] Upcoming events shift per portfolio
- [ ] **No full-page skeleton flash** during switch — `placeholderData: keepPreviousData` keeps the previous payload visible (look for layout staying intact, just data swapping)
- [ ] `localStorage` persists `activePortfolioId` across browser refreshes
- [ ] Manually delete the persisted `activePortfolioId` from localStorage and refresh — store auto-selects when only one portfolio exists, or shows All Portfolios

## 9. Accessibility spot-checks

- [ ] Tab from page top reaches every actionable surface: portfolio switcher, role switcher (if Owner), tabs, KPI tiles, task tiles, task rows, activity rows, Quick Create items, upcoming rows
- [ ] Focus ring is visible on every focused element (not just hover)
- [ ] Screen reader announces:
  - KPI tile via `aria-label` (e.g. "Overdue: $1,200 across 3 payments")
  - Tasks card title and counts
  - Activity list as a list (not div soup)
  - Upcoming sections by their label ("Overdue", "Today", etc.)
- [ ] Page is usable at 200% zoom — no clipped text, no horizontal scroll on the main column

---

## Smoke test (5-minute path)

For quick re-verification after small changes:

1. Load dashboard as Owner — all sections render with data, no console errors.
2. Click each KPI tile — correct destination.
3. Click each Quick Create item — `/loans/new`, `/lenders/new`, `/tasks?new=1` (modal opens).
4. Switch to Upcoming tab — events grouped under expected day labels.
5. Switch portfolio in PortfolioSwitcher — data updates, no layout flash.
6. Open DevTools → Network tab → reload — confirm `/dashboard/borrower` returns nullable
   permission-gated fields when caller lacks visibility (re-test as User C if recently added
   a metric).

---

## Notes on coverage

- **Wire contracts** (permission gating, timezone) are pinned by `BorrowerDashboardPermissionTest`
  and `TaskServiceSummaryTest` — manual QA confirms the UI consumes them correctly.
- **Frontend rendering** has no automated test coverage. Any change to the dashboard's React
  components (skeletons, empty states, click handlers, ARIA) needs a manual pass through the
  affected sections.
- **Cross-tenant isolation** is not in scope here; covered by the IAM filter chain and
  tenant-scoped repository queries elsewhere.
