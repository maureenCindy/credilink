import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock, AlertTriangle, Landmark, Users,
  CheckSquare, FileText, Eye, CalendarClock,
  ShieldCheck, ArrowRight, CheckCircle2, CircleDot, Timer,
  Plus, Coins,
} from 'lucide-react'
import { format, formatDistanceToNow, parseISO, differenceInCalendarDays } from 'date-fns'
import { useDashboard } from '@/hooks/useDashboard'
import { useTaskSummary, useMyTasks } from '@/hooks/useTasks'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { usePermissions } from '@/providers/PermissionProvider'
import { usePortfolios, usePortfolioStore, usePortfolioCurrency } from '@/stores/portfolio.store'
import { formatCurrency } from '@/lib/format'
import { lazy, Suspense } from 'react'

const GettingStartedPage = lazy(() => import('@/pages/onboarding/GettingStartedPage'))
import type {
  ActivityEntry, UpcomingEvent,
} from '@/types/dashboard.types'
import type { Task } from '@/types/task.types'

// ── Helpers ──

const fmt = (n: number, currency: string) => formatCurrency(n, currency, 0)

const fmtShort = (d: string) => {
  try { return format(new Date(d), 'MMM d') } catch { return d }
}

// ── Tiny Components ──

function Badge({ status }: { status: string }) {
  const m: Record<string, string> = {
    OVERDUE: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    PARTIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    PENDING_VERIFICATION: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    DRAFT: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    PAID: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
    VERIFIED: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
    OPEN: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    IN_PROGRESS: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
    // URGENT and HIGH are both "act today" but URGENT escalates above HIGH — keep them visually
    // distinguishable so the at-a-glance scan tells the difference.
    URGENT: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    HIGH: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${m[status] || m.PENDING}`}>{status.replace(/_/g, ' ')}</span>
}

/**
 * Dashboard money-flow KPI strip. Each tile is permission-gated server-side: the corresponding
 * field arrives as `null` when the caller lacks visibility, and we hide the tile entirely.
 * If every tile is null/hidden, the strip itself returns null.
 *
 * Layout uses flex-wrap with a min-width per tile so a sparse strip (1-2 tiles) stays neat
 * instead of the 4-column grid leaving empty cells.
 */
function KpiStrip({
  metrics: m,
  currency,
  nav,
}: {
  metrics: import('@/types/dashboard.types').DashboardMetrics
  currency: string
  nav: ReturnType<typeof useNavigate>
}) {
  const tiles: React.ReactNode[] = []

  if (m.overdueAmount != null && m.overdueCount != null) {
    const count = m.overdueCount
    tiles.push(
      <Kpi
        key="overdue"
        label="Overdue"
        value={fmt(m.overdueAmount, currency)}
        sub={count > 0 ? `${count} payment${count === 1 ? '' : 's'}` : 'none'}
        icon={<AlertTriangle className="h-4 w-4" />}
        color={count > 0 ? 'red' : 'green'}
        onClick={() => nav('/payments')}
        ariaLabel={`Overdue: ${fmt(m.overdueAmount, currency)} across ${count} payment${count === 1 ? '' : 's'}. View payments.`}
      />,
    )
  }

  if (m.dueThisWeek != null) {
    tiles.push(
      <Kpi
        key="due-week"
        label="Due This Week"
        value={fmt(m.dueThisWeek, currency)}
        sub="next 7 days"
        icon={<Clock className="h-4 w-4" />}
        color="amber"
        onClick={() => nav('/payments')}
        ariaLabel={`Due this week: ${fmt(m.dueThisWeek, currency)} across the next 7 days. View payments.`}
      />,
    )
  }

  if (m.dueThisMonth != null) {
    tiles.push(
      <Kpi
        key="due-month"
        label="Remaining This Month"
        value={fmt(m.dueThisMonth, currency)}
        sub={m.dueThisMonthOriginal != null && m.dueThisMonthOriginal > 0 ? `of ${fmt(m.dueThisMonthOriginal, currency)} scheduled` : undefined}
        icon={<Clock className="h-4 w-4" />}
        color="amber"
        onClick={() => nav('/payments')}
        ariaLabel={`Remaining this month: ${fmt(m.dueThisMonth, currency)}. View payments.`}
      />,
    )
  }

  if (m.loansMaturingThisMonth != null) {
    const count = m.loansMaturingThisMonth
    tiles.push(
      <Kpi
        key="maturing"
        label="Maturing This Month"
        value={String(count)}
        sub={count === 1 ? 'loan' : 'loans'}
        icon={<Landmark className="h-4 w-4" />}
        color="purple"
        onClick={() => nav('/loans')}
        ariaLabel={`Maturing this month: ${count} ${count === 1 ? 'loan' : 'loans'}. View loans.`}
      />,
    )
  }

  if (tiles.length === 0) return null

  return (
    <div className="flex flex-wrap gap-3">
      {tiles}
    </div>
  )
}

function Kpi({ label, value, sub, icon, color, onClick, ariaLabel }: { label: string; value: string; sub?: string; icon: React.ReactNode; color: string; onClick?: () => void; ariaLabel?: string }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={ariaLabel}
      className="flex-1 min-w-[200px] rounded-lg border border-border bg-card p-4 text-left transition-colors enabled:hover:border-primary/30 enabled:focus-visible:outline-none enabled:focus-visible:ring-2 enabled:focus-visible:ring-ring disabled:cursor-default"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div className={`rounded-md p-1.5 ${colors[color] || colors.slate}`}>{icon}</div>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </button>
  )
}

/** Skeleton placeholders so the dashboard layout doesn't collapse during the initial load. */
function KpiStripSkeleton() {
  return (
    <div className="flex flex-wrap gap-3" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex-1 min-w-[200px] rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <div className="h-3 w-16 rounded bg-muted animate-pulse" />
            <div className="h-7 w-7 rounded-md bg-muted animate-pulse" />
          </div>
          <div className="mt-3 h-7 w-24 rounded bg-muted animate-pulse" />
          <div className="mt-2 h-3 w-20 rounded bg-muted animate-pulse" />
        </div>
      ))}
    </div>
  )
}

function Section({ title, icon, count, link, linkLabel, empty, action, children }: {
  title: string
  icon?: React.ReactNode
  count?: number
  link?: () => void
  linkLabel?: string
  empty?: string
  /** Optional inline control rendered between the title and the link (e.g. a Mine/All toggle). */
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          {icon && <span className="text-muted-foreground">{icon}</span>}
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {count !== undefined && count > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/10 px-1.5 text-[10px] font-bold text-primary">{count}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {action}
          {link && (
            <button onClick={link} className="flex items-center gap-1 text-xs text-primary hover:underline">
              {linkLabel || 'View all'}<ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      {children || <div className="px-5 py-8 text-center text-sm text-muted-foreground">{empty || 'Nothing here.'}</div>}
    </div>
  )
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-5 py-3 text-sm font-medium text-foreground hover:bg-muted/30 transition-colors text-left">
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">{icon}</div>
      {label}
      <ArrowRight className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
    </button>
  )
}

/**
 * Quick Create panel. Permission-gated shortcuts to start the three primary creation flows.
 * Read-only nav (Reports, Insights, Loan Calculator, Exchange Rates) lives in the sidebar —
 * keeping this panel action-only avoids duplicating sidebar links and makes it scan as a
 * "what can I do right now" bar rather than a second nav menu.
 *
 * Returns null if the role has none of the three Create permissions.
 */
function QuickActionsPanel({ nav }: { nav: ReturnType<typeof useNavigate> }) {
  const { can } = usePermissions()

  const items = [
    { show: can('loans', 'Create'), icon: <Plus className="h-4 w-4" />, label: 'New Loan', onClick: () => nav('/loans/new') },
    { show: can('lenders', 'Create'), icon: <Users className="h-4 w-4" />, label: 'Add Lender', onClick: () => nav('/lenders/new') },
    { show: can('tasks', 'Create'), icon: <CheckSquare className="h-4 w-4" />, label: 'New Task', onClick: () => nav('/tasks?new=1') },
  ].filter((x) => x.show)

  if (items.length === 0) return null

  return (
    <Section title="Quick Create" icon={<Plus className="h-4 w-4" />}>
      <div className="divide-y divide-border">
        {items.map((item) => (
          <QuickAction key={item.label} icon={item.icon} label={item.label} onClick={item.onClick} />
        ))}
      </div>
    </Section>
  )
}

// ── Upcoming timeline ──

/**
 * Vertical "what's coming up" view — replaces the old month-grid calendar. Groups events into
 * Overdue / Today / Tomorrow / This week / Next week buckets so users can scan a single column
 * instead of hunting across a sparse grid. Pulls three kinds of events:
 *   TASK            — your assigned/role tasks
 *   LOAN_MATURITY   — active loans nearing or past their maturity date
 *   REPAYMENT       — schedule rows due in the window or already overdue
 *
 * Each kind is permission-gated server-side, so the UI just renders whatever ships.
 *
 * Date math anchors on the user's *browser* day for the relative bucket label, but each event's
 * date is the server's portfolio-tz date — no string manipulation here that could shift it.
 */
function UpcomingTimeline({ events, nav, currency }: {
  events: UpcomingEvent[]
  nav: ReturnType<typeof useNavigate>
  currency: string
}) {
  const today = new Date(); today.setHours(0, 0, 0, 0)

  const groups: { key: string; label: string; entries: UpcomingEvent[] }[] = [
    { key: 'overdue', label: 'Overdue', entries: [] },
    { key: 'today', label: 'Today', entries: [] },
    { key: 'tomorrow', label: 'Tomorrow', entries: [] },
    { key: 'this-week', label: 'This week', entries: [] },
    { key: 'next-week', label: 'Next week', entries: [] },
  ]

  for (const e of events) {
    const eventDate = parseISO(e.date)
    const diff = differenceInCalendarDays(eventDate, today)
    if (diff < 0 || e.status === 'OVERDUE') groups[0].entries.push(e)
    else if (diff === 0) groups[1].entries.push(e)
    else if (diff === 1) groups[2].entries.push(e)
    else if (diff <= 7) groups[3].entries.push(e)
    else groups[4].entries.push(e)
  }

  const visibleGroups = groups.filter((g) => g.entries.length > 0)

  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card px-5 py-12 text-center">
        <CalendarClock className="mx-auto h-8 w-8 text-muted-foreground/40" />
        <p className="mt-2 text-sm font-medium">Nothing on the horizon</p>
        <p className="mt-1 text-xs text-muted-foreground">Tasks, loan maturities, and repayment due dates within the next 14 days will land here.</p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-border bg-card divide-y divide-border">
      {visibleGroups.map((group) => (
        <section key={group.key} aria-label={group.label}>
          <header className="flex items-baseline justify-between border-b border-border bg-muted/30 px-5 py-2">
            <h2 className={`text-xs font-semibold uppercase tracking-wider ${group.key === 'overdue' ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
              {group.label}
            </h2>
            <span className="text-[10px] text-muted-foreground">{group.entries.length} item{group.entries.length === 1 ? '' : 's'}</span>
          </header>
          <ul className="divide-y divide-border">
            {group.entries.map((e, i) => (
              <UpcomingRow key={`${e.kind}-${e.taskId ?? e.scheduleId ?? e.loanId ?? i}-${e.date}`} event={e} nav={nav} fallbackCurrency={currency} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function UpcomingRow({ event, nav, fallbackCurrency, today }: {
  event: UpcomingEvent
  nav: ReturnType<typeof useNavigate>
  fallbackCurrency: string
  today: Date
}) {
  const eventDate = parseISO(event.date)
  const diff = differenceInCalendarDays(eventDate, today)
  const dateLabel = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : format(eventDate, 'EEE, MMM d')

  // Each kind has its own icon + click-target so the row is unambiguous: a calendar tab that
  // mixes tasks and money-flow can't share one navigation rule.
  const { icon, dotBg, target } = (() => {
    switch (event.kind) {
      case 'TASK':
        return {
          icon: <CheckSquare className="h-4 w-4 text-purple-600" />,
          dotBg: 'bg-purple-100 dark:bg-purple-950',
          target: event.taskId ? `/tasks/${event.taskId}` : '/tasks',
        }
      case 'LOAN_MATURITY':
        return {
          icon: <Landmark className="h-4 w-4 text-blue-600" />,
          dotBg: 'bg-blue-100 dark:bg-blue-950',
          target: event.loanId ? `/loans/${event.loanId}` : '/loans',
        }
      case 'REPAYMENT':
        return {
          icon: <Coins className="h-4 w-4 text-amber-600" />,
          dotBg: 'bg-amber-100 dark:bg-amber-950',
          target: event.loanId ? `/loans/${event.loanId}` : '/payments',
        }
    }
  })()

  const subColor = event.status === 'OVERDUE' ? 'text-red-500 dark:text-red-400' : 'text-muted-foreground'

  return (
    <li>
      <button
        type="button"
        onClick={() => nav(target)}
        className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted/30 focus-visible:bg-muted/30 focus-visible:outline-none"
      >
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${dotBg}`}>{icon}</div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{event.label}</p>
          <p className={`text-xs ${subColor}`}>
            {event.status === 'OVERDUE' ? 'Overdue · ' : ''}{dateLabel}
            {event.amount != null && (
              <> · {formatCurrency(event.amount, event.currency || fallbackCurrency, 0)}</>
            )}
          </p>
        </div>
      </button>
    </li>
  )
}

// ── Tasks Card (My Tasks · Overdue · Due Today + top-3 prioritised) ──

/**
 * Personal task queue. Hidden when the role can't see tasks at all (no `View Own` and no
 * `View All`). Loading and error states are distinct from the empty state so a 403 or a
 * network blip doesn't masquerade as "no work to do".
 *
 * Three metric tiles slice the user's active queue: total, overdue, due today. They share a
 * scope (my active leaf tasks) and don't overlap arithmetically — sums are well-defined.
 *
 * Each tile deep-links to /tasks?filter=... so a click lands on the matching pill instead
 * of the catch-all list.
 */
function TasksCard({ nav }: { nav: ReturnType<typeof useNavigate> }) {
  const { can } = usePermissions()
  const canViewOwn = can('tasks', 'View Own')
  const canViewAll = can('tasks', 'View All')

  const summaryQuery = useTaskSummary()
  const myTasksQuery = useMyTasks({ page: 0, size: 20 })

  // Hide the whole card when the role has no task visibility — endpoints would 403 anyway,
  // and rendering a row of zero-counters would falsely say "no work to do".
  if (!canViewOwn && !canViewAll) return null

  const summary = summaryQuery.data?.data
  const myTasks: Task[] = myTasksQuery.data?.data ?? []
  const isLoading = summaryQuery.isLoading || myTasksQuery.isLoading
  const isError = summaryQuery.isError || myTasksQuery.isError

  // Priority ordering: overdue first, then in-progress, then open. Within each band,
  // due-soonest first; final tiebreak is task priority (URGENT > HIGH > MEDIUM > LOW).
  // "Today" anchored to local browser day — same precision as the backend's portfolio-tz
  // anchor since both are calendar-day comparisons.
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const priorityRank: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
  const statusBand = (t: Task): number => {
    const isActive = t.status === 'OPEN' || t.status === 'IN_PROGRESS'
    if (isActive && t.dueDate && new Date(t.dueDate) < today) return 0
    if (t.status === 'IN_PROGRESS') return 1
    if (t.status === 'OPEN') return 2
    return 3
  }
  const top3 = [...myTasks]
    .sort((a, b) => {
      const sb = statusBand(a) - statusBand(b)
      if (sb !== 0) return sb
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity
      if (da !== db) return da - db
      return (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9)
    })
    .slice(0, 3)

  const myActive = (summary?.myOpen ?? 0) + (summary?.myInProgress ?? 0)
  const myOverdue = summary?.myOverdue ?? 0
  const myDueToday = summary?.myDueToday ?? 0

  return (
    <Section title="My Tasks" icon={<CheckSquare className="h-4 w-4" />} link={() => nav('/tasks?filter=mine')} linkLabel="View all">
      {/* Metric strip — three non-overlapping slices of the personal queue. */}
      <div className="grid grid-cols-3 gap-2 px-5 pb-3 pt-1">
        <Metric label="My tasks" value={myActive} tone="default" onClick={() => nav('/tasks?filter=mine')} />
        <Metric label="Overdue" value={myOverdue} tone={myOverdue > 0 ? 'danger' : 'default'} onClick={() => nav('/tasks?filter=overdue')} />
        <Metric label="Due today" value={myDueToday} tone={myDueToday > 0 ? 'warn' : 'default'} onClick={() => nav('/tasks?filter=mine')} />
      </div>

      {/* Top 3 — split loading/error/empty so a 403 or network blip can't masquerade as "no work". */}
      {isLoading ? (
        <div className="divide-y divide-border border-t">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-5 py-3" aria-hidden="true">
              <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-2/3 rounded bg-muted animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="border-t px-5 py-4 text-center text-sm text-red-700 dark:text-red-300">
          Couldn't load your tasks. <button type="button" onClick={() => { summaryQuery.refetch(); myTasksQuery.refetch() }} className="font-medium underline">Try again</button>
        </div>
      ) : top3.length === 0 ? (
        <div className="border-t px-5 py-6 text-center text-sm text-muted-foreground">No tasks on your plate.</div>
      ) : (
        <div className="divide-y divide-border border-t">
          {top3.map((t) => {
            const isOverdue = (t.status === 'OPEN' || t.status === 'IN_PROGRESS') && !!t.dueDate && new Date(t.dueDate) < today
            const tone = isOverdue
              ? { dotBg: 'bg-red-100 dark:bg-red-950', icon: <AlertTriangle className="h-4 w-4 text-red-600" />, sub: t.dueDate ? `Overdue · ${fmtShort(t.dueDate)}` : 'Overdue', subColor: 'text-red-500' }
              : t.status === 'IN_PROGRESS'
                ? { dotBg: 'bg-blue-100 dark:bg-blue-950', icon: <CheckSquare className="h-4 w-4 text-blue-600" />, sub: t.dueDate ? `In progress · Due ${fmtShort(t.dueDate)}` : 'In progress', subColor: 'text-blue-500' }
                : { dotBg: 'bg-purple-100 dark:bg-purple-950', icon: <CheckSquare className="h-4 w-4 text-purple-600" />, sub: t.dueDate ? `Open · Due ${fmtShort(t.dueDate)}` : 'Open', subColor: 'text-muted-foreground' }
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => nav(`/tasks/${t.id}`)}
                className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-muted/30 focus-visible:bg-muted/30 focus-visible:outline-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone.dotBg}`}>{tone.icon}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{t.title}</p>
                    <p className={`text-xs ${tone.subColor}`}>{tone.sub}{t.category ? ` · ${t.category}` : ''}</p>
                  </div>
                </div>
                {t.priority && <Badge status={t.priority} />}
              </button>
            )
          })}
        </div>
      )}
    </Section>
  )
}

