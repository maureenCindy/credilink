# Dashboard Redesign — Calendar View + Metrics

**Date:** 2026-03-19
**Status:** Planned

---

## Overview

Add a shared calendar view to both the **Staff Dashboard** and **Owner Dashboard**, giving all users a temporal picture of tasks, repayments, maturities, and overdue alerts.

- **Staff Dashboard** → becomes calendar-centric (metrics bar + calendar + activity feed)
- **Owner Dashboard** → adds a Calendar tab alongside the existing Metrics tab

The calendar component is shared — the only difference is data scoping:

| Role | Scope |
|------|-------|
| Staff | Own tasks + group tasks, own loans only |
| Owner | All tasks, all loans, all repayments tenant-wide |

---

## Owner Dashboard — Tab Layout

The owner dashboard gains a `[Metrics]` / `[Calendar]` tab toggle. The existing dashboard content becomes the Metrics tab (default). Calendar is the second tab.

```
┌──────────────────────────────────────────────────────────────┐
│  Dashboard                                                    │
│  [Metrics]  [Calendar]                          < Mar 2026 > │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  (active tab content here)                                   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

- **Metrics tab** (default): Existing KPIs, charts, health score — unchanged
- **Calendar tab**: Full calendar view (same component as staff) with tenant-wide data, plus a Today's Focus summary
- Tab state synced to URL: `?tab=calendar` so it's bookmarkable
- Owner calendar does NOT show the staff metrics bar (Open/In Progress/etc.) — those are staff-specific. Instead it shows a compact summary strip: total events today, overdue alerts count, upcoming maturities count

---

## Staff Dashboard — Calendar-Centric Layout

Complete redesign from the current list-based view to a calendar-first layout.

```
┌──────────────────────────────────────────────────────────────┐
│  METRICS BAR  (12 cols)                                      │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐     │
│  │ Open │ │In Prg│ │Overdu│ │Due   │ │Complt│ │Claims│     │
│  │  12  │ │   5  │ │   3  │ │ Soon │ │ This │ │ Avail│     │
│  │      │ │      │ │  🔴  │ │  7   │ │ Wk 8 │ │   4  │     │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘     │
├──────────────────────────────────────────────────────────────┤
│  CALENDAR VIEW  (12 cols, full width)                        │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ [1W] [1M] [Q1] [Q2] [Q3] [Q4]          < Mar 2026 >   │ │
│  ├─────┬─────┬─────┬─────┬─────┬─────┬─────┤              │ │
│  │ Mon │ Tue │ Wed │ Thu │ Fri │ Sat │ Sun │              │ │
│  ├─────┼─────┼─────┼─────┼─────┼─────┼─────┤              │ │
│  │     │     │  1  │  2  │  3  │  4  │  5  │              │ │
│  │     │     │     │ ●●  │ ●   │     │     │              │ │
│  ├─────┼─────┼─────┼─────┼─────┼─────┼─────┤              │ │
│  │  6  │  7  │  8  │  9  │ 10  │ 11  │ 12  │              │ │
│  │ ●●● │ ●   │     │ ●●  │     │     │     │              │ │
│  │ 🔴  │     │     │ 💰  │     │     │     │              │ │
│  └─────┴─────┴─────┴─────┴─────┴─────┴─────┘              │ │
├──────────────────────────────────────────────────────────────┤
│  BOTTOM ROW  (12 cols = 8 + 4)                               │
│  ┌────────────────────────────┐ ┌──────────────────────┐     │
│  │  RECENT ACTIVITY           │ │  TODAY'S FOCUS        │     │
│  │  • Completed: Review doc.. │ │  3 tasks due          │     │
│  │  • Claimed: Collect pay..  │ │  1 overdue (!)        │     │
│  │  • Assigned: Follow up..   │ │  2 repayments due     │     │
│  │  • Comment on: KYC veri..  │ │  1 loan maturing      │     │
│  └────────────────────────────┘ └──────────────────────┘     │
└──────────────────────────────────────────────────────────────┘
```

---

## Section Details

### 1. Staff Metrics Bar

A compact horizontal strip — not large cards. Dense information at a glance without eating vertical space. The calendar is the star; metrics are context.

| Metric | Source | Notes |
|--------|--------|-------|
| Open | Task count (status = OPEN) | User-assigned + group-assigned |
| In Progress | Task count (status = IN_PROGRESS) | |
| Overdue | Tasks past due date | Red accent, most important signal |
| Due Soon | Tasks due within next 7 days | |
| Completed This Week | Tasks completed in current week | Momentum indicator |
| Claimable | Group-assigned tasks user can claim | Shows available work |

Design:
- Single row of 6 compact metric tiles
- Overdue tile uses red background/border to draw attention
- Clicking any metric filters the calendar to show only those items

### 2. Owner Calendar Summary Strip

When the owner views the Calendar tab, a different compact strip appears (not the staff metrics):

| Metric | Source | Notes |
|--------|--------|-------|
| Events Today | Calendar events on today's date | Quick density read |
| Overdue Alerts | OVERDUE_ALERT count | Red accent |
| Maturities This Month | MATURITY events in current month | Green accent |
| Repayments Due This Week | REPAYMENT events next 7 days | Amber accent |

### 3. Calendar View (Shared Component)

The centrepiece. Full 12-column width. Shared between staff and owner — only the data scope differs.

#### View Modes

| Mode | Grid | Best For |
|------|------|----------|
| **1 Week** (default) | 7 columns, tasks as cards | Daily planning, seeing detail |
| **1 Month** | 7×5 grid, dot indicators | Monthly overview |
| **Q1** (Jan–Mar) | 3 mini-months, heatmap cells | Quarterly patterns |
| **Q2** (Apr–Jun) | 3 mini-months, heatmap cells | |
| **Q3** (Jul–Sep) | 3 mini-months, heatmap cells | |
| **Q4** (Oct–Dec) | 3 mini-months, heatmap cells | |

Business year starts January by default (configurable later via tenant settings).

#### Week View (Default)

Each day is a full column showing event cards stacked vertically:

```
┌─────────────────────────────────────────────────────────────┐
│  Mon 17          Tue 18          Wed 19 (today)   Thu 20    │
│ ┌─────────┐   ┌─────────┐     ┌─────────┐                  │
│ │📄 Review │   │💰 Collect│     │📄 Upload │                  │
│ │ KYC docs │   │ R2,500  │     │ ID copy  │                  │
│ │ HIGH  🔴│   │ Loan-042│     │ MED      │                  │
│ └─────────┘   └─────────┘     └─────────┘                  │
│ ┌─────────┐                   ┌─────────┐                  │
│ │🔧 Follow │                   │📅 Loan-038                  │
│ │ up call  │                   │ matures   │                  │
│ │ LOW      │                   │ R50,000  │                  │
│ └─────────┘                   └─────────┘                  │
│                               ┌─────────┐                  │
│                               │⚠️ Loan-042                  │
│                               │ 3d overdue│                  │
│                               │ R2,500   │                  │
│                               └─────────┘                  │
└─────────────────────────────────────────────────────────────┘
```

Card anatomy:
- Category icon: 📄 document task, 💰 repayment due, 🔧 custom task, 📅 maturity, ⚠️ overdue alert
- Title (truncated to 1 line)
- Subtitle: loan code, amount, or "Xd overdue" for alerts
- Priority pill (LOW/MED/HIGH/URGENT) for tasks; severity for alerts
- Red left border or glow if overdue
- Click → navigates to task detail, loan detail, or payment page depending on type

#### Month View

Traditional calendar grid. Days show coloured dot indicators:

- **Blue dot** — document task
- **Amber dot** — repayment due
- **Purple dot** — custom task
- **Green dot** — loan maturity date
- **Red dot with ring** — overdue alert (persists daily until resolved)
- **Count badge** (e.g., "5") if >3 items on a day
- **Background tint** by load: empty = white, 1–2 = light blue, 3–4 = medium, 5+ = darker

Click a day → popover showing that day's events with quick-action links.

Today is highlighted with a ring/border accent.

#### Quarter View

Compact heatmap inspired by GitHub's contribution graph:

```
┌─────────────────────────────────────────────────────────────┐
│  Q1 2026                                                     │
│                                                              │
│  January                                                     │
│  ░░░░░██░░░░░██░░░░░██░░░░░██░░░  (Mon-Sun columns)        │
│                                                              │
│  February                                                    │
│  ░░░██░░░░░██░░░░░░░░░░░██░░░░░                             │
│                                                              │
│  March                                                       │
│  ░░░░░██░░░░░██░░░░█████░░░░░░░                             │
│                                                              │
│  Legend: ░ empty  █ 1-2 items  ██ 3-4  ███ 5+               │
└─────────────────────────────────────────────────────────────┘
```

Each small cell is a day. Hover shows tooltip with count + date. Click navigates to that day's week view.

#### Navigation

- Left/right arrows to move forward/back by the current view unit
- "Today" button to snap back to current date
- View mode selector: `[1W] [1M] [Q1] [Q2] [Q3] [Q4]`
- URL-synced: `?view=month&date=2026-03` for shareability

### 4. Bottom Row (Staff Only)

Split into two cards below the calendar:

#### Recent Activity (8 cols)

A chronological feed of the user's actions (last 7 days):

- "Completed **Review KYC documents** for Loan-042" — 2h ago
- "Claimed **Collect payment** from group queue" — 5h ago
- "Commented on **Follow up call**" — yesterday
- "Was assigned **Upload ID copy**" — 2 days ago

Each entry: action icon, description with bold entity name, relative timestamp. Sourced from audit log filtered to current user.

#### Today's Focus (4 cols)

A tight priority summary for right now:

- **X tasks due today** (with breakdown by priority)
- **X overdue** (red, with oldest overdue age)
- **X repayments expected** (with total amount)
- **X loans maturing soon**
- **X claimable tasks** (group queue)

Acts as a "start your day here" anchor. Clicking any line filters the calendar.

---

## Data Model

### New Backend Endpoint

```
GET /api/v1/dashboard/calendar?start=2026-03-01&end=2026-03-31
```

Single endpoint used by both roles. The backend scopes data based on the caller's role:

| Role | Task Scope | Loan/Repayment Scope |
|------|-----------|---------------------|
| OWNER | All tasks in tenant | All loans and repayments in tenant |
| STAFF | User-assigned + group-assigned tasks | Loans created by user |

#### Event Types

| Type | Source | Icon | Example |
|------|--------|------|---------|
| `TASK` | Tasks with due dates | 📄🔧 (by category) | "Upload KYC docs" due Mar 25 |
| `REPAYMENT` | Repayment schedule entries due | 💰 | "R2,500 due — Loan-042" |
| `MATURITY` | Loans with maturity date in range | 📅 | "Loan-038 matures" |
| `OVERDUE_ALERT` | Repayments past due (persists daily) | ⚠️ | "Loan-042 payment 3d overdue" |

- **TASK** — tasks with a `dueDate` in the requested range. Staff sees own + group tasks; owner sees all.
- **REPAYMENT** — repayment schedule entries (status PENDING) due within the range.
- **MATURITY** — loans whose `maturityDate` falls within the range (non-CLOSED). Surfaces renewal/collection preparation needs.
- **OVERDUE_ALERT** — repayments past their due date that are still unpaid (status PENDING/OVERDUE/PARTIAL). These appear on **today's date** (not the original due date) as a persistent daily reminder until resolved, with an `alertAge` field showing how many days overdue.

```kotlin
data class CalendarResponse(
    val events: Map<String, List<CalendarEvent>>  // date string → events
)

