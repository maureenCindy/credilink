import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/api/reports.api'
import { useReportTypes, useGenerateReport } from '@/hooks/useReports'
import { usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date'
import {
  Download, Loader2, FileSpreadsheet, FileText,
  Users, Briefcase, CalendarDays, TrendingDown, AlertTriangle,
  BookOpen, CreditCard, ListChecks, Landmark, ScrollText,
} from 'lucide-react'

// ── Report registry ──

type ReportId =
  | 'investor-statement' | 'portfolio-summary'
  | 'repayment-schedule' | 'collections' | 'overdue-aging'
  | 'loan-book' | 'payment-history' | 'task-performance'
  | 'disbursements' | 'audit-trail'

interface ReportDef {
  id: ReportId
  exportType: string
  label: string
  description: string
  icon: typeof Users
  category: string
  needsDateRange: boolean
}

const REPORTS: ReportDef[] = [
  // Portfolio
  { id: 'portfolio-summary', exportType: 'PORTFOLIO_SUMMARY', label: 'Portfolio Overview', description: 'Active loans grouped by lender with exposure metrics', icon: Briefcase, category: 'Portfolio', needsDateRange: false },
  { id: 'investor-statement', exportType: 'INVESTOR_STATEMENT', label: 'Lender Statement', description: 'Per-lender loan and repayment breakdown', icon: Users, category: 'Portfolio', needsDateRange: true },
  { id: 'loan-book', exportType: 'LOAN_BOOK', label: 'Loan Book', description: 'Full loan portfolio snapshot', icon: BookOpen, category: 'Portfolio', needsDateRange: false },
  // Financial
  { id: 'repayment-schedule', exportType: 'REPAYMENT_SCHEDULE', label: 'Repayment Schedule', description: 'Upcoming repayments across all loans', icon: CalendarDays, category: 'Financial', needsDateRange: true },
  { id: 'collections', exportType: 'COLLECTIONS', label: 'Collections', description: 'Expected vs actual collections', icon: TrendingDown, category: 'Financial', needsDateRange: true },
  { id: 'overdue-aging', exportType: 'OVERDUE_AGING', label: 'Overdue & Aging', description: 'Overdue repayments categorised by days overdue', icon: AlertTriangle, category: 'Financial', needsDateRange: false },
  { id: 'payment-history', exportType: 'PAYMENT_HISTORY', label: 'Payment History', description: 'All recorded payments with method breakdown', icon: CreditCard, category: 'Financial', needsDateRange: true },
  { id: 'disbursements', exportType: 'DISBURSEMENTS', label: 'Disbursements', description: 'Loan activations with amounts and terms', icon: Landmark, category: 'Financial', needsDateRange: true },
  // Operations
  { id: 'task-performance', exportType: 'TASK_PERFORMANCE', label: 'Task Performance', description: 'Task completion rates and resolution times', icon: ListChecks, category: 'Operations', needsDateRange: true },
  { id: 'audit-trail', exportType: 'AUDIT_TRAIL', label: 'Audit Trail', description: 'System activity log', icon: ScrollText, category: 'Operations', needsDateRange: false },
]

const CATEGORIES = ['Portfolio', 'Financial', 'Operations']

// ── Date presets ──

type DatePreset = 'this-month' | 'last-month' | 'this-quarter' | 'ytd' | 'custom'

const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: 'this-month', label: 'This Month' },
  { key: 'last-month', label: 'Last Month' },
  { key: 'this-quarter', label: 'This Quarter' },
  { key: 'ytd', label: 'Year to Date' },
  { key: 'custom', label: 'Custom' },
]

