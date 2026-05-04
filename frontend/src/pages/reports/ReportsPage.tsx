import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/api/reports.api'
import { useReportTypes, useGenerateReportAsync, useReportJobs, useDownloadReport } from '@/hooks/useReports'
import { usePermissions } from '@/providers/PermissionProvider'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date'
import { formatCurrency } from '@/lib/format'
import { usePortfolioCurrency } from '@/stores/portfolio.store'
import {
  Download, Loader2, FileSpreadsheet, FileText, X,
  Users, CalendarDays, BookOpen, CreditCard, Shield,
  CheckCircle2, XCircle, Clock, Wallet, TrendingUp, TrendingDown, Minus,
  ScrollText, AlertCircle,
} from 'lucide-react'
import { useActivePortfolio } from '@/stores/portfolio.store'
import apiClient from '@/api/client'
import { AuditLogReportTab } from './AuditLogReportTab'

// ── Report registry ──

type ReportId =
  | 'loan-book' | 'lender-statement'
  | 'payment-history' | 'repayment-schedule'
  | 'affordability'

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
  // My Loans
  { id: 'loan-book', exportType: 'LOAN_BOOK', label: 'Loan Book', description: 'All your loans at a glance — status, terms, and balances', icon: BookOpen, category: 'My Loans', needsDateRange: true },
  { id: 'lender-statement', exportType: 'INVESTOR_STATEMENT', label: 'Lender Statement', description: 'Per-lender breakdown of what you owe and what you\'ve paid', icon: Users, category: 'My Loans', needsDateRange: true },
  // Payments
  { id: 'payment-history', exportType: 'PAYMENT_HISTORY', label: 'Payment History', description: 'All recorded payments — amounts, dates, methods, and verification status', icon: CreditCard, category: 'Payments', needsDateRange: true },
  { id: 'repayment-schedule', exportType: 'REPAYMENT_SCHEDULE', label: 'Repayment Schedule', description: 'Upcoming repayments across all loans for a date range', icon: CalendarDays, category: 'Payments', needsDateRange: true },
  // Financial Health
  { id: 'affordability', exportType: 'AFFORDABILITY', label: 'Affordability Report', description: 'Historical view of your financial profile, DTI ratio, and borrowing capacity over time', icon: Wallet, category: 'Financial Health', needsDateRange: true },
]

const CATEGORIES = ['My Loans', 'Payments', 'Financial Health']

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

const fc = (val: number | string, currency: string) => formatCurrency(val, currency, 0)

function today() { return new Date().toISOString().slice(0, 10) }
function monthsAgo(n: number) {
  const d = new Date()
  d.setMonth(d.getMonth() - n)
  return d.toISOString().slice(0, 10)
}
// ── Main component ──

type TopTab = 'reports' | 'audit'