function Metric({ label, value, tone, onClick }: { label: string; value: number; tone: 'default' | 'danger' | 'warn' | 'success'; onClick?: () => void }) {
  const valueCls = tone === 'danger' && value > 0
    ? 'text-red-600 dark:text-red-400'
    : tone === 'warn' && value > 0
      ? 'text-amber-600 dark:text-amber-400'
      : tone === 'success'
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-foreground'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="flex flex-col items-start rounded-md border bg-background px-3 py-2 text-left transition-colors hover:bg-muted/50 disabled:cursor-default disabled:hover:bg-background"
    >
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={`mt-0.5 text-xl font-semibold ${valueCls}`}>{value}</span>
    </button>
  )
}

// ── Needs Attention (pending verifications + loans awaiting action) ──

// ── Recent Activity ──

/**
 * Personal activity stream. Always scoped to the caller's own audit entries — org-wide
 * browsing lives on the dedicated /audit-logs page, gated by `auditlogs:View`. Keeping the
 * dashboard preview personal mirrors the rest of the page (your KPIs, your tasks).
 */
function RecentActivitySection({ entries, isLoading, isError, onRetry, nav }: {
  entries: ActivityEntry[]
  /** True only on first load. */
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  nav: ReturnType<typeof useNavigate>
}) {
  const { canAccess } = usePermissions()

  const actionIcon = (action: string) => {
    switch (action) {
      case 'CREATE': return <Plus className="h-3.5 w-3.5 text-green-500" />
      case 'APPROVE': case 'STATUS_CHANGE': return <CheckCircle2 className="h-3.5 w-3.5 text-blue-500" />
      case 'EXPORT': return <FileText className="h-3.5 w-3.5 text-purple-500" />
      case 'CLAIM': return <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
      default: return <CircleDot className="h-3.5 w-3.5 text-muted-foreground" />
    }
  }

  return (
    <Section
      title="Your Recent Activity"
      icon={<Timer className="h-4 w-4" />}
      link={canAccess('auditlogs') ? () => nav('/audit-logs') : undefined}
      linkLabel="View all"
      count={entries.length || undefined}
    >
      {isLoading && entries.length === 0 ? (
        <ul className="divide-y divide-border" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-start gap-3 px-5 py-3">
              <div className="mt-0.5 h-3.5 w-3.5 rounded-full bg-muted animate-pulse" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded bg-muted animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-muted animate-pulse" />
              </div>
            </li>
          ))}
        </ul>
      ) : isError ? (
        <div className="px-5 py-6 text-center text-sm text-red-700 dark:text-red-300">
          Couldn't load activity. <button type="button" onClick={onRetry} className="font-medium underline">Try again</button>
        </div>
      ) : entries.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <Timer className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-2 text-sm font-medium">Nothing here yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            When you create loans, complete tasks, or record payments, your actions will appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {entries.slice(0, 4).map((e, i) => (
            <li key={i} className="flex items-start gap-3 px-5 py-3">
              <div className="mt-0.5">{actionIcon(e.action)}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{e.description || `${e.action} on ${e.entityType || 'entity'}`}</p>
                <p className="text-xs text-muted-foreground">
                  {(() => {
                    try { return formatDistanceToNow(new Date(e.timestamp), { addSuffix: true }) } catch { return e.timestamp }
                  })()}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/**
 * Page-level skeleton shown while the initial portfolio fetch is in flight. Mirrors the real
 * layout (header, tabs, strip, two-column body) so the dashboard "appears in place" rather
 * than wiping to a centred spinner and then snapping into a different shape. Reuses the same
 * KpiStripSkeleton already used for the metrics-loading slot.
 */