function getPresetDates(preset: DatePreset): { from: string; to: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const toStr = (d: Date) => d.toISOString().slice(0, 10)

  switch (preset) {
    case 'this-month':
      return { from: toStr(new Date(y, m, 1)), to: toStr(now) }
    case 'last-month':
      return { from: toStr(new Date(y, m - 1, 1)), to: toStr(new Date(y, m, 0)) }
    case 'this-quarter': {
      const qStart = Math.floor(m / 3) * 3
      return { from: toStr(new Date(y, qStart, 1)), to: toStr(now) }
    }
    case 'ytd':
      return { from: toStr(new Date(y, 0, 1)), to: toStr(now) }
    case 'custom':
    default:
      return { from: monthsAgo(3), to: today() }
  }
}

const FORMAT_LABELS: Record<string, { label: string; icon: typeof FileText }> = {
  CSV: { label: 'CSV', icon: FileText },
  XLSX: { label: 'Excel', icon: FileSpreadsheet },
  PDF: { label: 'PDF', icon: FileText },
}

// ── Helpers ──

function today() { return new Date().toISOString().slice(0, 10) }
function monthsAgo(n: number) {
  const d = new Date()
  d.setMonth(d.getMonth() - n)
  return d.toISOString().slice(0, 10)
}
// ── Main component ──

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<ReportId>('portfolio-summary')
  const [datePreset, setDatePreset] = useState<DatePreset>('this-month')
  const [dateFrom, setDateFrom] = useState(() => getPresetDates('this-month').from)
  const [dateTo, setDateTo] = useState(() => getPresetDates('this-month').to)

  const applyPreset = (preset: DatePreset) => {
    setDatePreset(preset)
    if (preset !== 'custom') {
      const { from, to } = getPresetDates(preset)
      setDateFrom(from)
      setDateTo(to)
    }
  }

  const { can } = usePermissions()
  const { data: typesData } = useReportTypes()
  const generateReport = useGenerateReport()
  const allowedFormats = typesData?.data?.allowedFormats ?? ['CSV']

  const report = REPORTS.find((r) => r.id === activeReport)!

  function handleExport(format: string) {
    generateReport.mutate({
      type: report.exportType,
      format,
      dateFrom: report.needsDateRange ? dateFrom : undefined,
      dateTo: report.needsDateRange ? dateTo : undefined,
    })
  }

  return (
    <div className="space-y-4 lg:space-y-0 lg:flex lg:gap-6">
      {/* Left sidebar — horizontal scroll on mobile, vertical on lg+ */}
      <div className="shrink-0 lg:w-56">
        <h1 className="text-lg font-bold tracking-tight">Reports</h1>
        <p className="mb-4 text-xs text-muted-foreground">View and export portfolio reports</p>

        <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-0 lg:space-y-4 lg:overflow-x-visible lg:pb-0">
          {/* Mobile: flat list of report buttons */}
          <div className="flex gap-1.5 lg:hidden">
            {REPORTS.map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveReport(r.id)}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors',
                  activeReport === r.id
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <r.icon className="h-3.5 w-3.5 shrink-0" />
                {r.label}
              </button>
            ))}
          </div>
          {/* Desktop: categorised sidebar */}
          {CATEGORIES.map((cat) => (
            <div key={cat} className="hidden lg:block">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{cat}</p>
              <div className="space-y-0.5">
                {REPORTS.filter((r) => r.category === cat).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setActiveReport(r.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors',
                      activeReport === r.id
                        ? 'bg-primary/10 font-medium text-primary'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <r.icon className="h-3.5 w-3.5 shrink-0" />
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Main content */}
      <div className="min-w-0 flex-1 space-y-4">
        {/* Header bar */}
        <div className="flex flex-col gap-3 rounded-lg border bg-card px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold">{report.label}</h2>
            <p className="text-xs text-muted-foreground">{report.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {report.needsDateRange && (
              <div className="flex flex-wrap items-center gap-1.5">
                {DATE_PRESETS.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => applyPreset(p.key)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                      datePreset === p.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {p.label}
                  </button>
                ))}
                {datePreset === 'custom' && (
                  <div className="flex items-center gap-1.5">
                    <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 rounded-md border bg-background px-2 text-[11px]" />
                    <span className="text-[11px] text-muted-foreground">to</span>
                    <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 rounded-md border bg-background px-2 text-[11px]" />
                  </div>
                )}
              </div>
            )}
            {allowedFormats.map((fmt) => {
              const exportAction = fmt === 'PDF' ? 'Export PDF' : 'Export CSV'
              if (!can('reports', exportAction)) return null
              const info = FORMAT_LABELS[fmt]
              return (
                <button
                  key={fmt}
                  onClick={() => handleExport(fmt)}
                  disabled={generateReport.isPending}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
                  title={`Export as ${info?.label ?? fmt}`}
                >
                  {generateReport.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {info?.label ?? fmt}
                </button>
              )
            })}
          </div>
        </div>

        {/* Report content */}
        <ReportContent
          reportId={activeReport}
          dateFrom={dateFrom}
          dateTo={dateTo}
        />
      </div>
    </div>
  )
}

// ── Report content router ──

function ReportContent({ reportId, dateFrom, dateTo }: { reportId: ReportId; dateFrom: string; dateTo: string }) {
  switch (reportId) {
    case 'investor-statement': return <LenderStatementView dateFrom={dateFrom} dateTo={dateTo} />
    case 'portfolio-summary': return <PortfolioSummaryView />
    case 'repayment-schedule': return <RepaymentScheduleView dateFrom={dateFrom} dateTo={dateTo} />
    case 'collections': return <CollectionsView dateFrom={dateFrom} dateTo={dateTo} />
    case 'overdue-aging': return <OverdueAgingView />
    case 'loan-book': return <LoanBookView />
    case 'payment-history': return <PaymentHistoryView dateFrom={dateFrom} dateTo={dateTo} />
    case 'task-performance': return <TaskPerformanceView dateFrom={dateFrom} dateTo={dateTo} />
    case 'disbursements': return <DisbursementsView dateFrom={dateFrom} dateTo={dateTo} />
    case 'audit-trail': return <AuditTrailView />
    default: return null
  }
}

// ── Shared components ──

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

function ReportSkeleton() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1,2,3,4].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />)}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}

