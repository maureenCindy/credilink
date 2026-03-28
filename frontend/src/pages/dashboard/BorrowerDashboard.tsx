import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  DollarSign, Clock, AlertTriangle, Landmark, Plus, CreditCard, Users,
  TrendingUp, CheckSquare, FileText, Eye, Calendar as CalendarIcon
} from 'lucide-react'
import apiClient from '@/api/client'
import { SampleDataBanner } from '@/components/portfolio/SampleDataBanner'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useViewingAsRole, usePortfolioStore } from '@/stores/portfolio.store'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday } from 'date-fns'

// ── Types ──

interface Summary { totalOwed: number; dueThisMonth: number; overdueAmount: number; overdueCount: number; activeLoans: number; totalLenders: number; collectedThisMonth: number; pendingTasks: number; repaymentRate: number }
interface Payment { id: string; loanCode: string; lenderName: string; amount: number; currency: string; dueDate: string; status: string }
interface Lender { id: string; name: string; initials: string; activeLoans: number; totalOutstanding: number; currency: string }
interface RecentPay { id: string; loanCode: string; lenderName: string; amount: number; currency: string; paidDate: string; status: string }
interface Task { id: string; title: string; dueDate: string | null; priority: string | null; status: string }
interface CalEvent { date: string; type: string; label: string; amount: number | null; currency: string | null; status: string }
interface Activity { timestamp: string; action: string; description: string; entityType: string | null }
interface Data { role: string; userName: string; summary: Summary; upcomingPayments: Payment[]; lenders: Lender[]; recentPayments: RecentPay[]; tasks: Task[]; calendarEvents: CalEvent[]; activityLog: Activity[] }

const fmt = (n: number, c = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency: c, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)