data class CalendarEvent(
    val id: String,
    val date: String,                    // ISO date (YYYY-MM-DD)
    val type: String,                    // "TASK" | "REPAYMENT" | "MATURITY" | "OVERDUE_ALERT"
    val title: String,
    val category: String?,               // DOCUMENT | REPAYMENT | CUSTOM (tasks only)
    val priority: String?,               // LOW | MEDIUM | HIGH | URGENT (tasks only)
    val status: String,
    val loanCode: String?,
    val amount: BigDecimal?,             // repayment/maturity amount
    val currency: String?,               // currency code
    val isOverdue: Boolean,
    val alertAge: Int?                   // days overdue (OVERDUE_ALERT only)
)
```

**TypeScript equivalent:**

```typescript
type CalendarEventType = 'TASK' | 'REPAYMENT' | 'MATURITY' | 'OVERDUE_ALERT'

interface CalendarEvent {
  id: string
  date: string
  type: CalendarEventType
  title: string
  category?: 'DOCUMENT' | 'REPAYMENT' | 'CUSTOM'
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  status: string
  loanCode?: string
  amount?: number
  currency?: string
  isOverdue: boolean
  alertAge?: number               // days overdue (OVERDUE_ALERT only)
}

type CalendarResponse = Record<string, CalendarEvent[]>
```

### Existing Endpoints (Unchanged)

```
GET /api/v1/dashboard/staff     — staff metrics (task counts, repayment summary)
GET /api/v1/dashboard/admin     — owner metrics (KPIs, charts, health score)
```

Both remain unchanged. The calendar is an additive feature.

### Recent Activity Source

```
GET /api/v1/audit-logs?userId={currentUser}&limit=10
```

Existing audit log endpoint, filtered to current user's actions. May need a lightweight variant if the current response is too heavy.

---

## Technical Approach

### No External Calendar Library

Build a custom grid using CSS Grid + Tailwind. Reasons:
- FullCalendar and similar are heavy (~40KB+) and hard to style with shadcn/Tailwind
- A month grid is just a 7-column CSS grid — simple to build
- Full control over cell rendering, interactions, and theming
- Matches the existing design system

### Dependencies (Already in Project)

- **date-fns** — date arithmetic, week/month boundaries, quarter calculations
- **lucide-react** — calendar and category icons
- **Tailwind CSS** — grid layout, responsive design
- **TanStack Query** — data fetching with caching per date range

### State Management

- View mode and current date stored in URL search params
- Calendar data cached per date range (TanStack Query key includes start/end)
- Staff metrics from existing `useStaffDashboard()` hook
- Owner metrics from existing `useAdminDashboard()` hook

---

## File Structure

```
frontend/src/pages/dashboard/
├── StaffDashboardPage.tsx                 # Redesigned staff page (metrics + calendar + activity)
├── AdminDashboardPage.tsx                 # Updated: adds [Metrics] / [Calendar] tab toggle
├── components/
│   ├── calendar/                          # SHARED calendar components (used by both dashboards)
│   │   ├── DashboardCalendar.tsx          # Calendar container (view switching, data fetching)
│   │   ├── CalendarWeekView.tsx           # 7-column card layout
│   │   ├── CalendarMonthView.tsx          # 7×5 grid with dot indicators
│   │   ├── CalendarQuarterView.tsx        # 3-month heatmap
│   │   ├── CalendarDayPopover.tsx         # Day click popover (month/quarter)
│   │   ├── CalendarEventCard.tsx          # Task/repayment/maturity/alert card (week view)
│   │   └── CalendarNavigation.tsx         # View mode selector + prev/next + today
│   ├── staff/
│   │   ├── StaffMetricsBar.tsx            # Compact 6-metric strip (staff only)
│   │   ├── RecentActivityFeed.tsx         # Audit log timeline (staff only)
│   │   └── TodaysFocus.tsx               # Priority summary card
│   ├── admin/
│   │   ├── OwnerCalendarSummary.tsx       # Compact summary strip (owner calendar tab)
│   │   └── ...existing admin components
```

```
backend/src/main/kotlin/com/credilink/
├── controller/DashboardController.kt     # Add GET /calendar endpoint (both roles)
├── service/DashboardService.kt           # Add getCalendarEvents() with role-based scoping
├── dto/response/DashboardResponse.kt     # Add CalendarResponse, CalendarEvent DTOs
```

---

## Implementation Phases

### Phase 1: Backend — Calendar Data Endpoint
- Add `CalendarEvent` and `CalendarResponse` DTOs
- Add `getCalendarEvents(tenantId, role, userId?, groupIds?, start, end)` to DashboardService
  - **TASK events**: Query tasks with due dates in range (scoped by role)
  - **REPAYMENT events**: Query repayment schedules due in range (status PENDING)
  - **MATURITY events**: Query loans with maturity date in range (non-CLOSED)
  - **OVERDUE_ALERT events**: Query overdue repayments (past due, unpaid), pinned to today with `alertAge`
  - Map all to `CalendarEvent`, group by date
- Add `GET /dashboard/calendar` endpoint (accessible by both OWNER and STAFF roles)
- Add `useCalendarEvents(start, end)` hook in frontend

### Phase 2: Frontend — Calendar Grid Components
- Build `CalendarMonthView` — 7-column CSS grid, day cells, dot indicators
- Build `CalendarWeekView` — 7 columns with stacked event cards
- Build `CalendarEventCard` — task/repayment/maturity/alert card with icon, priority, overdue state
- Build `CalendarNavigation` — view mode selector, prev/next, today button
- Build `DashboardCalendar` — shared container that switches between views

### Phase 3: Frontend — Quarter View
- Build `CalendarQuarterView` — 3 mini-month heatmap grids
- Colour intensity based on event count per day
- Hover tooltip, click to navigate to week view

### Phase 4: Frontend — Staff Dashboard Assembly
- Build `StaffMetricsBar` — 6 compact metric tiles from existing dashboard data
- Build `RecentActivityFeed` — audit log timeline for current user
- Build `TodaysFocus` — priority summary card
- Redesign `StaffDashboardPage` with new layout

### Phase 5: Frontend — Owner Dashboard Calendar Tab
- Add `[Metrics]` / `[Calendar]` tab toggle to `AdminDashboardPage`
- Build `OwnerCalendarSummary` — compact strip for owner context
- Wire Calendar tab to shared `DashboardCalendar` with tenant-wide scope
- Tab state synced to URL (`?tab=calendar`)

### Phase 6: Polish
- URL-synced view state (`?view=month&date=2026-03`)
- Wire metrics bar clicks to calendar filters
- Animations, transitions, responsive behaviour
- Dark mode verification

---

## Design Tokens

| Element | Light Mode | Dark Mode |
|---------|-----------|-----------|
| Today highlight | `ring-2 ring-primary` | `ring-2 ring-primary` |
| Overdue card border | `border-l-4 border-red-500` | `border-l-4 border-red-400` |
| Document dot | `bg-blue-500` | `bg-blue-400` |
| Repayment dot | `bg-amber-500` | `bg-amber-400` |
| Custom task dot | `bg-purple-500` | `bg-purple-400` |
| Maturity dot | `bg-green-500` | `bg-green-400` |
| Overdue alert dot | `bg-red-500 ring-2 ring-red-300` | `bg-red-400 ring-2 ring-red-700` |
| Heatmap empty | `bg-muted/30` | `bg-muted/20` |
| Heatmap light | `bg-primary/20` | `bg-primary/20` |
| Heatmap medium | `bg-primary/40` | `bg-primary/40` |
| Heatmap hot | `bg-primary/70` | `bg-primary/70` |
| Overdue metric tile | `bg-red-50 border-red-200` | `bg-red-950 border-red-800` |
| Tab active | `border-b-2 border-primary` | `border-b-2 border-primary` |
| Tab inactive | `text-muted-foreground` | `text-muted-foreground` |

---

## Responsive Design

### Mobile Breakpoints

All components use Tailwind responsive prefixes (`sm:`, `md:`, `lg:`). Mobile-first approach.

| Component | Desktop (lg+) | Tablet (md) | Mobile (<md) |
|-----------|--------------|-------------|--------------|
| Metrics Bar | `grid-cols-6` | `grid-cols-3` (2 rows) | `grid-cols-3` (2 rows) |
| Week View | 7-column grid | 7-column grid (compact) | Vertical list grouped by day, today first |
| Month View | Full grid, dots + text | Full grid, dots only | Full grid, cells `min-h-[44px]` touch targets |
| Quarter View | `grid-cols-3` (3 months side-by-side) | `grid-cols-3` | `grid-cols-1` (stacked) |
| Bottom Row | `lg:grid-cols-12` (8+4 split) | Stacked | Stacked |
| Day Popover | Positioned popover near click | Positioned popover | Bottom sheet (`fixed inset-x-0 bottom-0 rounded-t-xl max-h-[60vh]`) |
| Calendar Nav | Row: modes left, arrows center, Today right | Same | Full width, view modes `overflow-x-auto` |
| Owner Summary | `grid-cols-4` | `grid-cols-2` | `grid-cols-2` |

### Touch Targets

- All interactive elements: minimum 44×44px tap area
- Month view cells: `min-h-[44px]`
- Navigation buttons: `min-w-[40px] min-h-[40px]`
- View mode buttons: `px-3 py-2` minimum

### Mobile Bottom Sheet Pattern

On screens < md, `CalendarDayPopover` renders as a bottom sheet instead of a positioned popover:
- `fixed inset-x-0 bottom-0 rounded-t-xl`
- Backdrop overlay with `bg-black/40`
- Max height `60vh` with overflow scroll
- Drag handle at top for affordance
- Tap backdrop or swipe down to close

---

## Implementation Plan (Detailed)

### Phase 1: Backend — Calendar Endpoint + Extended Metrics

**New file:**
- `backend/.../dto/response/CalendarResponse.kt` — `CalendarResponse` + `CalendarEvent` DTOs

**Modified files:**

`backend/.../repository/TaskRepository.kt` — 5 new query methods:
- `findLeafTasksByTenantIdAndDueDateBetweenAndStatusIn(tenantId, start, end, statuses)` — OWNER scope, excludes parent tasks
- `findLeafTasksByAssignedToAndTenantIdAndDueDateBetweenAndStatusIn(assignedTo, tenantId, start, end, statuses)` — STAFF user tasks
- `findLeafTasksByAssignedGroupIdInAndTenantIdAndDueDateBetweenAndStatusIn(groupIds, tenantId, start, end, statuses)` — STAFF group tasks
- `countLeafCompletedByAssignedToAndTenantIdAndCompletedAtBetween(assignedTo, tenantId, weekStart, weekEnd)` — for "Completed This Week" metric
- `countClaimableByGroupIds(groupIds, tenantId)` — OPEN, unassigned leaf tasks in user's groups

`backend/.../repository/RepaymentScheduleRepository.kt` — 1 new method:
- `findByTenantIdAndStatusAndDueDateBetween(tenantId, status, start, end)` — PENDING repayments in date range

`backend/.../repository/LoanRepository.kt` — 1 new method:
- `findByTenantIdAndMaturityDateBetweenAndStatusNot(tenantId, start, end, CLOSED)` — loans maturing in range

`backend/.../service/DashboardService.kt`:
- New `getCalendarEvents(tenantId, role, userId, userGroupIds, start, end): CalendarResponse`
  - Builds 4 event types, scoped by role, grouped by ISO date string
  - OVERDUE_ALERTs pinned to today with `alertAge = ChronoUnit.DAYS.between(dueDate, today)`
- Extend `getStaffDashboard()` to populate `completedThisWeek` and `claimableCount`

`backend/.../controller/DashboardController.kt`:
- New `GET /dashboard/calendar?start={date}&end={date}` — `@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")`