function EmptyReport({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed py-16 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}

const TH = 'px-3 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground'
const TD = 'px-3 py-2.5 text-[13px]'

// ── Individual report views ──

function LenderStatementView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'investor-statement', { dateFrom, dateTo }],
    queryFn: () => reportsApi.investorStatement({ dateFrom, dateTo }).then((r) => r.data),
  })
  const statements = data?.data ?? []

  if (isLoading) return <ReportSkeleton />
  if (statements.length === 0) return <EmptyReport message="No investor data found for this period." />

  return (
    <div className="space-y-6">
      {statements.map((stmt) => (
        <div key={stmt.investorCode} className="rounded-lg border bg-card shadow-sm">
          <div className="border-b px-5 py-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{stmt.investorName}</p>
                <p className="text-[11px] text-muted-foreground">{stmt.investorCode}</p>
              </div>
              <div className="text-right text-[11px] text-muted-foreground">
                {formatDate(stmt.periodFrom)} — {formatDate(stmt.periodTo)}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 px-5 py-3 sm:grid-cols-3 lg:grid-cols-5">
            <SummaryCard label="Total Funded" value={Number(stmt.summary.totalFunded).toLocaleString()} />
            <SummaryCard label="Total Repaid" value={Number(stmt.summary.totalRepaid).toLocaleString()} />
            <SummaryCard label="Outstanding" value={Number(stmt.summary.totalOutstanding).toLocaleString()} />
            <SummaryCard label="Active Loans" value={String(stmt.summary.activeLoans)} />
            <SummaryCard label="On-Time Rate" value={`${stmt.summary.onTimeRate}%`} />
          </div>
          {stmt.loans.length > 0 && (
            <div className="overflow-auto border-t">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b bg-muted/50">
                  <th className={TH}>Loan</th><th className={TH}>Status</th><th className={TH}>Currency</th>
                  <th className={cn(TH, 'text-right')}>Principal</th><th className={cn(TH, 'text-right')}>Repaid</th>
                  <th className={cn(TH, 'text-right')}>Outstanding</th><th className={TH}>Next Due</th>
                </tr></thead>
                <tbody>
                  {stmt.loans.map((l) => (
                    <tr key={l.loanCode} className="border-b last:border-0 hover:bg-muted/30">
                      <td className={cn(TD, 'font-medium')}>{l.loanCode}</td>
                      <td className={TD}><StatusBadge status={l.status} /></td>
                      <td className={TD}>{l.currency}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.principal).toLocaleString()}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.totalRepaid).toLocaleString()}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.outstanding).toLocaleString()}</td>
                      <td className={TD}>{l.nextDueDate ? `${formatDate(l.nextDueDate)} (${Number(l.nextDueAmount).toLocaleString()})` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function PortfolioSummaryView() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'portfolio-summary'],
    queryFn: () => reportsApi.portfolioSummary().then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report) return <EmptyReport message="No portfolio data." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Total Exposure" value={Number(report.totalExposure).toLocaleString()} />
        <SummaryCard label="Total Lenders" value={String(report.totalInvestors)} />
        <SummaryCard label="Active Loans" value={String(report.activeLoans)} />
        <SummaryCard label="On-Time Rate" value={`${report.overallOnTimeRate}%`} />
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Lender</th><th className={TH}>Code</th><th className={cn(TH, 'text-right')}>Active Loans</th>
            <th className={cn(TH, 'text-right')}>Exposure</th><th className={cn(TH, 'text-right')}>Exposure %</th>
            <th className={cn(TH, 'text-right')}>Repaid</th><th className={cn(TH, 'text-right')}>Outstanding</th>
            <th className={cn(TH, 'text-right')}>On-Time %</th>
          </tr></thead>
          <tbody>
            {report.lenders.map((r) => (
              <tr key={r.investorCode} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{r.investorName}</td>
                <td className={cn(TD, 'text-muted-foreground')}>{r.investorCode}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{r.activeLoans}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.totalExposure).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{r.exposurePercent}%</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.totalRepaid).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.outstanding).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{r.onTimeRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RepaymentScheduleView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'repayment-schedule', { dateFrom, dateTo }],
    queryFn: () => reportsApi.repaymentSchedule({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.entries.length === 0) return <EmptyReport message="No repayments due in this period." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Total Due" value={Number(report.totalDue).toLocaleString()} />
        <SummaryCard label="Total Paid" value={Number(report.totalPaid).toLocaleString()} />
        <SummaryCard label="Outstanding" value={Number(report.totalOutstanding).toLocaleString()} />
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Period</th>
            <th className={TH}>Due Date</th><th className={TH}>Currency</th>
            <th className={cn(TH, 'text-right')}>Expected</th><th className={cn(TH, 'text-right')}>Paid</th>
            <th className={cn(TH, 'text-right')}>Outstanding</th><th className={TH}>Status</th>
          </tr></thead>
          <tbody>
            {report.entries.map((r, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{r.loanCode}</td>
                <td className={TD}>{r.investorName}</td>
                <td className={cn(TD, 'text-center')}>{r.periodNumber}</td>
                <td className={TD}>{formatDate(r.dueDate)}</td>
                <td className={TD}>{r.currency}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.expectedAmount).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.actualPaid).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.outstanding).toLocaleString()}</td>
                <td className={TD}><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CollectionsView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'collections', { dateFrom, dateTo }],
    queryFn: () => reportsApi.collections({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.entries.length === 0) return <EmptyReport message="No collections data for this period." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Expected" value={Number(report.totalExpected).toLocaleString()} />
        <SummaryCard label="Collected" value={Number(report.totalCollected).toLocaleString()} />
        <SummaryCard label="Shortfall" value={Number(report.shortfall).toLocaleString()} />
        <SummaryCard label="Collection Rate" value={`${report.collectionRate}%`} />
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Currency</th>
            <th className={TH}>Period</th><th className={TH}>Due Date</th>
            <th className={cn(TH, 'text-right')}>Expected</th><th className={cn(TH, 'text-right')}>Collected</th>
            <th className={cn(TH, 'text-right')}>Shortfall</th><th className={TH}>Status</th>
          </tr></thead>
          <tbody>
            {report.entries.map((r, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{r.loanCode}</td>
                <td className={TD}>{r.investorName}</td>
                <td className={TD}>{r.currency}</td>
                <td className={cn(TD, 'text-center')}>{r.periodNumber}</td>
                <td className={TD}>{formatDate(r.dueDate)}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.expected).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.collected).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums', Number(r.shortfall) > 0 && 'text-red-600 font-medium')}>
                  {Number(r.shortfall).toLocaleString()}
                </td>
                <td className={TD}><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function OverdueAgingView() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'overdue-aging'],
    queryFn: () => reportsApi.overdueAging().then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.entries.length === 0) return <EmptyReport message="No overdue repayments. Great job!" />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {report.buckets.map((b) => (
          <SummaryCard key={b.label} label={b.label} value={String(b.count)} sub={`${Number(b.amount).toLocaleString()} outstanding`} />
        ))}
      </div>
      <div className="flex items-center gap-3 rounded-lg border bg-red-50 px-4 py-3 dark:bg-red-950/20">
        <AlertTriangle className="h-4 w-4 text-red-600" />
        <div>
          <p className="text-sm font-medium text-red-700 dark:text-red-400">
            {report.overdueCount} overdue repayment{report.overdueCount !== 1 ? 's' : ''} totaling {Number(report.totalOverdue).toLocaleString()}
          </p>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Currency</th>
            <th className={TH}>Due Date</th><th className={cn(TH, 'text-right')}>Expected</th>
            <th className={cn(TH, 'text-right')}>Outstanding</th><th className={cn(TH, 'text-right')}>Days Overdue</th>
            <th className={TH}>Bucket</th>
          </tr></thead>
          <tbody>
            {report.entries.map((r, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{r.loanCode}</td>
                <td className={TD}>{r.investorName}</td>
                <td className={TD}>{r.currency}</td>
                <td className={TD}>{formatDate(r.dueDate)}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(r.expectedAmount).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums text-red-600 font-medium')}>{Number(r.outstanding).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums font-medium')}>{r.daysOverdue}</td>
                <td className={TD}>
                  <span className={cn(
                    'rounded-full px-2 py-px text-[10px] font-medium',
                    r.bucket === '90+ days' ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' :
                    r.bucket === '61-90 days' ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300' :
                    r.bucket === '31-60 days' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' :
                    'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300'
                  )}>{r.bucket}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function LoanBookView() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'loan-book'],
    queryFn: () => reportsApi.loanBook().then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.loans.length === 0) return <EmptyReport message="No loans in the portfolio." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Total Loans" value={String(report.totalLoans)} />
        <SummaryCard label="Total Principal" value={Number(report.totalPrincipal).toLocaleString()} />
        {report.statusBreakdown.map((s) => (
          <SummaryCard key={s.status} label={s.status} value={String(s.count)} sub={`${Number(s.principal).toLocaleString()} principal`} />
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Status</th>
            <th className={TH}>Currency</th><th className={cn(TH, 'text-right')}>Principal</th>
            <th className={cn(TH, 'text-right')}>Rate</th><th className={TH}>Model</th>
            <th className={TH}>Disbursed</th><th className={TH}>Maturity</th>
            <th className={cn(TH, 'text-right')}>Repaid</th><th className={cn(TH, 'text-right')}>Outstanding</th>
          </tr></thead>
          <tbody>
            {report.loans.map((l) => (
              <tr key={l.loanCode} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{l.loanCode}</td>
                <td className={TD}>{l.investorName}</td>
                <td className={TD}><StatusBadge status={l.status} /></td>
                <td className={TD}>{l.currency}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.principal).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.interestRate)}%</td>
                <td className={cn(TD, 'text-[11px] text-muted-foreground')}>{l.interestModel.replace(/_/g, ' ')}</td>
                <td className={TD}>{formatDate(l.disbursementDate)}</td>
                <td className={TD}>{formatDate(l.maturityDate)}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.totalRepaid).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.outstanding).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function PaymentHistoryView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'payment-history', { dateFrom, dateTo }],
    queryFn: () => reportsApi.paymentHistory({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.payments.length === 0) return <EmptyReport message="No payments recorded in this period." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Total Amount" value={Number(report.totalAmount).toLocaleString()} />
        <SummaryCard label="Payment Count" value={String(report.paymentCount)} />
        {report.methodBreakdown.map((m) => (
          <SummaryCard key={m.method} label={m.method || 'Unknown'} value={String(m.count)} sub={Number(m.amount).toLocaleString()} />
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Date</th><th className={TH}>Loan</th><th className={TH}>Lender</th>
            <th className={cn(TH, 'text-right')}>Amount</th><th className={TH}>Currency</th>
            <th className={TH}>Method</th><th className={TH}>Reference</th><th className={TH}>Status</th>
            <th className={TH}>Recorded By</th>
          </tr></thead>
          <tbody>
            {report.payments.map((p, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={TD}>{formatDate(p.paymentDate)}</td>
                <td className={cn(TD, 'font-medium')}>{p.loanCode}</td>
                <td className={TD}>{p.investorName}</td>
                <td className={cn(TD, 'text-right tabular-nums font-medium')}>{Number(p.amount).toLocaleString()}</td>
                <td className={TD}>{p.currency}</td>
                <td className={TD}>{p.method}</td>
                <td className={cn(TD, 'font-mono text-[11px]')}>{p.reference || '—'}</td>
                <td className={TD}><StatusBadge status={p.status} /></td>
                <td className={cn(TD, 'text-muted-foreground')}>{p.recordedBy || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function TaskPerformanceView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'task-performance', { dateFrom, dateTo }],
    queryFn: () => reportsApi.taskPerformance({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.tasks.length === 0) return <EmptyReport message="No tasks created in this period." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <SummaryCard label="Total Tasks" value={String(report.totalTasks)} />
        <SummaryCard label="Completed" value={String(report.completedCount)} />
        <SummaryCard label="Overdue" value={String(report.overdueCount)} />
        <SummaryCard label="Completion Rate" value={`${report.completionRate}%`} />
        <SummaryCard label="Avg Resolution" value={report.avgResolutionDays != null ? `${report.avgResolutionDays} days` : '—'} />
      </div>
      {report.categoryBreakdown.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {report.categoryBreakdown.map((c) => (
            <SummaryCard key={c.category} label={c.category} value={String(c.count)} sub={`${c.completedCount} completed`} />
          ))}
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Title</th><th className={TH}>Category</th><th className={TH}>Assigned To</th>
            <th className={TH}>Status</th><th className={TH}>Priority</th><th className={TH}>Due Date</th>
            <th className={cn(TH, 'text-right')}>Days to Complete</th>
          </tr></thead>
          <tbody>
            {report.tasks.map((t, i) => (
              <tr key={i} className={cn('border-b last:border-0 hover:bg-muted/30', t.isOverdue && 'bg-red-50/50 dark:bg-red-950/10')}>
                <td className={cn(TD, 'font-medium')}>{t.title}</td>
                <td className={cn(TD, 'text-muted-foreground')}>{t.category || '—'}</td>
                <td className={TD}>{t.assignedTo || '—'}</td>
                <td className={TD}><StatusBadge status={t.status} /></td>
                <td className={TD}><PriorityBadge priority={t.priority} /></td>
                <td className={cn(TD, t.isOverdue && 'text-red-600 font-medium')}>{formatDate(t.dueDate)}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{t.daysToComplete ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DisbursementsView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'disbursements', { dateFrom, dateTo }],
    queryFn: () => reportsApi.disbursements({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.disbursements.length === 0) return <EmptyReport message="No disbursements in this period." />

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <SummaryCard label="Total Disbursed" value={Number(report.totalDisbursed).toLocaleString()} />
        <SummaryCard label="Disbursement Count" value={String(report.disbursementCount)} />
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Currency</th>
            <th className={cn(TH, 'text-right')}>Principal</th><th className={cn(TH, 'text-right')}>Rate</th>
            <th className={TH}>Model</th><th className={TH}>Disbursement</th><th className={TH}>Maturity</th>
            <th className={TH}>Periods</th><th className={TH}>Status</th>
          </tr></thead>
          <tbody>
            {report.disbursements.map((d, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium')}>{d.loanCode}</td>
                <td className={TD}>{d.investorName}</td>
                <td className={TD}>{d.currency}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(d.principal).toLocaleString()}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(d.interestRate)}%</td>
                <td className={cn(TD, 'text-[11px] text-muted-foreground')}>{d.interestModel.replace(/_/g, ' ')}</td>
                <td className={TD}>{formatDate(d.disbursementDate)}</td>
                <td className={TD}>{formatDate(d.maturityDate)}</td>
                <td className={cn(TD, 'text-center')}>{d.repaymentPeriods}</td>
                <td className={TD}><StatusBadge status={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function AuditTrailView() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'audit-trail'],
    queryFn: () => reportsApi.auditTrail().then((r) => r.data),
  })
  const report = data?.data

  if (isLoading) return <ReportSkeleton />
  if (!report || report.entries.length === 0) return <EmptyReport message="No audit entries." />

  return (
    <div className="space-y-4">
      <SummaryCard label="Total Entries" value={String(report.totalEntries)} />
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Timestamp</th><th className={TH}>User</th><th className={TH}>Action</th>
            <th className={TH}>Entity Type</th><th className={TH}>Description</th>
          </tr></thead>
          <tbody>
            {report.entries.map((e, i) => (
              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'text-muted-foreground whitespace-nowrap')}>{formatDate(e.timestamp)}</td>
                <td className={TD}>{e.userEmail || '—'}</td>
                <td className={TD}><StatusBadge status={e.action} /></td>
                <td className={TD}>{e.entityType}</td>
                <td className={cn(TD, 'text-muted-foreground max-w-xs truncate')}>{e.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Badges ──

const STATUS_BADGE_COLORS: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  MATURED: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  CLOSED: 'bg-muted text-muted-foreground',
  DEFAULTED: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  RESTRUCTURED: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
  DRAFT: 'bg-muted text-muted-foreground',
  PAID: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  PARTIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  PENDING: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300',
  OVERDUE: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  APPROVED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  REJECTED: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  OPEN: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  IN_PROGRESS: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  COMPLETED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  CANCELLED: 'bg-muted text-muted-foreground',
  CREATE: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  UPDATE: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  DELETE: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  LOGIN: 'bg-muted text-muted-foreground',
  EXPORT: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
  APPROVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  REJECT: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
}

function StatusBadge({ status }: { status: string }) {
  const color = STATUS_BADGE_COLORS[status] ?? 'bg-muted text-muted-foreground'
  return (
    <span className={cn('inline-block rounded-full px-2 py-px text-[10px] font-medium whitespace-nowrap', color)}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}

const PRIORITY_BADGE_COLORS: Record<string, string> = {
  LOW: 'bg-muted text-muted-foreground',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  HIGH: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  URGENT: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
}

function PriorityBadge({ priority }: { priority: string }) {
  const color = PRIORITY_BADGE_COLORS[priority] ?? 'bg-muted text-muted-foreground'
  return (
    <span className={cn('inline-block rounded-full px-2 py-px text-[10px] font-medium', color)}>
      {priority}
    </span>
  )
}