export default function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const topTab: TopTab = tabParam === 'audit' ? 'audit' : 'reports'
  const setTopTab = (t: TopTab) => setSearchParams(t === 'reports' ? {} : { tab: t }, { replace: true })

  const [activeReport, setActiveReport] = useState<ReportId>('loan-book')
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

  // Page-level gate. Backend enforces with @RequiresPermission(reports, ...) but without
  // this the page renders for any authenticated user and the empty data states masquerade
  // as "no data" instead of "you don't have access".
  const { canAccess, can, isLoaded: permsLoaded } = usePermissions()
  const isAllowed = !permsLoaded ? null : (canAccess('reports') && can('reports', 'View'))
  const canExport = can('reports', 'Export')

  const { data: typesData } = useReportTypes()
  const generateReport = useGenerateReportAsync()
  // Single Export gate covers CSV / XLSX / PDF — the registry deliberately doesn't split per
  // format, since the controller can't gate by format from the @RequiresPermission annotation
  // (format is in the body, parsed after authorisation). Viewers without export rights see no
  // Export button at all.
  const allowedFormats = canExport ? (typesData?.data?.allowedFormats ?? ['CSV']) : []
  const [showExportModal, setShowExportModal] = useState(false)
  // Date-range validity guards both the on-screen view and the export trigger. The
  // backend doesn't reject an inverted range — it just returns empty data, which is
  // indistinguishable from "no records" without the guard.
  const dateRangeValid = !dateFrom || !dateTo || dateFrom <= dateTo

  const report = REPORTS.find((r) => r.id === activeReport)!

  if (isAllowed === null) {
    return <div className="space-y-4"><div className="h-8 w-48 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Shield className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
        <p className="mt-3 text-base font-medium">You don't have access to reports</p>
        <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Reports permission on your role.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Top tabs — Reports | Audit Log */}
      <div className="flex items-center gap-0 border-b">
        <TopTabButton active={topTab === 'reports'} onClick={() => setTopTab('reports')} icon={<FileSpreadsheet className="h-4 w-4" />}>
          Reports
        </TopTabButton>
        <TopTabButton active={topTab === 'audit'} onClick={() => setTopTab('audit')} icon={<ScrollText className="h-4 w-4" />}>
          Audit Log
        </TopTabButton>
      </div>

      {topTab === 'audit' ? <AuditLogReportTab /> : (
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
                    <label htmlFor="report-date-from" className="sr-only">From date</label>
                    <input
                      id="report-date-from"
                      type="date"
                      value={dateFrom}
                      max={dateTo || undefined}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-7 rounded-md border bg-background px-2 text-[11px]"
                    />
                    <span className="text-[11px] text-muted-foreground" aria-hidden="true">to</span>
                    <label htmlFor="report-date-to" className="sr-only">To date</label>
                    <input
                      id="report-date-to"
                      type="date"
                      value={dateTo}
                      min={dateFrom || undefined}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-7 rounded-md border bg-background px-2 text-[11px]"
                    />
                  </div>
                )}
              </div>
            )}
            {allowedFormats.length > 0 && (
              <button
                onClick={() => setShowExportModal(true)}
                disabled={generateReport.isPending || !dateRangeValid}
                title={!dateRangeValid ? '"From" must be on or before "To"' : undefined}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {generateReport.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
                Export
              </button>
            )}
          </div>
        </div>

        {/* Export modal */}
        {showExportModal && (
          <ExportModal
            reportType={report.exportType}
            reportLabel={report.label}
            allowedFormats={allowedFormats}
            dateFrom={dateFrom}
            dateTo={dateTo}
            isPending={generateReport.isPending}
            onExport={(format, fields) => {
              generateReport.mutate({
                type: report.exportType,
                format,
                dateFrom,
                dateTo,
                fields: fields.length > 0 ? fields : undefined,
              })
              setShowExportModal(false)
            }}
            onClose={() => setShowExportModal(false)}
          />
        )}

        {/* Report content */}
        <ReportContent
          reportId={activeReport}
          dateFrom={dateFrom}
          dateTo={dateTo}
        />

        {/* Recent Exports */}
        <RecentExportsPanel />
      </div>
    </div>
      )}
    </div>
  )
}

function TopTabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        '-mb-px flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm transition-colors',
        active
          ? 'border-primary font-medium text-primary'
          : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {icon}
      {children}
    </button>
  )
}

// ── Recent Exports Panel ──

const REPORT_TYPE_LABELS: Record<string, string> = {
  LOAN_BOOK: 'Loan Book', LENDER_STATEMENT: 'Lender Statement',
  PAYMENT_HISTORY: 'Payment History', REPAYMENT_SCHEDULE: 'Repayment Schedule',
  LOAN_PORTFOLIO: 'Loan Portfolio', REPAYMENT_SUMMARY: 'Repayment Summary',
  LENDER_SUMMARY: 'Lender Summary',
}