`backend/.../dto/response/DashboardResponse.kt`:
- Add `completedThisWeek: Long = 0` and `claimableCount: Long = 0` to `StaffTaskSection`

**Verify:** `./gradlew compileKotlin` + curl endpoint with OWNER and STAFF tokens

---

### Phase 2: Frontend — Types, API Layer, Hook

**Modified files:**

`frontend/src/types/dashboard.types.ts`:
- Add `CalendarEventType`, `CalendarEvent`, `CalendarResponse` types
- Add `completedThisWeek: number`, `claimableCount: number` to `StaffTaskSection`

`frontend/src/api/dashboard.api.ts`:
- Add `getCalendarEvents: (start: string, end: string) => apiClient.get<ApiResponse<CalendarResponse>>('/dashboard/calendar', { params: { start, end } })`

`frontend/src/lib/query-keys.ts`:
- Add `calendar: (start: string, end: string) => ['dashboard', 'calendar', start, end] as const` to `dashboard` object

`frontend/src/hooks/useDashboard.ts`:
- Add `useCalendarEvents(start: string, end: string)` hook with `enabled: !!start && !!end`

**Verify:** `cd frontend && npx tsc --noEmit`

---

### Phase 3: Frontend — Calendar Core Components (Week + Month)

**New files** under `frontend/src/pages/dashboard/components/calendar/`:

`CalendarNavigation.tsx`:
- Props: `view`, `currentDate`, `onViewChange`, `onDateChange`, `onToday`
- View mode buttons: active = `bg-primary text-primary-foreground`, inactive = `bg-muted text-muted-foreground`
- Icons: `ChevronLeft`, `ChevronRight` from Lucide
- **Mobile**: `overflow-x-auto` on view modes row

`CalendarEventCard.tsx`:
- Props: `event: CalendarEvent`, `compact?: boolean`
- Left border colored by type (blue/purple/amber/green/red) with `dark:` variants
- Icons: `FileText` (doc), `Wrench` (custom), `Banknote` (repayment), `Calendar` (maturity), `AlertTriangle` (overdue)
- Priority pill, overdue glow, truncated title
- Click → navigate to `/tasks/{id}` or `/loans/{loanId}`

`CalendarWeekView.tsx`:
- Props: `weekStart: Date`, `events: CalendarResponse`
- **Desktop**: `grid-cols-7`, day headers + stacked cards, `overflow-y-auto`
- **Mobile**: Vertical day list, today first, full-width cards
- Today: `ring-2 ring-primary` on day number, `bg-primary/5` header
- Uses `startOfWeek`, `addDays`, `format`, `isToday` from date-fns

`CalendarMonthView.tsx`:
- Props: `month: Date`, `events: CalendarResponse`, `onDayClick: (date: Date) => void`
- `grid-cols-7`, Mon-Sun headers
- Day cells: number, colored dots (max 3 + "+N"), load-based bg tint
- Today: `ring-2 ring-primary`
- **Mobile**: `min-h-[44px]` cells, dots only

