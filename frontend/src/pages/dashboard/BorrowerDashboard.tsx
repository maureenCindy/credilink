import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock, AlertTriangle, Landmark, Users,
  TrendingUp, CheckSquare, FileText, Eye, Calendar as CalendarIcon,
  ShieldCheck, ArrowRight, CheckCircle2, CircleDot, Timer,
  Plus
} from 'lucide-react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday, formatDistanceToNow } from 'date-fns'
import { useDashboard } from '@/hooks/useDashboard'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { usePortfolios, usePortfolioStore, usePortfolioCurrency } from '@/stores/portfolio.store'
import { formatCurrency } from '@/lib/format'
import { lazy, Suspense } from 'react'

const GettingStartedPage = lazy(() => import('@/pages/onboarding/GettingStartedPage'))
import type {
  ActivityEntry, DashboardCalEvent,
  AttentionTask, UpcomingTask as UpcomingTaskType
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

function Section({ title, icon, count, link, linkLabel, empty, children }: {
  title: string; icon?: React.ReactNode; count?: number; link?: () => void; linkLabel?: string; empty?: string; children?: React.ReactNode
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
        {link && (
          <button onClick={link} className="flex items-center gap-1 text-xs text-primary hover:underline">
            {linkLabel || 'View all'}<ArrowRight className="h-3 w-3" />
          </button>
        )}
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

function TasksCard({ overdue, inProgress, upcoming, nav }: { overdue: AttentionTask[]; inProgress: UpcomingTaskType[]; upcoming: UpcomingTaskType[]; nav: ReturnType<typeof useNavigate> }) {
  const total = overdue.length + inProgress.length + upcoming.length
  if (total === 0) {
    return (
      <Section title="Tasks" icon={<CheckSquare className="h-4 w-4" />} link={() => nav('/tasks')} linkLabel="View all" empty="No tasks right now." />
    )
  }

  return (
    <Section title="Tasks" icon={<CheckSquare className="h-4 w-4" />} link={() => nav('/tasks')} linkLabel="View all" count={total}>
      <div className="divide-y divide-border">
        {/* Overdue — max 2 */}
        {overdue.slice(0, 2).map((t) => (
          <div key={t.taskId} className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30" onClick={() => nav(`/tasks/${t.taskId}`)}>
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 dark:bg-red-950"><AlertTriangle className="h-4 w-4 text-red-600" /></div>
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="text-xs text-red-500">{t.daysOverdue} days overdue{t.category ? ` · ${t.category}` : ''}</p>
              </div>
            </div>
            {t.priority && <Badge status={t.priority} />}
          </div>
        ))}
        {overdue.length > 2 && (
          <div className="px-5 py-2">
            <button onClick={() => nav('/tasks')} className="text-xs text-red-600 hover:underline dark:text-red-400">+{overdue.length - 2} more overdue</button>
          </div>
        )}

        {/* In Progress — max 2 */}
        {inProgress.slice(0, 2).map((t) => (
          <div key={t.id} className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30" onClick={() => nav(`/tasks/${t.id}`)}>
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950"><CheckSquare className="h-4 w-4 text-blue-600" /></div>
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="text-xs text-blue-500">In progress{t.category ? ` · ${t.category}` : ''}</p>
              </div>
            </div>
            <Badge status={t.status} />
          </div>
        ))}
        {inProgress.length > 2 && (
          <div className="px-5 py-2">
            <button onClick={() => nav('/tasks')} className="text-xs text-primary hover:underline">+{inProgress.length - 2} more in progress</button>
          </div>
        )}

        {/* Upcoming — max 2 */}
        {upcoming.slice(0, 2).map((t) => (
          <div key={t.id} className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30" onClick={() => nav(`/tasks/${t.id}`)}>
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 dark:bg-purple-950"><CheckSquare className="h-4 w-4 text-purple-600" /></div>
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="text-xs text-muted-foreground">{t.category ? `${t.category} · ` : ''}{t.dueDate ? `Due ${fmtShort(t.dueDate)}` : 'No due date'}</p>
              </div>
            </div>
            <Badge status={t.status} />
          </div>
        ))}
        {upcoming.length > 2 && (
          <div className="px-5 py-2">
            <button onClick={() => nav('/tasks')} className="text-xs text-primary hover:underline">+{upcoming.length - 2} more upcoming</button>
          </div>
        )}
      </div>
    </Section>
  )
}

// ── Needs Attention (pending verifications + loans awaiting action) ──

// ── Recent Activity ──

function RecentActivitySection({ entries, nav }: { entries: ActivityEntry[]; nav: ReturnType<typeof useNavigate> }) {
  const { canAccess } = usePermissions()
  if (entries.length === 0) return null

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
    <Section title="Recent Activity" icon={<Timer className="h-4 w-4" />} link={canAccess('auditlogs') ? () => nav('/audit-logs') : undefined} linkLabel="View all" count={entries.length}>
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
  const { data: d, isLoading, isError } = useDashboard()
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

  const { userName, metrics: m, needsAttention, upcoming, recentActivity, calendarEvents } = d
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

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Row 1: Tasks (left) | Quick Actions (right) */}
          <div className="grid gap-6 lg:grid-cols-2">
            <TasksCard overdue={needsAttention.overdueTasks} inProgress={upcoming.inProgressTasks} upcoming={upcoming.tasks} nav={nav} />

            <Section title="Quick Actions" icon={<ArrowRight className="h-4 w-4" />}>
              <div className="divide-y divide-border">
                <Can entity="loans" action="View">
                  <QuickAction icon={<Plus className="h-4 w-4" />} label="New Loan" onClick={() => nav('/loans/new')} />
                </Can>
                <Can entity="lenders" action="View">
                  <QuickAction icon={<Users className="h-4 w-4" />} label="Add Lender" onClick={() => nav('/lenders/new')} />
                </Can>
                <QuickAction icon={<CheckSquare className="h-4 w-4" />} label="My Tasks" onClick={() => nav('/tasks')} />
                <QuickAction icon={<TrendingUp className="h-4 w-4" />} label="Loan Calculator" onClick={() => nav('/loan-preview')} />
              </div>
            </Section>
          </div>

          {/* Row 2: Recent Activity (full width) */}
          <RecentActivitySection entries={recentActivity} nav={nav} />
        </div>
      )}
    </div>
  )
}