function RecentExportsPanel() {
  const { data: jobsData } = useReportJobs()
  const download = useDownloadReport()
  const jobs = jobsData?.data ?? []

  if (jobs.length === 0) return null

  const fmtSize = (bytes: number | null) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const fmtTime = (ts: string) => {
    try {
      const d = new Date(ts)
      return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    } catch { return ts }
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-3">
        <h3 className="text-sm font-semibold">Recent Exports</h3>
      </div>
      <div className="divide-y divide-border">
        {jobs.slice(0, 10).map((job) => (
          <div key={job.id} className="flex items-center gap-3 px-5 py-3">
            {/* Status icon */}
            <div className="shrink-0">
              {job.status === 'COMPLETED' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
              {job.status === 'FAILED' && <XCircle className="h-4 w-4 text-red-500" />}
              {job.status === 'PROCESSING' && <Loader2 className="h-4 w-4 animate-spin text-blue-500" />}
              {job.status === 'QUEUED' && <Clock className="h-4 w-4 text-muted-foreground" />}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">
                {REPORT_TYPE_LABELS[job.reportType] || job.reportType}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">{job.format}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {fmtTime(job.queuedAt)}
                {job.fileSize != null && ` · ${fmtSize(job.fileSize)}`}
              </p>
            </div>

            {/* Status badge + action */}
            <div className="shrink-0 flex items-center gap-2">
              {(job.status === 'QUEUED' || job.status === 'PROCESSING') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {job.status === 'QUEUED' ? 'Queued' : 'Generating...'}
                </span>
              )}
              {job.status === 'COMPLETED' && (
                <button
                  onClick={() => download.mutate({ id: job.id, fileName: job.fileName })}
                  disabled={download.isPending}
                  className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                >
                  <Download className="h-3 w-3" />
                  Download
                </button>
              )}
              {job.status === 'FAILED' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                  Failed
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Report content router ──

function ReportContent({ reportId, dateFrom, dateTo }: { reportId: ReportId; dateFrom: string; dateTo: string }) {
  switch (reportId) {
    case 'loan-book': return <LoanBookView dateFrom={dateFrom} dateTo={dateTo} />
    case 'lender-statement': return <LenderStatementView dateFrom={dateFrom} dateTo={dateTo} />
    case 'payment-history': return <PaymentHistoryView dateFrom={dateFrom} dateTo={dateTo} />
    case 'repayment-schedule': return <RepaymentScheduleView dateFrom={dateFrom} dateTo={dateTo} />
    case 'affordability': return <AffordabilityReportView dateFrom={dateFrom} dateTo={dateTo} />
    default: return null
  }
}

// ── Export Modal ──

function ExportModal({ reportType, reportLabel, allowedFormats, dateFrom, dateTo, isPending, onExport, onClose }: {
  reportType: string
  reportLabel: string
  allowedFormats: string[]
  dateFrom: string
  dateTo: string
  isPending: boolean
  onExport: (format: string, fields: string[]) => void
  onClose: () => void
}) {
  const [format, setFormat] = useState(allowedFormats[0] ?? 'CSV')
  const [selectedFields, setSelectedFields] = useState<string[]>([])
  const [allSelected, setAllSelected] = useState(true)
  const panelRef = useFocusTrap<HTMLDivElement>(true)

  const { data: fieldsData, isLoading, isError } = useQuery({
    queryKey: ['report-fields', reportType],
    queryFn: () => reportsApi.getFields(reportType).then((r) => r.data.data),
    enabled: !!reportType,
  })

  const availableFields = fieldsData ?? []

  // Default-select all fields once they load. Previously this was attempted via a `useState`
  // initializer plus a setState-during-render call; both were broken (useState initializer
  // ignores the callback's return, the setState-during-render fires every render). useEffect
  // is the correct hook for syncing local state with async data.
  useEffect(() => {
    if (availableFields.length > 0 && allSelected && selectedFields.length === 0) {
      setSelectedFields([...availableFields])
    }
  }, [availableFields, allSelected, selectedFields.length])

  // Esc closes the modal — same dismissal path as the X button and the backdrop click.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  const toggleField = (field: string) => {
    setSelectedFields((prev) => {
      const next = prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
      setAllSelected(next.length === availableFields.length)
      return next
    })
  }

  const toggleAll = () => {
    if (allSelected) {
      setSelectedFields([])
      setAllSelected(false)
    } else {
      setSelectedFields([...availableFields])
      setAllSelected(true)
    }
  }

  const titleId = `export-modal-title-${reportType}`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card shadow-xl"
      >
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p id={titleId} className="text-[15px] font-semibold">Export {reportLabel}</p>
            <p className="text-xs text-muted-foreground">{dateFrom} to {dateTo}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {/* Format selection */}
          <div>
            <p className="mb-1.5 text-xs font-medium" id={`${titleId}-format`}>Format</p>
            <div className="flex gap-2" role="group" aria-labelledby={`${titleId}-format`}>
              {allowedFormats.map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setFormat(fmt)}
                  aria-pressed={format === fmt}
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                    format === fmt ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'
                  )}
                >
                  {FORMAT_LABELS[fmt]?.label ?? fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Field selection */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-medium" id={`${titleId}-fields`}>Fields to export</p>
              <button onClick={toggleAll} className="text-[10px] font-medium text-primary hover:underline">
                {allSelected ? 'Deselect all' : 'Select all'}
              </button>
            </div>
            {isError ? (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Couldn't load field list. Try again or close this dialog.
              </div>
            ) : isLoading ? (
              <div className="space-y-1.5" aria-busy="true">
                {[1, 2, 3, 4].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-muted" />)}
              </div>
            ) : (
              <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border p-2" role="group" aria-labelledby={`${titleId}-fields`}>
                {availableFields.map((field) => (
                  <label key={field} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent/50">
                    <input
                      type="checkbox"
                      checked={selectedFields.includes(field)}
                      onChange={() => toggleField(field)}
                      className="h-3.5 w-3.5 rounded border-input accent-primary"
                    />
                    {field}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-1 text-[10px] text-muted-foreground">
              {selectedFields.length} of {availableFields.length} fields selected
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-5 py-3">
          <button onClick={onClose} className="h-9 rounded-md border px-4 text-sm font-medium hover:bg-muted">Cancel</button>
          <button
            onClick={() => onExport(format, allSelected ? [] : selectedFields)}
            disabled={isPending || selectedFields.length === 0 || isError}
            className="h-9 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? 'Exporting...' : `Export ${FORMAT_LABELS[format]?.label ?? format}`}
          </button>
        </div>
      </div>
    </div>
  )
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

function ErrorReport({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
      <AlertCircle className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium">Couldn't load this report</p>
      <p className="mt-1 text-xs text-muted-foreground">The server returned an error. Try again, or pick a different date range.</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 text-xs font-medium text-primary hover:underline">Try again</button>
      )}
    </div>
  )
}

const TH = 'px-3 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground'
const TD = 'px-3 py-2.5 text-[13px]'

// ── Individual report views ──

function LenderStatementView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const currency = usePortfolioCurrency()
  const [selectedLender, setSelectedLender] = useState<string>('')

  const { data: allData, isLoading: allLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'lender-statement', { dateFrom, dateTo }],
    queryFn: () => reportsApi.investorStatement({ dateFrom, dateTo }).then((r) => r.data),
  })

  const allStatements = allData?.data ?? []
  const statements = selectedLender
    ? allStatements.filter((s) => s.lenderCode === selectedLender)
    : allStatements

  if (isError) return <ErrorReport onRetry={() => refetch()} />
  if (allLoading) return <ReportSkeleton />

  return (
    <div className="space-y-6">
      {/* Lender selector */}
      <div className="flex items-center gap-3">
        <label className="text-xs font-medium text-muted-foreground">Lender:</label>
        <select
          value={selectedLender}
          onChange={(e) => setSelectedLender(e.target.value)}
          className="h-8 rounded-md border border-input bg-background px-3 text-xs"
        >
          <option value="">Select a lender...</option>
          {allStatements.map((s) => (
            <option key={s.lenderCode} value={s.lenderCode}>{s.lenderName} — {s.lenderCode}</option>
          ))}
        </select>
      </div>

      {!selectedLender ? (
        <EmptyReport message="Select a lender to view their statement." />
      ) : statements.length === 0 ? (
        <EmptyReport message="No data found for this lender in this period." />
      ) : statements.map((stmt) => (
        <div key={stmt.lenderCode} className="rounded-lg border bg-card shadow-sm">
          <div className="border-b px-5 py-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{stmt.lenderName}</p>
                <p className="text-[11px] text-muted-foreground">{stmt.lenderCode}</p>
              </div>
              <div className="text-right text-[11px] text-muted-foreground">
                {formatDate(stmt.periodFrom)} — {formatDate(stmt.periodTo)}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 px-5 py-3 sm:grid-cols-3 lg:grid-cols-5">
            <SummaryCard label="Total Borrowed" value={fc(stmt.summary.totalFunded, currency)} />
            <SummaryCard label="Total Repaid" value={fc(stmt.summary.totalRepaid, currency)} />
            <SummaryCard label="Outstanding" value={fc(stmt.summary.totalOutstanding, currency)} />
            <SummaryCard label="Active Loans" value={String(stmt.summary.activeLoans)} />
            <SummaryCard label="Repayment Rate" value={`${stmt.summary.onTimeRate}%`} />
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
                      <td className={cn(TD, 'text-right tabular-nums')}>{fc(l.principal, currency)}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{fc(l.totalRepaid, currency)}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{fc(l.outstanding, currency)}</td>
                      <td className={TD}>{l.nextDueDate ? `${formatDate(l.nextDueDate)} (${fc(l.nextDueAmount ?? 0, currency)})` : '—'}</td>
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


function RepaymentScheduleView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const currency = usePortfolioCurrency()
  const [filterLender, setFilterLender] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'repayment-schedule', { dateFrom, dateTo }],
    queryFn: () => reportsApi.repaymentSchedule({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data
  const allEntries = report?.entries ?? []

  // Unique lenders and statuses for filters
  const lenders = [...new Set(allEntries.map((e) => e.lenderName))].sort()
  const statuses = [...new Set(allEntries.map((e) => e.status))].sort()

  // Apply filters
  const entries = allEntries.filter((e) => {
    if (filterLender && e.lenderName !== filterLender) return false
    if (filterStatus && e.status !== filterStatus) return false
    return true
  })

  // Recalculate summary for filtered entries
  const totalDue = entries.reduce((s, e) => s + Number(e.expectedAmount), 0)
  const totalPaid = entries.reduce((s, e) => s + Number(e.actualPaid ?? 0), 0)
  const totalOutstanding = entries.reduce((s, e) => s + Number(e.outstanding ?? 0), 0)

  if (isError) return <ErrorReport onRetry={() => refetch()} />
  if (isLoading) return <ReportSkeleton />
  if (!report || allEntries.length === 0) return <EmptyReport message="No repayments due in this period." />

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Lender:</label>
          <select value={filterLender} onChange={(e) => setFilterLender(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All ({lenders.length})</option>
            {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Status:</label>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        {(filterLender || filterStatus) && (
          <button onClick={() => { setFilterLender(''); setFilterStatus('') }} className="text-xs text-primary hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Total Due" value={fc(totalDue, currency)} />
        <SummaryCard label="Total Paid" value={fc(totalPaid, currency)} />
        <SummaryCard label="Outstanding" value={fc(totalOutstanding, currency)} />
      </div>

      {entries.length === 0 ? (
        <EmptyReport message="No entries match the current filters." />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b bg-muted/50">
              <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Period</th>
              <th className={TH}>Due Date</th><th className={TH}>Currency</th>
              <th className={cn(TH, 'text-right')}>Expected</th><th className={cn(TH, 'text-right')}>Paid</th>
              <th className={cn(TH, 'text-right')}>Outstanding</th><th className={TH}>Status</th>
            </tr></thead>
            <tbody>
              {entries.map((r, i) => (
                <tr key={i} className={cn('border-b last:border-0 hover:bg-muted/30', r.status === 'OVERDUE' && 'bg-red-50/50 dark:bg-red-950/10')}>
                  <td className={cn(TD, 'font-medium font-mono')}>{r.loanCode}</td>
                  <td className={TD}>{r.lenderName}</td>
                  <td className={cn(TD, 'text-center')}>{r.periodNumber}</td>
                  <td className={cn(TD, r.status === 'OVERDUE' && 'text-red-600 font-medium')}>{formatDate(r.dueDate)}</td>
                  <td className={TD}>{r.currency}</td>
                  <td className={cn(TD, 'text-right tabular-nums')}>{fc(r.expectedAmount, currency)}</td>
                  <td className={cn(TD, 'text-right tabular-nums')}>{fc(r.actualPaid, currency)}</td>
                  <td className={cn(TD, 'text-right tabular-nums')}>{fc(r.outstanding, currency)}</td>
                  <td className={TD}><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}



function LoanBookView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const currency = usePortfolioCurrency()
  const [filterStatus, setFilterStatus] = useState('')
  const [filterLender, setFilterLender] = useState('')
  const [filterCurrency, setFilterCurrency] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'loan-book', { dateFrom, dateTo }],
    queryFn: () => reportsApi.loanBook({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data
  const allLoans = report?.loans ?? []

  const statuses = [...new Set(allLoans.map((l) => l.status).filter(Boolean))].sort()
  const lenders = [...new Set(allLoans.map((l) => l.lenderCode).filter(Boolean))].sort()
  const currencies = [...new Set(allLoans.map((l) => l.currency).filter(Boolean))].sort()

  const loans = allLoans.filter((l) => {
    if (filterStatus && l.status !== filterStatus) return false
    if (filterLender && l.lenderCode !== filterLender) return false
    if (filterCurrency && l.currency !== filterCurrency) return false
    return true
  })

  const hasFilters = filterStatus || filterLender || filterCurrency
  const clearFilters = () => { setFilterStatus(''); setFilterLender(''); setFilterCurrency('') }

  // Recalculate summaries from filtered loans
  const totalLoans = loans.length
  const totalBorrowed = loans.reduce((s, l) => s + Number(l.principal), 0)
  const totalRepaid = loans.reduce((s, l) => s + Number(l.totalRepaid), 0)
  const totalOutstanding = loans.reduce((s, l) => s + Number(l.outstanding), 0)
  const activeLoans = loans.filter((l) => l.status === 'ACTIVE').length
  const overdueCount = loans.reduce((s, l) => s + (l.riskState === 'DELINQUENT' || l.closureReason === 'DEFAULTED' ? 1 : 0), 0)

  // Status breakdown from filtered loans
  const statusMap = new Map<string, { count: number; principal: number }>()
  loans.forEach((l) => {
    const entry = statusMap.get(l.status) ?? { count: 0, principal: 0 }
    entry.count++
    entry.principal += Number(l.principal)
    statusMap.set(l.status, entry)
  })
  const statusBreakdown = [...statusMap.entries()].map(([status, v]) => ({ status, ...v }))

  if (isError) return <ErrorReport onRetry={() => refetch()} />
  if (isLoading) return <ReportSkeleton />
  if (!report || allLoans.length === 0) return <EmptyReport message="No loans in the portfolio." />

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Status:</label>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Lender:</label>
          <select value={filterLender} onChange={(e) => setFilterLender(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Currency:</label>
          <select value={filterCurrency} onChange={(e) => setFilterCurrency(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {hasFilters && (
          <button onClick={clearFilters} className="text-xs text-primary hover:underline">Clear filters</button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <SummaryCard label="Total Loans" value={String(totalLoans)} />
        <SummaryCard label="Total Borrowed" value={fc(totalBorrowed, currency)} />
        <SummaryCard label="Total Repaid" value={fc(totalRepaid, currency)} />
        <SummaryCard label="Outstanding" value={fc(totalOutstanding, currency)} />
        <SummaryCard label="Active Loans" value={String(activeLoans)} />
        <SummaryCard label="Overdue Payments" value={String(overdueCount)} sub={overdueCount > 0 ? 'action needed' : 'none'} />
      </div>

      {/* Status breakdown pills */}
      {statusBreakdown.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {statusBreakdown.map((s) => (
            <span key={s.status} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium">
              <StatusBadge status={s.status} />
              <span className="text-muted-foreground">{s.count} loans · {fc(s.principal, currency)} principal</span>
            </span>
          ))}
        </div>
      )}

      {loans.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No loans match the selected filters.</div>
      ) : (
      /* Loan table */
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b bg-muted/50">
            <th className={TH}>Loan</th><th className={TH}>Lender</th><th className={TH}>Status</th>
            <th className={TH}>Currency</th><th className={cn(TH, 'text-right')}>Principal</th>
            <th className={cn(TH, 'text-right')}>Rate</th><th className={cn(TH, 'text-right')}>Monthly</th>
            <th className={cn(TH, 'text-right')}>Repaid</th><th className={cn(TH, 'text-right')}>Outstanding</th>
            <th className={TH}>Periods</th><th className={TH}>Next Due</th>
          </tr></thead>
          <tbody>
            {loans.map((l) => (
              <tr key={l.loanCode} className="border-b last:border-0 hover:bg-muted/30">
                <td className={cn(TD, 'font-medium font-mono')}>{l.loanCode}</td>
                <td className={cn(TD, 'font-mono text-muted-foreground')}>{l.lenderCode}</td>
                <td className={TD}><StatusBadge status={l.status} /></td>
                <td className={TD}>{l.currency}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{fc(l.principal, currency)}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{Number(l.interestRate)}%</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{l.monthlyRepayment ? fc(l.monthlyRepayment, currency) : '—'}</td>
                <td className={cn(TD, 'text-right tabular-nums text-emerald-600 dark:text-emerald-400')}>{fc(l.totalRepaid, currency)}</td>
                <td className={cn(TD, 'text-right tabular-nums font-medium')}>{fc(l.outstanding, currency)}</td>
                <td className={cn(TD, 'text-center text-muted-foreground')}>{l.completedPeriods}/{l.totalPeriods}</td>
                <td className={TD}>{l.nextDueDate ? `${formatDate(l.nextDueDate)} (${fc(l.nextDueAmount ?? 0, currency)})` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  )
}

function PaymentHistoryView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const currency = usePortfolioCurrency()
  const [filterLender, setFilterLender] = useState('')
  const [filterMethod, setFilterMethod] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterLoan, setFilterLoan] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'payment-history', { dateFrom, dateTo }],
    queryFn: () => reportsApi.paymentHistory({ dateFrom, dateTo }).then((r) => r.data),
  })
  const report = data?.data
  const allPayments = report?.payments ?? []

  const lenders = [...new Set(allPayments.map((p) => p.lenderName).filter(Boolean))].sort()
  const methods = [...new Set(allPayments.map((p) => p.method).filter(Boolean))].sort()
  const statuses = [...new Set(allPayments.map((p) => p.status).filter(Boolean))].sort()
  const loans = [...new Set(allPayments.map((p) => p.loanCode).filter(Boolean))].sort()

  const payments = allPayments.filter((p) => {
    if (filterLender && p.lenderName !== filterLender) return false
    if (filterMethod && p.method !== filterMethod) return false
    if (filterStatus && p.status !== filterStatus) return false
    if (filterLoan && p.loanCode !== filterLoan) return false
    return true
  })

  const totalAmount = payments.reduce((s, p) => s + Number(p.amount), 0)

  if (isError) return <ErrorReport onRetry={() => refetch()} />
  if (isLoading) return <ReportSkeleton />
  if (!report || allPayments.length === 0) return <EmptyReport message="No payments recorded in this period." />

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Lender:</label>
          <select value={filterLender} onChange={(e) => setFilterLender(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Loan:</label>
          <select value={filterLoan} onChange={(e) => setFilterLoan(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {loans.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Method:</label>
          <select value={filterMethod} onChange={(e) => setFilterMethod(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {methods.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Status:</label>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">All</option>
            {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        {(filterLender || filterMethod || filterStatus || filterLoan) && (
          <button onClick={() => { setFilterLender(''); setFilterMethod(''); setFilterStatus(''); setFilterLoan('') }} className="text-xs text-primary hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <SummaryCard label="Total Amount" value={fc(totalAmount, currency)} />
        <SummaryCard label="Payments" value={String(payments.length)} />
        <SummaryCard label="Showing" value={`${payments.length} of ${allPayments.length}`} />
      </div>

      {payments.length === 0 ? (
        <EmptyReport message="No payments match the current filters." />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b bg-muted/50">
              <th className={TH}>Date</th><th className={TH}>Loan</th><th className={TH}>Lender</th>
              <th className={cn(TH, 'text-right')}>Amount</th><th className={TH}>Currency</th>
              <th className={TH}>Method</th><th className={TH}>Reference</th><th className={TH}>Status</th>
              <th className={TH}>Recorded By</th>
            </tr></thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                  <td className={TD}>{formatDate(p.paymentDate)}</td>
                  <td className={cn(TD, 'font-medium font-mono')}>{p.loanCode}</td>
                  <td className={TD}>{p.lenderName}</td>
                  <td className={cn(TD, 'text-right tabular-nums font-medium')}>{fc(p.amount, currency)}</td>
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
      )}
    </div>
  )
}


// ── Affordability Report ──

function AffordabilityReportView({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const currency = usePortfolioCurrency()
  const portfolio = useActivePortfolio()

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'affordability', { dateFrom, dateTo, portfolioId: portfolio?.id }],
    // Global axios client already adds X-Portfolio-Id from the portfolio store; passing it
    // here was duplicate work. Going via reportsApi would be cleaner still — left for the
    // ReportsApi consolidation pass.
    queryFn: () => apiClient.get('/reports/affordability', {
      params: { dateFrom, dateTo },
    }).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  if (isError) return <ErrorReport onRetry={() => refetch()} />
  if (isLoading) return <ReportSkeleton />
  if (!data) return <EmptyReport message="No affordability data available." />

  const fc = (val: string | number) => formatCurrency(val, currency, 0)

  if (!data.hasHistory && !data.startSnapshot) {
    return (
      <div className="space-y-4">
        <EmptyReport message="No financial profile history found for this period. Set up your financial profile in Settings to start tracking." />
      </div>
    )
  }

  const startDti = parseFloat(data.startDti ?? '0')
  const endDti = parseFloat(data.endDti ?? '0')
  const dtiDelta = endDti - startDti
  const dtiImproved = dtiDelta < 0

  return (
    <div className="space-y-5">
      {/* Summary cards — start vs end */}
      <div className="grid gap-3 sm:grid-cols-2">
        {data.startSnapshot ? (
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground mb-2">Start of period — {data.dateFrom}</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Income</span><span className="font-medium">{fc(data.startSnapshot.monthlyIncome ?? '0')}/mo</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Expenses</span><span className="font-medium">{fc(data.startSnapshot.monthlyExpenses ?? '0')}/mo</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">DTI Ratio</span><span className={cn('font-semibold', startDti <= 30 ? 'text-emerald-600' : startDti <= 50 ? 'text-amber-600' : 'text-red-600')}>{startDti.toFixed(1)}%</span></div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed bg-muted/30 p-4 flex items-center justify-center text-sm text-muted-foreground">
            No profile data at start of period
          </div>
        )}
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">End of period — {data.dateTo}</p>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Income</span><span className="font-medium">{fc(data.endSnapshot?.monthlyIncome ?? '0')}/mo</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Expenses</span><span className="font-medium">{fc(data.endSnapshot?.monthlyExpenses ?? '0')}/mo</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">DTI Ratio</span><span className={cn('font-semibold', endDti <= 30 ? 'text-emerald-600' : endDti <= 50 ? 'text-amber-600' : 'text-red-600')}>{endDti.toFixed(1)}%</span></div>
          </div>
        </div>
      </div>

      {/* DTI change summary */}
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-3">
          {dtiDelta === 0 ? <Minus className="h-5 w-5 text-muted-foreground" /> : dtiImproved ? <TrendingDown className="h-5 w-5 text-emerald-600" /> : <TrendingUp className="h-5 w-5 text-red-600" />}
          <div>
            <p className="text-sm font-medium">
              {dtiDelta === 0
                ? 'DTI ratio unchanged'
                : dtiImproved
                  ? `DTI improved by ${Math.abs(dtiDelta).toFixed(1)} points (${startDti.toFixed(1)}% → ${endDti.toFixed(1)}%)`
                  : `DTI worsened by ${dtiDelta.toFixed(1)} points (${startDti.toFixed(1)}% → ${endDti.toFixed(1)}%)`
              }
            </p>
            <p className="text-xs text-muted-foreground">
              Current monthly repayments: {fc(data.existingMonthlyRepayments ?? '0')}
            </p>
          </div>
        </div>
      </div>

      {/* Timeline of changes */}
      {data.timeline && data.timeline.length > 0 && (
        <div className="rounded-lg border bg-card">
          <div className="border-b px-4 py-3">
            <p className="text-sm font-semibold">Change Timeline</p>
            <p className="text-xs text-muted-foreground">{data.changeCount} change(s) during this period</p>
          </div>
          <div className="divide-y">
            {(data.timeline as any[]).map((change: any, i: number) => (
              <div key={i} className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">
                    {change.type === 'financial_profile' ? 'Financial Profile Updated' : 'Budget Allocation Updated'}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{formatDate(change.date)}</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {change.type === 'financial_profile' ? (
                    <span>Income: {fc(change.monthlyIncome ?? '0')} · Expenses: {fc(change.monthlyExpenses ?? '0')} · Safe ratio: {((parseFloat(change.safeInstallmentRatio ?? '0.25')) * 100).toFixed(0)}%</span>
                  ) : (
                    <span>Income alloc: {((parseFloat(change.incomeAllocationRatio ?? '1')) * 100).toFixed(0)}% · Expense alloc: {((parseFloat(change.expenseAllocationRatio ?? '0')) * 100).toFixed(0)}%{change.benchmarkRate ? ` · Benchmark: ${change.benchmarkRate}%` : ''}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.timeline?.length === 0 && (
        <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          No financial profile or budget changes occurred during this period.
        </div>
      )}
    </div>
  )
}

// ── Badges ──

const STATUS_BADGE_COLORS: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  CLOSED: 'bg-muted text-muted-foreground',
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