`CalendarDayPopover.tsx`:
- Props: `date`, `events`, `onClose`, `anchorRect?`
- **Desktop**: Positioned popover
- **Mobile**: Bottom sheet with backdrop
- Content: date header, `CalendarEventCard compact` list, "View week" link

`DashboardCalendar.tsx` (container):
- Reads `view` + `date` from `useSearchParams()`
- Computes `start`/`end` for API call based on view mode
- Calls `useCalendarEvents(start, end)`
- Renders `CalendarNavigation` + active view
- Loading skeleton, error banner

`index.ts` — barrel export

**Verify:** Render in StaffDashboardPage temporarily, test week/month views, dark mode, mobile viewport, URL sync

---

### Phase 4: Frontend — Quarter View

**New file:**

`CalendarQuarterView.tsx`:
- Props: `quarter: 1|2|3|4`, `year: number`, `events: CalendarResponse`, `onDayClick`
- 3 mini-month grids: **Desktop** `grid-cols-3`, **Mobile** `grid-cols-1`
- Heatmap cells: `bg-muted/30` (empty), `bg-primary/20` (1-2), `bg-primary/40` (3-4), `bg-primary/70` (5+)
- Overdue days: `bg-red-500/50`
- Today: `outline-2 outline-primary`
- Hover tooltip, click → week view

