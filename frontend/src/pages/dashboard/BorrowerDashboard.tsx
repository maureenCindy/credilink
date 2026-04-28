import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock, AlertTriangle, Landmark, Users,
  TrendingUp, CheckSquare, FileText, Eye, Calendar as CalendarIcon,
  ShieldCheck, ArrowRight, CheckCircle2, CircleDot, Timer,
  Plus, BarChart3, Coins,
} from 'lucide-react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday, formatDistanceToNow } from 'date-fns'
import { useDashboard } from '@/hooks/useDashboard'
import { useTaskSummary, useMyTasks } from '@/hooks/useTasks'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { usePortfolios, usePortfolioStore, usePortfolioCurrency } from '@/stores/portfolio.store'
import { formatCurrency } from '@/lib/format'
import { lazy, Suspense } from 'react'

const GettingStartedPage = lazy(() => import('@/pages/onboarding/GettingStartedPage'))
import type {
  ActivityEntry, DashboardCalEvent,
} from '@/types/dashboard.types'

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
    HIGH: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    URGENT: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${m[status] || m.PENDING}`}>{status.replace(/_/g, ' ')}</span>
}

function Kpi({ label, value, sub, icon, color, onClick }: { label: string; value: string; sub?: string; icon: React.ReactNode; color: string; onClick?: () => void }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
  }
  return (
    <div
      className={`rounded-lg border border-border bg-card p-4 ${onClick ? 'cursor-pointer hover:border-primary/30 transition-colors' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div className={`rounded-md p-1.5 ${colors[color] || colors.slate}`}>{icon}</div>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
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
 * Quick Actions sidebar. Actions are grouped by intent (Create / Tools / Insight) and
 * permission-gated per item. Empty groups collapse silently — if no group has any visible
 * items, the panel itself returns null so we don't render an empty card.
 */
function QuickActionsPanel({ nav }: { nav: ReturnType<typeof useNavigate> }) {
  const { can } = usePermissions()

  // Each entry: [render-condition, item]. Filtered per-group below.
  const create = [
    { show: can('loans', 'Create'), icon: <Plus className="h-4 w-4" />, label: 'New Loan', onClick: () => nav('/loans/new') },
    { show: can('lenders', 'Create'), icon: <Users className="h-4 w-4" />, label: 'Add Lender', onClick: () => nav('/lenders/new') },
    { show: can('tasks', 'Create'), icon: <CheckSquare className="h-4 w-4" />, label: 'New Task', onClick: () => nav('/tasks?new=1') },
  ].filter((x) => x.show)

  // Loan calculator is read-only modeling — no permission gate, useful for everyone.
  const tools = [
    { show: true, icon: <TrendingUp className="h-4 w-4" />, label: 'Loan Calculator', onClick: () => nav('/loan-preview') },
  ].filter((x) => x.show)

  // Exchange Rates has no dedicated permission entity — ungated for now. See note in commit msg.
  const insight = [
    { show: true, icon: <Coins className="h-4 w-4" />, label: 'Exchange Rates', onClick: () => nav('/exchange-rates') },
    { show: can('reports', 'View'), icon: <FileText className="h-4 w-4" />, label: 'Reports', onClick: () => nav('/reports') },
    { show: can('analytics', 'View'), icon: <BarChart3 className="h-4 w-4" />, label: 'Analytics', onClick: () => nav('/analytics') },
  ].filter((x) => x.show)

  const groups = [create, tools, insight].filter((g) => g.length > 0)
  if (groups.length === 0) return null

  return (
    <Section title="Quick Actions" icon={<ArrowRight className="h-4 w-4" />}>
      <div className="divide-y divide-border">
        {groups.map((group, gi) => (
          <div key={gi} className="divide-y divide-border">
            {group.map((item) => (
              <QuickAction key={item.label} icon={item.icon} label={item.label} onClick={item.onClick} />
            ))}
          </div>
        ))}
      </div>
    </Section>
  )
}

// ── Calendar ──

function MiniCalendar({ events, nav }: { events: DashboardCalEvent[]; nav: ReturnType<typeof useNavigate> }) {
  const [month, setMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const ms = startOfMonth(month), me = endOfMonth(month)
  const days = eachDayOfInterval({ start: ms, end: me })
  const pad = getDay(ms)
  const byDate = events.reduce<Record<string, DashboardCalEvent[]>>((a, e) => { (a[e.date] ??= []).push(e); return a }, {})
  const tc: Record<string, string> = { OVERDUE: 'bg-red-500', UPCOMING: 'bg-amber-500', OPEN: 'bg-blue-500', IN_PROGRESS: 'bg-purple-500', COMPLETED: 'bg-green-500', CANCELLED: 'bg-slate-400' }
  const dotBg: Record<string, string> = { OVERDUE: 'bg-red-100 dark:bg-red-950', UPCOMING: 'bg-amber-100 dark:bg-amber-950', OPEN: 'bg-blue-100 dark:bg-blue-950', IN_PROGRESS: 'bg-purple-100 dark:bg-purple-950', COMPLETED: 'bg-green-100 dark:bg-green-950', CANCELLED: 'bg-slate-100 dark:bg-slate-800' }
  const typeLabel: Record<string, string> = { OVERDUE: 'Overdue', UPCOMING: 'Upcoming', OPEN: 'Open', IN_PROGRESS: 'In Progress', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }

  const selectedEvents = byDate[selectedDate] || []

  const selectedLabel = (() => {
    try { return format(new Date(selectedDate + 'T00:00:00'), 'EEEE, MMMM d') } catch { return selectedDate }
  })()

  return (
    <div className="space-y-4">
      {/* Calendar header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{format(month, 'MMMM yyyy')}</h2>
        <div className="flex gap-1">
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1))} className="rounded px-2 py-1 text-xs hover:bg-accent">&larr;</button>
          <button onClick={() => { setMonth(new Date()); setSelectedDate(format(new Date(), 'yyyy-MM-dd')) }} className="rounded px-2 py-1 text-xs hover:bg-accent">Today</button>
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1))} className="rounded px-2 py-1 text-xs hover:bg-accent">&rarr;</button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />Overdue</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Upcoming</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />Open</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-purple-500" />In Progress</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-green-500" />Completed</span>
      </div>

      {/* Grid */}
      <div>
        <div className="grid grid-cols-7 text-center text-[10px] font-medium text-muted-foreground mb-1">
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
          {Array.from({ length: pad }).map((_, i) => <div key={`p${i}`} className="bg-card p-1 h-16" />)}
          {days.map(day => {
            const k = format(day, 'yyyy-MM-dd'), de = byDate[k] || []
            const isSelected = k === selectedDate
            return (
              <div
                key={k}
                onClick={() => setSelectedDate(k)}
                className={`bg-card p-1 h-16 cursor-pointer transition-colors hover:bg-muted/50 ${isToday(day) ? 'ring-2 ring-primary ring-inset' : ''} ${isSelected ? 'bg-primary/5' : ''} ${!isSameMonth(day, month) ? 'opacity-40' : ''}`}
              >
                <div className={`text-[11px] font-medium ${isSelected ? 'text-primary font-bold' : ''}`}>{format(day, 'd')}</div>
                <div className="mt-0.5 space-y-0.5">
                  {de.slice(0, 2).map((e, i) => <div key={i} className={`h-1.5 w-full rounded-full ${tc[e.type] || 'bg-slate-400'}`} />)}
                  {de.length > 2 && <div className="text-[9px] text-muted-foreground">+{de.length - 2}</div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Detail panel for selected date */}
      <div className="rounded-lg border border-border bg-muted/30">
        <div className="border-b border-border px-4 py-2.5">
          <h3 className="text-xs font-semibold text-foreground">{selectedLabel}</h3>
        </div>
        {selectedEvents.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">Nothing scheduled for this date.</div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {selectedEvents.map((e, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => nav(e.taskId ? `/tasks/${e.taskId}` : '/tasks')}>
                  <div className={`flex h-7 w-7 items-center justify-center rounded-full ${dotBg[e.type] || 'bg-slate-100 dark:bg-slate-800'}`}>
                    <span className={`h-2 w-2 rounded-full ${tc[e.type] || 'bg-slate-400'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{e.label}</p>
                    <p className={`text-xs ${e.type === 'OVERDUE' ? 'text-red-500' : 'text-muted-foreground'}`}>{typeLabel[e.type] || e.type}</p>
                  </div>
                  <span className={`h-2 w-2 rounded-full ${tc[e.type] || 'bg-slate-400'}`} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ── Tasks Card (overdue first, then upcoming — max 2 each, lender-card style) ──

function TasksCard({ nav }: { nav: ReturnType<typeof useNavigate> }) {
  const { data: summaryData } = useTaskSummary()
  // Fetch a generous slice so the client-side priority sort has enough to pick the top 3 from.
  // The /tasks/my endpoint already filters to active tasks assigned to the user or claimable
  // by their role, which is exactly what we want to show on the dashboard.
  const { data: myTasksData } = useMyTasks({ page: 0, size: 20 })
  const summary = summaryData?.data
  const myTasks = myTasksData?.data ?? []

  // Priority ordering: overdue first (status active AND past due), then in-progress, then open.
  // Within each band, due-soonest first; final tiebreak is task priority (URGENT > HIGH > MEDIUM > LOW).
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const priorityRank: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
  const statusBand = (t: any): number => {
    const isActive = t.status === 'OPEN' || t.status === 'IN_PROGRESS'
    if (isActive && t.dueDate && new Date(t.dueDate) < today) return 0 // overdue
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
  const myOpen = summary?.myOpen ?? 0
  const myCompleted = summary?.myCompletedThisMonth ?? 0

  return (
    <Section title="Tasks" icon={<CheckSquare className="h-4 w-4" />} link={() => nav('/tasks')} linkLabel="View all">
      {/* Metric strip — personal: my queue + slices of it. Cards aren't mutually exclusive. */}
      <div className="grid grid-cols-2 gap-2 px-5 pb-3 pt-1 sm:grid-cols-4">
        <Metric label="My tasks" value={myActive} tone="default" onClick={() => nav('/tasks')} />
        <Metric label="Overdue" value={myOverdue} tone={myOverdue > 0 ? 'danger' : 'default'} onClick={() => nav('/tasks')} />
        <Metric label="Open" value={myOpen} tone="default" onClick={() => nav('/tasks')} />
        <Metric label="Done this month" value={myCompleted} tone="success" />
      </div>

      {/* Top 3 prioritised tasks */}
      {top3.length === 0 ? (
        <div className="border-t px-5 py-6 text-center text-sm text-muted-foreground">No tasks on your plate.</div>
      ) : (
        <div className="divide-y divide-border border-t">
          {top3.map((t) => {
            const isOverdue = (t.status === 'OPEN' || t.status === 'IN_PROGRESS') && t.dueDate && new Date(t.dueDate) < today
            const tone = isOverdue
              ? { dotBg: 'bg-red-100 dark:bg-red-950', icon: <AlertTriangle className="h-4 w-4 text-red-600" />, sub: t.dueDate ? `Overdue · ${fmtShort(t.dueDate)}` : 'Overdue', subColor: 'text-red-500' }
              : t.status === 'IN_PROGRESS'
                ? { dotBg: 'bg-blue-100 dark:bg-blue-950', icon: <CheckSquare className="h-4 w-4 text-blue-600" />, sub: t.dueDate ? `In progress · Due ${fmtShort(t.dueDate)}` : 'In progress', subColor: 'text-blue-500' }
                : { dotBg: 'bg-purple-100 dark:bg-purple-950', icon: <CheckSquare className="h-4 w-4 text-purple-600" />, sub: t.dueDate ? `Open · Due ${fmtShort(t.dueDate)}` : 'Open', subColor: 'text-muted-foreground' }
            return (
              <div key={t.id} className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30" onClick={() => nav(`/tasks/${t.id}`)}>
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full ${tone.dotBg}`}>{tone.icon}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{t.title}</p>
                    <p className={`text-xs ${tone.subColor}`}>{tone.sub}{t.category ? ` · ${t.category}` : ''}</p>
                  </div>
                </div>
                {t.priority && <Badge status={t.priority} />}
              </div>
            )
          })}
        </div>
      )}
    </Section>
  )
}

function Metric({ label, value, tone, onClick }: { label: string; value: number; tone: 'default' | 'danger' | 'success'; onClick?: () => void }) {
  const valueCls = tone === 'danger' && value > 0
    ? 'text-red-600 dark:text-red-400'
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

function RecentActivitySection({ entries, scope, onScopeChange, canViewAll, nav }: {
  entries: ActivityEntry[]
  scope: 'mine' | 'all'
  onScopeChange: (next: 'mine' | 'all') => void
  canViewAll: boolean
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

  const toggle = canViewAll ? (
    <div className="flex rounded-md border border-border bg-card p-0.5">
      {(['mine', 'all'] as const).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onScopeChange(s)}
          className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
            scope === s ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {s === 'mine' ? 'Mine' : 'All'}
        </button>
      ))}
    </div>
  ) : undefined

  return (
    <Section
      title="Recent Activity"
      icon={<Timer className="h-4 w-4" />}
      link={canAccess('auditlogs') ? () => nav('/audit-logs') : undefined}
      linkLabel="View all"
      count={entries.length || undefined}
      action={toggle}
    >
      {entries.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <Timer className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-2 text-sm font-medium">{scope === 'mine' ? 'Nothing here yet' : 'No recent activity'}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {scope === 'mine'
              ? 'When you create loans, complete tasks, or record payments, your actions will appear here.'
              : "Activity across your team's recent work will appear here."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {entries.slice(0, 4).map((e, i) => (
            <div key={i} className="flex items-start gap-3 px-5 py-3">
              <div className="mt-0.5">{actionIcon(e.action)}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{e.description || `${e.action} on ${e.entityType || 'entity'}`}</p>
                <p className="text-xs text-muted-foreground">
                  {(() => {
                    try { return formatDistanceToNow(new Date(e.timestamp), { addSuffix: true }) } catch { return e.timestamp }
                  })()}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

// ── Main Dashboard ──

export default function BorrowerDashboardPage() {
  const nav = useNavigate()
  const [tab, setTab] = useState<'overview' | 'calendar'>('overview')
  const portfolios = usePortfolios()
  const portfolioLoading = usePortfolioStore((s) => s.isLoading)
  const portfolioHasFetched = usePortfolioStore((s) => s.hasFetched)
  const onboardingComplete = usePortfolioStore((s) => s.onboardingComplete)
  const [activityScope, setActivityScope] = useState<'mine' | 'all'>('mine')
  const { data: d, isLoading, isError } = useDashboard({ activityScope })
  const currency = usePortfolioCurrency()

  // Auto-detect: if portfolio exists but flag was cleared (e.g. localStorage reset), fix it
  if (portfolios.length > 0 && !onboardingComplete) {
    usePortfolioStore.getState().setOnboardingComplete(true)
  }

  // Wait for the initial portfolio fetch before deciding what to show
  if (!portfolioHasFetched || portfolioLoading) {
    return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  }

  // Show onboarding wizard only if no portfolio exists
  if (portfolios.length === 0) {
    return <Suspense fallback={<div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>}><GettingStartedPage key="onboarding" /></Suspense>
  }

  if (isLoading) return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  if (isError || !d) return (
    <div className="p-6">
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">Failed to load dashboard.</div>
    </div>
  )

  const { userName, metrics: m, recentActivity, canViewAllActivity, calendarEvents } = d
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="space-y-6 p-6">
      {/* Header + Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{greeting}, {userName}</h1>
          <p className="text-sm text-muted-foreground">Here's your repayment overview.</p>
        </div>
        <div className="flex rounded-lg border border-border bg-card p-0.5">
          <button onClick={() => setTab('overview')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'overview' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <Eye className="mr-1.5 inline h-3.5 w-3.5" />Overview
          </button>
          <button onClick={() => setTab('calendar')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'calendar' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarIcon className="mr-1.5 inline h-3.5 w-3.5" />Calendar
          </button>
        </div>
      </div>

      {/* KPI Metrics — all metrics, role-gated */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        <Kpi label="Due This Month" value={fmt(m.dueThisMonth, currency)} icon={<Clock className="h-4 w-4" />} color="amber" />
        <Kpi
          label="Overdue"
          value={fmt(m.overdueAmount, currency)}
          sub={m.overdueCount > 0 ? `${m.overdueCount} payment(s)` : 'none'}
          icon={<AlertTriangle className="h-4 w-4" />}
          color={m.overdueCount > 0 ? 'red' : 'green'}
        />
        <div className="rounded-lg border border-border bg-card p-4 cursor-pointer hover:border-primary/30 transition-colors" onClick={() => nav('/loans')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Loans</span>
            <div className="rounded-md p-1.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"><Landmark className="h-4 w-4" /></div>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{m.totalLoans}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {m.draftLoans > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-slate-400" /><span className="font-medium">{m.draftLoans}</span> draft</span>}
            {m.activeLoans > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-green-500" /><span className="font-medium">{m.activeLoans}</span> active</span>}
            {m.totalLoans === 0 && <span className="text-xs text-muted-foreground">No loans</span>}
          </div>
        </div>
        {/* Tasks breakdown card */}
        <div className="rounded-lg border border-border bg-card p-4 cursor-pointer hover:border-primary/30 transition-colors" onClick={() => nav('/tasks')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tasks</span>
            <div className="rounded-md p-1.5 bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400"><CheckSquare className="h-4 w-4" /></div>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{m.tasks.total}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {m.tasks.overdue > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-red-500" /><span className="font-medium text-red-600 dark:text-red-400">{m.tasks.overdue}</span> overdue</span>}
            {m.tasks.open > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-blue-500" /><span className="font-medium">{m.tasks.open}</span> open</span>}
            {m.tasks.inProgress > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-purple-500" /><span className="font-medium">{m.tasks.inProgress}</span> in progress</span>}
            {m.tasks.upcoming > 0 && <span className="flex items-center gap-1 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /><span className="font-medium">{m.tasks.upcoming}</span> upcoming</span>}
            {m.tasks.total === 0 && <span className="text-xs text-muted-foreground">No tasks</span>}
          </div>
        </div>
      </div>

      {/* Calendar Tab */}
      {tab === 'calendar' && (
        <div className="rounded-lg border border-border bg-card p-5">
          <MiniCalendar events={calendarEvents} nav={nav} />
        </div>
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
              scope={activityScope}
              onScopeChange={setActivityScope}
              canViewAll={canViewAllActivity}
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