function DashboardSkeleton() {
  return (
    <div className="space-y-6 p-6" aria-hidden="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded bg-muted animate-pulse" />
          <div className="h-3 w-40 rounded bg-muted animate-pulse" />
        </div>
        <div className="h-9 w-44 rounded-lg bg-muted animate-pulse" />
      </div>

      <KpiStripSkeleton />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div className="space-y-6 min-w-0">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <div className="h-4 w-32 rounded bg-muted animate-pulse" />
                <div className="h-3 w-16 rounded bg-muted animate-pulse" />
              </div>
              <div className="divide-y divide-border">
                {[0, 1, 2].map((j) => (
                  <div key={j} className="flex items-center gap-3 px-5 py-3">
                    <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-2/3 rounded bg-muted animate-pulse" />
                      <div className="h-3 w-1/3 rounded bg-muted animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <aside>
          <div className="rounded-lg border border-border bg-card">
            <div className="border-b border-border px-5 py-3">
              <div className="h-4 w-28 rounded bg-muted animate-pulse" />
            </div>
            <div className="divide-y divide-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-3">
                  <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                  <div className="h-3.5 flex-1 rounded bg-muted animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

// ── Main Dashboard ──

export default function BorrowerDashboardPage() {
  const nav = useNavigate()
  const [tab, setTab] = useState<'overview' | 'upcoming'>('overview')
  const portfolios = usePortfolios()
  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)
  const portfolioLoading = usePortfolioStore((s) => s.isLoading)
  const portfolioHasFetched = usePortfolioStore((s) => s.hasFetched)
  const onboardingComplete = usePortfolioStore((s) => s.onboardingComplete)
  const { data: d, isLoading, isError, refetch } = useDashboard()
  const currency = usePortfolioCurrency()

  // Auto-detect: if portfolio exists but flag was cleared (e.g. localStorage reset), fix it
  if (portfolios.length > 0 && !onboardingComplete) {
    usePortfolioStore.getState().setOnboardingComplete(true)
  }

  // Wait for the initial portfolio fetch before deciding what to show. Use a layout-shaped
  // skeleton rather than a centred spinner so the page settles in place — the previous spinner
  // wiped the screen and then snapped into a totally different layout once data arrived.
  if (!portfolioHasFetched || portfolioLoading) {
    return <DashboardSkeleton />
  }

  // Show onboarding wizard only if no portfolio exists
  if (portfolios.length === 0) {
    return <Suspense fallback={<div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>}><GettingStartedPage key="onboarding" /></Suspense>
  }

  // Render the page chrome eagerly — only the data-driven sections show fallbacks. This avoids
  // a full-page blank during the initial fetch, which made nav back to the dashboard feel slow.
  const userName = d?.userName ?? ''
  const metrics = d?.metrics
  const recentActivity = d?.recentActivity ?? []
  const upcomingEvents = d?.upcomingEvents ?? []
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  // Money-flow tiles use the active portfolio's currency. In "All Portfolios" view the totals
  // would silently mix currencies (and the 1-currency-per-portfolio rule means each portfolio
  // can have its own), so we hide the strip and prompt the user to pick a portfolio instead.
  const showKpiStrip = !!activePortfolioId && !!metrics

  return (
    <div className="space-y-6 p-6">
      {/* Header + Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{greeting}{userName ? `, ${userName}` : ''}</h1>
          <p className="text-sm text-muted-foreground">Here's your repayment overview.</p>
        </div>
        <div className="flex rounded-lg border border-border bg-card p-0.5">
          <button onClick={() => setTab('overview')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'overview' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <Eye className="mr-1.5 inline h-3.5 w-3.5" />Overview
          </button>
          <button onClick={() => setTab('upcoming')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'upcoming' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarClock className="mr-1.5 inline h-3.5 w-3.5" />Upcoming
          </button>
        </div>
      </div>

      {/* KPI Metrics — money-flow pulse. Server gates each tile on caller permissions; the
          strip is hidden entirely in 'All Portfolios' view because cross-portfolio totals
          would mix currencies (each portfolio has its own defaultCurrency). */}
      {isLoading && !d ? (
        <KpiStripSkeleton />
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard metrics.
        </div>
      ) : showKpiStrip && metrics ? (
        <KpiStrip metrics={metrics} currency={currency} nav={nav} />
      ) : !activePortfolioId ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 px-5 py-4 text-sm text-muted-foreground">
          Pick a portfolio to see money-flow metrics. Cross-portfolio totals are hidden because portfolios can use different currencies.
        </div>
      ) : null}

      {/* Upcoming Tab — 14-day timeline grouped by relative date band. Replaces the old month
          calendar; same source data plus loan maturity and repayment due dates. */}
      {tab === 'upcoming' && (
        <UpcomingTimeline events={upcomingEvents} nav={nav} currency={currency} />
      )}

      {/* Overview Tab — main content (left) + sticky Quick Actions sidebar (right).
          Sidebar collapses to a stacked card below lg. Calendar tab gets full-width above
          and skips this layout entirely. */}
      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
          <div className="space-y-6 min-w-0">
            <TasksCard nav={nav} />
            <RecentActivitySection
              entries={recentActivity}
              isLoading={isLoading && !d}
              isError={isError}
              onRetry={() => refetch()}
              nav={nav}
            />
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <QuickActionsPanel nav={nav} />
          </aside>
        </div>
      )}
    </div>
  )
}