**Modified:** `DashboardCalendar.tsx` — add Q1-Q4 rendering + quarter date range computation

**Verify:** All 4 quarters, heatmap intensity, dark mode, mobile stack

---

### Phase 5: Frontend — Staff Dashboard Redesign

**New files** under `frontend/src/pages/dashboard/components/staff/`:

`StaffMetricsBar.tsx`:
- 6 tiles: Open, In Progress, Overdue, Due Soon, Completed This Week, Claimable
- **Desktop**: `grid-cols-6`, **Mobile**: `grid-cols-3`
- Overdue tile: `bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800`
- Data from `useStaffDashboard()` hook

`TodaysFocus.tsx`:
- Derives from today's calendar events: tasks due, overdue count, repayments expected, maturing loans, claimable
- Overdue line in red with oldest overdue age

`RecentActivityFeed.tsx`:
- Uses existing `auditApi.getAuditLogs({ userId, size: 10 })` (from `frontend/src/api/audit.api.ts`)
- Timeline: icon + description + `formatRelative()` timestamp (from `frontend/src/lib/date.ts`)
- `bg-card rounded-lg border`, scrollable

**Modified:**

`frontend/src/pages/dashboard/StaffDashboardPage.tsx` — complete redesign:
```
Header
StaffMetricsBar (full width)
DashboardCalendar (full width)
Bottom row: RecentActivityFeed (lg:col-span-8) + TodaysFocus (lg:col-span-4)
```