function Badge({ status }: { status: string }) {
  const m: Record<string, string> = { OVERDUE: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300', PARTIAL: 'bg-amber-100 text-amber-700', PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', PAID: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300', OPEN: 'bg-blue-100 text-blue-700', IN_PROGRESS: 'bg-purple-100 text-purple-700' }
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${m[status] || m.PENDING}`}>{status.replace('_', ' ')}</span>
}

function Kpi({ label, value, sub, icon, color }: { label: string; value: string; sub?: string; icon: React.ReactNode; color: string }) {
  const c: Record<string, string> = { blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400', amber: 'bg-amber-50 text-amber-600', red: 'bg-red-50 text-red-600', green: 'bg-green-50 text-green-600', slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400', purple: 'bg-purple-50 text-purple-600' }
  return (<div className="rounded-lg border border-border bg-card p-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-muted-foreground">{label}</span><div className={`rounded-md p-1.5 ${c[color] || c.slate}`}>{icon}</div></div><p className="mt-2 text-2xl font-bold text-foreground">{value}</p>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>)
}

function Card({ title, link, linkLabel, empty, children }: { title: string; link?: () => void; linkLabel?: string; empty?: string; children?: React.ReactNode }) {
  return (<div className="rounded-lg border border-border bg-card"><div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 className="text-sm font-semibold text-foreground">{title}</h2>{link && <button onClick={link} className="text-xs text-primary hover:underline">{linkLabel}</button>}</div>{children || <div className="px-5 py-8 text-center text-sm text-muted-foreground">{empty || 'No data'}</div>}</div>)
}

function Btn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return <button onClick={onClick} className="flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent transition-colors">{icon}{label}</button>
}

// ── Calendar ──

function Cal({ events }: { events: CalEvent[] }) {
  const [month, setMonth] = useState(new Date())
  const ms = startOfMonth(month), me = endOfMonth(month)
  const days = eachDayOfInterval({ start: ms, end: me })
  const pad = getDay(ms)
  const byDate = events.reduce<Record<string, CalEvent[]>>((a, e) => { (a[e.date] ??= []).push(e); return a }, {})
  const tc: Record<string, string> = { OVERDUE: 'bg-red-500', PAYMENT_DUE: 'bg-amber-500', PAID: 'bg-green-500', MATURITY: 'bg-blue-500' }

  return (<div>
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-sm font-semibold">{format(month, 'MMMM yyyy')}</h2>
      <div className="flex gap-1">
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1))} className="rounded px-2 py-1 text-xs hover:bg-accent">&larr;</button>
        <button onClick={() => setMonth(new Date())} className="rounded px-2 py-1 text-xs hover:bg-accent">Today</button>
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1))} className="rounded px-2 py-1 text-xs hover:bg-accent">&rarr;</button>
      </div>
    </div>
    <div className="flex gap-4 mb-3 text-[10px] text-muted-foreground">
      <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />Overdue</span>
      <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Due</span>
      <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-green-500" />Paid</span>
      <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />Maturity</span>
    </div>
    <div className="grid grid-cols-7 text-center text-[10px] font-medium text-muted-foreground mb-1">
      {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <div key={d}>{d}</div>)}
    </div>
    <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
      {Array.from({ length: pad }).map((_, i) => <div key={`p${i}`} className="bg-card p-1 h-16" />)}
      {days.map(day => {
        const k = format(day, 'yyyy-MM-dd'), de = byDate[k] || []
        return (<div key={k} className={`bg-card p-1 h-16 ${isToday(day) ? 'ring-2 ring-primary ring-inset' : ''} ${!isSameMonth(day, month) ? 'opacity-40' : ''}`}>
          <div className="text-[11px] font-medium">{format(day, 'd')}</div>
          <div className="mt-0.5 space-y-0.5">
            {de.slice(0, 2).map((e, i) => <div key={i} className={`h-1.5 w-full rounded-full ${tc[e.type] || 'bg-slate-400'}`} title={`${e.label}: ${e.amount ? fmt(e.amount, e.currency || 'USD') : ''}`} />)}
            {de.length > 2 && <div className="text-[9px] text-muted-foreground">+{de.length - 2}</div>}
          </div>
        </div>)
      })}
    </div>
  </div>)
}

// ── KPI configs per role ──

function kpis(role: string, s: Summary) {
  const i4 = <DollarSign className="h-4 w-4" />
  switch (role) {
    case 'FINANCE': return [
      { label: 'Total Owed', value: fmt(s.totalOwed), icon: i4, color: 'blue' },
      { label: 'Due This Month', value: fmt(s.dueThisMonth), icon: <Clock className="h-4 w-4" />, color: 'amber' },
      { label: 'Overdue', value: fmt(s.overdueAmount), sub: s.overdueCount > 0 ? `${s.overdueCount} payment(s)` : undefined, icon: <AlertTriangle className="h-4 w-4" />, color: s.overdueCount > 0 ? 'red' : 'green' },
      { label: 'Collected This Month', value: fmt(s.collectedThisMonth), icon: <TrendingUp className="h-4 w-4" />, color: 'green' },
    ]
    case 'LOAN_OFFICER': return [
      { label: 'Active Loans', value: String(s.activeLoans), icon: <Landmark className="h-4 w-4" />, color: 'blue' },
      { label: 'Pending Tasks', value: String(s.pendingTasks), icon: <CheckSquare className="h-4 w-4" />, color: 'purple' },
      { label: 'Overdue Alerts', value: String(s.overdueCount), icon: <AlertTriangle className="h-4 w-4" />, color: s.overdueCount > 0 ? 'red' : 'green' },
      { label: 'Total Lenders', value: String(s.totalLenders), icon: <Users className="h-4 w-4" />, color: 'slate' },
    ]
    case 'AUDITOR': return [
      { label: 'Active Loans', value: String(s.activeLoans), icon: <Landmark className="h-4 w-4" />, color: 'blue' },
      { label: 'Total Outstanding', value: fmt(s.totalOwed), icon: i4, color: 'slate' },
      { label: 'Repayment Rate', value: `${s.repaymentRate.toFixed(0)}%`, icon: <TrendingUp className="h-4 w-4" />, color: s.repaymentRate >= 80 ? 'green' : 'amber' },
      { label: 'Overdue', value: String(s.overdueCount), icon: <AlertTriangle className="h-4 w-4" />, color: s.overdueCount > 0 ? 'red' : 'green' },
    ]
    case 'LENDER': return [
      { label: 'My Outstanding', value: fmt(s.totalOwed), icon: i4, color: 'blue' },
      { label: 'Next Due', value: fmt(s.dueThisMonth), icon: <Clock className="h-4 w-4" />, color: 'amber' },
    ]
    default: return [
      { label: 'Total Owed', value: fmt(s.totalOwed), icon: i4, color: 'blue' },
      { label: 'Due This Month', value: fmt(s.dueThisMonth), icon: <Clock className="h-4 w-4" />, color: 'amber' },
      { label: 'Overdue', value: fmt(s.overdueAmount), sub: s.overdueCount > 0 ? `${s.overdueCount} payment(s)` : undefined, icon: <AlertTriangle className="h-4 w-4" />, color: s.overdueCount > 0 ? 'red' : 'green' },
      { label: 'Active Loans', value: String(s.activeLoans), sub: `${s.totalLenders} lender(s)`, icon: <Landmark className="h-4 w-4" />, color: 'slate' },
    ]
  }
}

// ── Main ──

export default function BorrowerDashboardPage() {
  const nav = useNavigate()
  const [tab, setTab] = useState<'overview' | 'calendar'>('overview')
  const viewingAs = useViewingAsRole()
  const { data: d, isLoading, isError } = useQuery({
    queryKey: ['borrower-dashboard'],
    queryFn: async () => { const { data } = await apiClient.get('/dashboard/borrower'); return data.data as Data },
    staleTime: 2 * 60_000,
  })

  if (isLoading) return <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  if (isError || !d) return <div className="p-6"><div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">Failed to load dashboard.</div></div>

  const { role: actualRole, userName, summary: s, upcomingPayments: up, lenders, recentPayments: rp, tasks, calendarEvents, activityLog } = d
  const role = viewingAs ?? actualRole  // Role switcher overrides backend role
  const k = kpis(role, s)
  const isLender = role === 'LENDER'
  const isSimulating = viewingAs !== null

  return (<div className="space-y-6 p-6">
    <SampleDataBanner />

    {/* Role simulation banner */}
    {isSimulating && (
      <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm dark:border-amber-900 dark:bg-amber-950">
        <span className="text-amber-800 dark:text-amber-200">
          Viewing as <strong>{role.replace('_', ' ')}</strong> — this is a preview of what this role sees.
        </span>
        <button onClick={() => usePortfolioStore.getState().setViewingAsRole(null)} className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-300">Reset</button>
      </div>
    )}

    {/* Header + Tabs */}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Welcome, {userName}</h1>
        <p className="text-sm text-muted-foreground">{isLender ? 'Your lending overview.' : 'Your repayment overview.'}</p>
      </div>
      {!isLender && (
        <div className="flex rounded-lg border border-border bg-card p-0.5">
          <button onClick={() => setTab('overview')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'overview' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><Eye className="mr-1.5 inline h-3.5 w-3.5" />Overview</button>
          <button onClick={() => setTab('calendar')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === 'calendar' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><CalendarIcon className="mr-1.5 inline h-3.5 w-3.5" />Calendar</button>
        </div>
      )}
    </div>

    {/* KPIs */}
    <div className={`grid gap-4 ${k.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
      {k.map(x => <Kpi key={x.label} {...x} />)}
    </div>

    {/* Calendar */}
    {tab === 'calendar' && !isLender && <div className="rounded-lg border border-border bg-card p-5"><Cal events={calendarEvents} /></div>}

    {/* Overview — role-aware */}
    {tab === 'overview' && <div className="grid gap-6 lg:grid-cols-2">

      {/* ADMIN */}
      {['ADMIN','OWNER',''].includes(role) && <>
        <Card title="Upcoming Payments" link={() => nav('/loans')} linkLabel="View all" empty="No upcoming payments. You're all caught up!">
          {up.length > 0 && <div className="divide-y divide-border">{up.map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div className="flex items-center gap-3"><Badge status={p.status} /><div><p className="text-sm font-medium">{fmt(p.amount, p.currency)} <span className="font-normal text-muted-foreground">to {p.lenderName}</span></p><p className="text-xs text-muted-foreground">{p.loanCode} &middot; Due {format(new Date(p.dueDate), 'MMM d, yyyy')}</p></div></div></div>)}</div>}
        </Card>
        <Card title="My Lenders" link={() => nav('/lenders')} linkLabel="View all" empty="No lenders yet.">
          {lenders.length > 0 && <div className="divide-y divide-border">{lenders.map(l => <div key={l.id} className="flex items-center justify-between px-5 py-3"><div className="flex items-center gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">{l.initials}</div><div><p className="text-sm font-medium">{l.name}</p><p className="text-xs text-muted-foreground">{l.activeLoans} active loan(s)</p></div></div><p className="text-sm font-medium">{fmt(l.totalOutstanding, l.currency)}</p></div>)}</div>}
        </Card>
      </>}

      {/* FINANCE */}
      {role === 'FINANCE' && <>
        <Card title="Upcoming Payments" link={() => nav('/loans')} linkLabel="View all" empty="No upcoming payments.">
          {up.length > 0 && <div className="divide-y divide-border">{up.map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div className="flex items-center gap-3"><Badge status={p.status} /><div><p className="text-sm">{fmt(p.amount, p.currency)} to {p.lenderName}</p><p className="text-xs text-muted-foreground">Due {format(new Date(p.dueDate), 'MMM d')}</p></div></div></div>)}</div>}
        </Card>
        <Card title="Recent Payments" link={() => nav('/loans')} linkLabel="View all" empty="No payments recorded.">
          {rp.length > 0 && <div className="divide-y divide-border">{rp.map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div><p className="text-sm">{fmt(p.amount, p.currency)} from {p.lenderName}</p><p className="text-xs text-muted-foreground">{p.loanCode} &middot; {format(new Date(p.paidDate), 'MMM d')}</p></div><Badge status="PAID" /></div>)}</div>}
        </Card>
      </>}

      {/* LOAN OFFICER */}
      {role === 'LOAN_OFFICER' && <>
        <Card title="My Tasks" link={() => nav('/tasks')} linkLabel="View all" empty="No open tasks.">
          {tasks.length > 0 && <div className="divide-y divide-border">{tasks.map(t => <div key={t.id} className="flex items-center justify-between px-5 py-3"><div><p className="text-sm font-medium">{t.title}</p>{t.dueDate && <p className="text-xs text-muted-foreground">Due {format(new Date(t.dueDate), 'MMM d')}</p>}</div><Badge status={t.status} /></div>)}</div>}
        </Card>
        <Card title="Upcoming Payments" link={() => nav('/loans')} linkLabel="View all" empty="No upcoming.">
          {up.length > 0 && <div className="divide-y divide-border">{up.slice(0, 5).map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div className="flex items-center gap-3"><Badge status={p.status} /><p className="text-sm">{fmt(p.amount, p.currency)} to {p.lenderName}</p></div></div>)}</div>}
        </Card>
      </>}

      {/* AUDITOR */}
      {role === 'AUDITOR' && <>
        <Card title="Recent Activity" empty="No recent activity.">
          {activityLog.length > 0 && <div className="divide-y divide-border">{activityLog.map((a, i) => <div key={i} className="px-5 py-3"><p className="text-sm">{a.description || `${a.action} on ${a.entityType}`}</p><p className="text-xs text-muted-foreground">{format(new Date(a.timestamp), 'MMM d, HH:mm')}</p></div>)}</div>}
        </Card>
        <Card title="Overdue Payments" empty="No overdue payments. Compliance looks good.">
          {up.filter(p => p.status === 'OVERDUE').length > 0 && <div className="divide-y divide-border">{up.filter(p => p.status === 'OVERDUE').map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div><p className="text-sm font-medium text-red-600">{fmt(p.amount, p.currency)} to {p.lenderName}</p><p className="text-xs text-muted-foreground">Due {format(new Date(p.dueDate), 'MMM d')}</p></div><Badge status="OVERDUE" /></div>)}</div>}
        </Card>
      </>}

      {/* LENDER */}
      {isLender && <>
        <Card title="My Loans" empty="No active loans.">
          {up.length > 0 && <div className="divide-y divide-border">{up.map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div className="flex items-center gap-3"><Badge status={p.status} /><div><p className="text-sm font-medium">{p.loanCode}</p><p className="text-xs text-muted-foreground">Due {format(new Date(p.dueDate), 'MMM d')}</p></div></div><p className="text-sm font-medium">{fmt(p.amount, p.currency)}</p></div>)}</div>}
        </Card>
        <Card title="Payment History" empty="No payments received yet.">
          {rp.length > 0 && <div className="divide-y divide-border">{rp.map(p => <div key={p.id} className="flex items-center justify-between px-5 py-3"><div><p className="text-sm font-medium">{fmt(p.amount, p.currency)}</p><p className="text-xs text-muted-foreground">{format(new Date(p.paidDate), 'MMM d, yyyy')}</p></div><Badge status="PAID" /></div>)}</div>}
        </Card>
      </>}
    </div>}

    {/* Quick Actions */}
    {!['AUDITOR', 'LENDER'].includes(role) && <div className="rounded-lg border border-border bg-card p-5">
      <h2 className="mb-3 text-sm font-semibold">Quick Actions</h2>
      <div className="flex flex-wrap gap-3">
        {['ADMIN','OWNER',''].includes(role) && <><Btn icon={<CreditCard className="h-4 w-4" />} label="Record Payment" onClick={() => nav('/loans')} /><Btn icon={<Users className="h-4 w-4" />} label="Add Lender" onClick={() => nav('/lenders/new')} /><Btn icon={<Plus className="h-4 w-4" />} label="New Loan" onClick={() => nav('/loans/new')} /></>}
        {role === 'FINANCE' && <><Btn icon={<CreditCard className="h-4 w-4" />} label="Record Payment" onClick={() => nav('/loans')} /><Btn icon={<FileText className="h-4 w-4" />} label="Export Report" onClick={() => nav('/reports')} /></>}
        {role === 'LOAN_OFFICER' && <><Btn icon={<Plus className="h-4 w-4" />} label="New Loan" onClick={() => nav('/loans/new')} /><Btn icon={<Users className="h-4 w-4" />} label="Add Lender" onClick={() => nav('/lenders/new')} /><Btn icon={<CheckSquare className="h-4 w-4" />} label="My Tasks" onClick={() => nav('/tasks')} /></>}
      </div>
    </div>}

    {isLender && <div className="rounded-lg border border-border bg-card p-5 text-center"><button className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">Download Statement</button></div>}
  </div>)
}