**Verify:** Full staff dashboard, all sections, dark mode, mobile stacking, URL params

---

### Phase 6: Frontend — Owner Dashboard Calendar Tab

**New file:**

`frontend/src/pages/dashboard/components/admin/OwnerCalendarSummary.tsx`:
- 4 tiles: Events Today, Overdue Alerts (red), Maturities This Month (green), Repayments Due This Week (amber)
- **Desktop**: `grid-cols-4`, **Mobile**: `grid-cols-2`

**Modified:**

`frontend/src/pages/dashboard/AdminDashboardPage.tsx`:
- Tab toggle: "Metrics" (default) | "Calendar"
- `?tab=calendar` URL param, active = `border-b-2 border-primary`
- Metrics tab: existing dashboard unchanged
- Calendar tab: `OwnerCalendarSummary` + `DashboardCalendar` + `TodaysFocus`

**Verify:** No metrics tab regression, calendar tab with tenant-wide data, URL bookmarkable, dark mode, mobile

---

### Phase 7: Polish

- View transition animations (`animate-in fade-in`)
- Metric tile hover effects (`hover:shadow-md transition-shadow`)
- Edge cases: empty calendar message, cap week view cards (5 + "+N more"), tasks without dueDate excluded
- Dark mode audit on all new components
- Mobile audit at 375px width
- Optional: metric click → calendar filter via URL param

---

## File Inventory

### New Files (14)

| # | File | Purpose |
|---|------|---------|
| 1 | `backend/.../dto/response/CalendarResponse.kt` | Calendar DTOs |
| 2 | `frontend/.../components/calendar/CalendarNavigation.tsx` | View mode + nav arrows |
| 3 | `frontend/.../components/calendar/CalendarEventCard.tsx` | Event card (week view + popover) |
| 4 | `frontend/.../components/calendar/CalendarWeekView.tsx` | 7-column week grid |
| 5 | `frontend/.../components/calendar/CalendarMonthView.tsx` | 7×5 month grid with dots |
| 6 | `frontend/.../components/calendar/CalendarQuarterView.tsx` | 3-month heatmap |
| 7 | `frontend/.../components/calendar/CalendarDayPopover.tsx` | Day popover / mobile bottom sheet |
| 8 | `frontend/.../components/calendar/DashboardCalendar.tsx` | Container (state, data, view switching) |
| 9 | `frontend/.../components/calendar/index.ts` | Barrel export |
| 10 | `frontend/.../components/staff/StaffMetricsBar.tsx` | 6 metric tiles |
| 11 | `frontend/.../components/staff/TodaysFocus.tsx` | Today priority summary |
| 12 | `frontend/.../components/staff/RecentActivityFeed.tsx` | Audit log timeline |
| 13 | `frontend/.../components/admin/OwnerCalendarSummary.tsx` | Owner calendar strip |

### Modified Files (12)

| # | File | Change |
|---|------|--------|
| 1 | `backend/.../repository/TaskRepository.kt` | 5 new query methods |
| 2 | `backend/.../repository/RepaymentScheduleRepository.kt` | 1 new method |
| 3 | `backend/.../repository/LoanRepository.kt` | 1 new method |
| 4 | `backend/.../service/DashboardService.kt` | `getCalendarEvents()` + extend `getStaffDashboard()` |
| 5 | `backend/.../controller/DashboardController.kt` | `/calendar` endpoint |
| 6 | `backend/.../dto/response/DashboardResponse.kt` | Extend `StaffTaskSection` |
| 7 | `frontend/src/types/dashboard.types.ts` | Calendar types + StaffTaskSection fields |
| 8 | `frontend/src/api/dashboard.api.ts` | `getCalendarEvents()` |
| 9 | `frontend/src/lib/query-keys.ts` | `dashboard.calendar()` |
| 10 | `frontend/src/hooks/useDashboard.ts` | `useCalendarEvents()` hook |
| 11 | `frontend/src/pages/dashboard/StaffDashboardPage.tsx` | Full redesign |
| 12 | `frontend/src/pages/dashboard/AdminDashboardPage.tsx` | Tab toggle + calendar tab |

---

## Verification Checklist

1. `./gradlew compileKotlin` — backend compiles after Phase 1
2. `cd frontend && npx tsc --noEmit` — frontend type checks after each phase
3. Curl `/api/v1/dashboard/calendar?start=...&end=...` as OWNER → tenant-wide events
4. Curl same as STAFF → only own + group tasks
5. Staff dashboard: metrics bar + calendar (all 3 views) + activity feed + today's focus
6. Owner dashboard: Metrics tab unchanged, Calendar tab shows tenant-wide calendar
7. Dark mode toggle → all components render correctly in both modes
8. Browser at 375px → mobile layouts (stacked grids, bottom sheets, touch targets ≥ 44px)
9. URL params persist: `?view=1M&date=2026-03` survives page refresh
10. `?tab=calendar` on admin dashboard loads directly into calendar tab
