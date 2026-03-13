import { useState, useMemo } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useLoan, useRepayments, useActivateLoan } from '@/hooks/useLoans'
import { investorsApi } from '@/api/investors.api'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  ChevronLeft,
  FileText,
  Download,
  Plus,
  ArrowRight,
  Info,
} from 'lucide-react'

// ── Helpers ──

function fmtCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function fmtDate(dateStr: string) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function fmtInterestModel(model: string) {
  const labels: Record<string, string> = {
    COMPOUNDED_BULLET: 'Compounded bullet',
    NON_COMPOUND_MONTHLY: 'Non-compound monthly',
    NON_COMPOUND_BULLET: 'Non-compound bullet',
  }
  return labels[model] ?? model
}

function daysOverdue(maturityDate: string, status: string): number | null {
  if (status !== 'ACTIVE') return null
  const mat = new Date(maturityDate)
  const now = new Date()
  if (now <= mat) return null
  return Math.floor((now.getTime() - mat.getTime()) / (1000 * 60 * 60 * 24))
}

function daysToMaturity(maturityDate: string): number {
  const mat = new Date(maturityDate)
  const now = new Date()
  return Math.ceil((mat.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

function initials(name: string): string {
  return name
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

// ── Tabs ──

type TabId = 'schedule' | 'payments' | 'documents' | 'activity'

const TABS: { id: TabId; label: string }[] = [
  { id: 'schedule', label: 'Schedule' },
  { id: 'payments', label: 'Payments' },
  { id: 'documents', label: 'Documents' },
  { id: 'activity', label: 'Activity' },
]

// ── Component ──

export default function LoanDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabId>('schedule')

  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)
  const activateLoan = useActivateLoan()

  const loan = loanData?.data
  const repayments = repaymentsData?.data ?? []

  // Fetch investor details
  const { data: investorData } = useQuery({
    queryKey: ['investors', 'detail', loan?.investorId],
    queryFn: () => investorsApi.getById(loan!.investorId).then((r) => r.data),
    enabled: !!loan?.investorId,
  })
  const investor = investorData?.data

  // Repayment stats
  const scheduleStats = useMemo(() => {
    if (!repayments.length) return null
    const paid = repayments.filter((r) => r.status === 'PAID')
    const overdue = repayments.filter((r) => r.status === 'OVERDUE')
    const partial = repayments.filter((r) => r.status === 'PARTIAL')
    const totalExpected = repayments.reduce((s, r) => s + r.expectedAmount, 0)
    const totalPaid = repayments.reduce((s, r) => s + (r.actualAmountPaid ?? 0), 0)
    const progressPct = totalExpected > 0 ? Math.min(100, (totalPaid / totalExpected) * 100) : 0
    const nextDue = repayments.find((r) => r.status === 'OVERDUE' || r.status === 'PENDING')
    return { paid: paid.length, overdue: overdue.length, partial: partial.length, totalPaid, totalExpected, progressPct, nextDue }
  }, [repayments])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isError || !loan) {
    return (
      <div className="space-y-4">
        <Link to="/loans" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="mr-1 h-4 w-4" /> Back to Loans
        </Link>
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Failed to load loan details. The loan may not exist.
        </div>
      </div>
    )
  }

  const overdueDays = daysOverdue(loan.maturityDate, loan.status)
  const dtm = daysToMaturity(loan.maturityDate)
  const currency = loan.currency

  return (
    <div className="flex h-[calc(100vh-64px)] flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between border-b bg-card px-6 py-3">
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <Link to="/loans" className="hover:text-foreground">← Loans</Link>
          <span>/</span>
          <span className="font-mono font-medium text-foreground">{loan.loanCode}</span>
        </div>
        <div className="flex items-center gap-2">
          {loan.status === 'DRAFT' && (
            <button
              onClick={() => activateLoan.mutate(id!)}
              disabled={activateLoan.isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {activateLoan.isPending ? 'Activating...' : 'Activate Loan'}
            </button>
          )}
          <button className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
            <Download className="h-3 w-3" /> Export PDF
          </button>
        </div>
      </div>

      {activateLoan.isError && (
        <div className="shrink-0 border-b border-red-200 bg-red-50 px-6 py-2 text-sm text-red-700">
          {(activateLoan.error as any)?.response?.data?.message ?? 'Failed to activate loan.'}
        </div>
      )}

      {/* Content: Left panel + Right panel */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left Panel ── */}
        <div className="w-[320px] shrink-0 overflow-y-auto border-r bg-card">

          {/* Hero */}
          <div className="border-b px-5 pb-4 pt-5">
            <p className="font-mono text-lg font-medium tracking-wide">{loan.loanCode}</p>
            <div className="mt-2 flex items-center gap-2">
              <StatusBadge status={loan.status} variant="loan" />
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {fmtInterestModel(loan.interestModel)}
              </span>
            </div>
            <div className="mt-3 flex gap-4">
              <div>
                <p className="text-[11px] text-muted-foreground">Disbursed</p>
                <p className="text-[12.5px] font-medium">{fmtDate(loan.disbursementDate)}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Maturity</p>
                <p className={`text-[12.5px] font-medium ${overdueDays ? 'text-destructive' : ''}`}>
                  {fmtDate(loan.maturityDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {overdueDays ? 'Days overdue' : 'Days to maturity'}
                </p>
                <p className={`text-[12.5px] font-semibold ${overdueDays ? 'text-destructive' : ''}`}>
                  {overdueDays ? `${overdueDays} days` : loan.status === 'DRAFT' ? '—' : `${Math.max(0, dtm)} days`}
                </p>
              </div>
            </div>
          </div>

          {/* Progress */}
          {scheduleStats && (
            <div className="border-b px-5 py-4">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[11.5px] text-muted-foreground">Repayment progress</span>
                <span className="text-[13px] font-semibold text-emerald-600">
                  {scheduleStats.progressPct.toFixed(0)}%
                </span>
              </div>
              <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${scheduleStats.progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>{fmtCurrency(scheduleStats.totalPaid, currency)} repaid</span>
                <span>of {fmtCurrency(scheduleStats.totalExpected, currency)}</span>
              </div>
            </div>
          )}

          {/* Key metrics */}
          <div className="grid grid-cols-2 border-b" style={{ gap: '1px', background: 'var(--border, hsl(var(--border)))' }}>
            <MetricCell label="Principal" value={fmtCurrency(loan.principalAmount, currency)} />
            <MetricCell label="Maturity amount" value={loan.maturityAmount ? fmtCurrency(loan.maturityAmount, currency) : '—'} accent />
            <MetricCell label="Total interest" value={loan.totalInterest ? fmtCurrency(loan.totalInterest, currency) : '—'} />
            <MetricCell label="Monthly repayment" value={loan.monthlyRepayment ? fmtCurrency(loan.monthlyRepayment, currency) : '—'} />
            <MetricCell label="Interest rate" value={`${loan.interestRate}%`} />
            <MetricCell label="Effective rate" value={loan.effectiveRate ? `${loan.effectiveRate}%` : '—'} />
          </div>

          {/* Loan details */}
          <div className="border-b px-5 py-4">
            <p className="mb-3 text-[10.5px] font-medium uppercase tracking-widest text-muted-foreground">Loan details</p>
            <DetailRow label="Tenor" value={`${loan.tenorMonths ?? '—'} months / ${loan.tenorDays ?? '—'} days`} />
            <DetailRow label="Repayment periods" value={String(loan.repaymentPeriods)} />
            <DetailRow label="Currency" value={loan.currency} />
            <DetailRow label="Loan code" value={loan.loanCode} mono />
          </div>

          {/* Assigned officer */}
          {loan.assignedOfficerName && (
            <div className="border-b px-5 py-4">
              <p className="mb-3 text-[10.5px] font-medium uppercase tracking-widest text-muted-foreground">Assigned officer</p>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                  {initials(loan.assignedOfficerName)}
                </div>
                <div>
                  <p className="text-[13px] font-medium">{loan.assignedOfficerName}</p>
                  <p className="text-[11.5px] text-muted-foreground">Loan Officer</p>
                </div>
              </div>
            </div>
          )}

          {/* Investor */}
          <button
            onClick={() => navigate(`/investors/${loan.investorId}`)}
            className="flex w-full items-center gap-3 border-b px-5 py-4 text-left transition-colors hover:bg-muted/50"
          >
            <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[13px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              {initials(loan.investorName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-medium">{loan.investorName}</p>
              <p className="truncate text-[11.5px] text-muted-foreground">
                {investor ? `${investor.investorCode} · ${investor.email}` : loan.investorId}
              </p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        </div>

        {/* ── Right Panel ── */}
        <div className="flex flex-1 flex-col overflow-hidden">

          {/* Tab bar */}
          <div className="flex shrink-0 items-center gap-0 border-b bg-card px-6">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id
              let badge: string | null = null
              if (tab.id === 'schedule' && scheduleStats?.overdue) badge = `${scheduleStats.overdue} overdue`
              if (tab.id === 'schedule' && repayments.length) badge = badge ?? `${repayments.length}`
              if (tab.id === 'payments') badge = String(repayments.filter((r) => r.actualAmountPaid).length || 0)

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`-mb-px flex items-center gap-1.5 border-b-2 px-3.5 py-3 text-[13.5px] transition-colors ${
                    isActive
                      ? 'border-primary font-medium text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                  {badge && (
                    <span
                      className={`rounded-full px-1.5 py-px text-[10.5px] font-medium ${
                        isActive
                          ? scheduleStats?.overdue && tab.id === 'schedule'
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-primary/10 text-primary'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto p-6">

            {/* Schedule tab */}
            {activeTab === 'schedule' && (
              <div>
                {/* Next due banner */}
                {scheduleStats?.nextDue && (
                  <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                      <div>
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                          {scheduleStats.nextDue.status === 'OVERDUE'
                            ? `Next payment overdue`
                            : `Next payment due`}
                        </p>
                        <p className="text-[11.5px] text-muted-foreground">
                          Period {scheduleStats.nextDue.periodNumber} · Due {fmtDate(scheduleStats.nextDue.dueDate)}
                        </p>
                      </div>
                    </div>
                    <p className="text-base font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                      {fmtCurrency(scheduleStats.nextDue.expectedAmount, currency)}
                    </p>
                  </div>
                )}

                {/* Toolbar */}
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="font-medium">{repayments.length} periods</span>
                    {scheduleStats && (
                      <span className="text-muted-foreground">
                        · {scheduleStats.paid} paid
                        {scheduleStats.overdue > 0 && ` · ${scheduleStats.overdue} overdue`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Schedule table */}
                {repaymentsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : repayments.length === 0 ? (
                  <div className="rounded-lg border border-dashed py-12 text-center">
                    <p className="text-muted-foreground">No repayment schedule generated yet.</p>
                    {loan.status === 'DRAFT' && (
                      <p className="mt-1 text-xs text-muted-foreground">Activate the loan to generate the schedule.</p>
                    )}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border">
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr className="border-b bg-muted">
                          <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
                          <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
                          <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Expected</th>
                          <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Paid</th>
                          <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Variance</th>
                          <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Balance</th>
                          <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {repayments.map((entry) => {
                          const variance = entry.actualAmountPaid != null ? entry.actualAmountPaid - entry.expectedAmount : null
                          const isOverdue = entry.status === 'OVERDUE'
                          const isPaid = entry.status === 'PAID'
                          return (
                            <tr
                              key={entry.id}
                              className={`border-b last:border-0 ${
                                isOverdue
                                  ? 'bg-destructive/5'
                                  : isPaid
                                    ? 'opacity-60'
                                    : 'hover:bg-muted/30'
                              }`}
                            >
                              <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">{entry.periodNumber}</td>
                              <td className="px-3.5 py-2.5">{fmtDate(entry.dueDate)}</td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums">{fmtCurrency(entry.expectedAmount, currency)}</td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums">
                                {entry.actualAmountPaid != null ? fmtCurrency(entry.actualAmountPaid, currency) : <span className="text-muted-foreground">—</span>}
                              </td>
                              <td className="px-3.5 py-2.5 text-right text-xs tabular-nums">
                                {variance != null ? (
                                  <span className={variance >= 0 ? 'text-emerald-600' : 'text-destructive'}>
                                    {variance >= 0 ? '+' : ''}{fmtCurrency(variance, currency)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                                {fmtCurrency(entry.outstandingBalance, currency)}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <StatusBadge status={entry.status} variant="repayment" />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Payments tab */}
            {activeTab === 'payments' && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-[15px] font-semibold">Payment history</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {repayments.filter((r) => r.actualAmountPaid).length} payments ·{' '}
                      {fmtCurrency(repayments.reduce((s, r) => s + (r.actualAmountPaid ?? 0), 0), currency)} total received
                    </p>
                  </div>
                </div>

                {repayments.filter((r) => r.actualAmountPaid != null).length === 0 ? (
                  <div className="rounded-lg border border-dashed py-12 text-center">
                    <p className="text-muted-foreground">No payments recorded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {repayments
                      .filter((r) => r.actualAmountPaid != null)
                      .map((entry) => (
                        <div key={entry.id} className="overflow-hidden rounded-lg border transition-colors hover:border-border/80">
                          <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-[12.5px] text-muted-foreground">Period {entry.periodNumber}</span>
                              <span className="text-[13px] font-semibold tabular-nums">{fmtCurrency(entry.actualAmountPaid!, currency)}</span>
                            </div>
                            <StatusBadge status={entry.status} variant="repayment" />
                          </div>
                          <div className="grid grid-cols-3 gap-3 px-4 py-3">
                            <div>
                              <p className="text-[11px] text-muted-foreground">Due date</p>
                              <p className="text-[13px] font-medium">{fmtDate(entry.dueDate)}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-muted-foreground">Payment date</p>
                              <p className="text-[13px] font-medium">{entry.paymentDate ? fmtDate(entry.paymentDate) : '—'}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-muted-foreground">Expected</p>
                              <p className="text-[13px] font-medium tabular-nums">{fmtCurrency(entry.expectedAmount, currency)}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Documents tab */}
            {activeTab === 'documents' && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-[15px] font-semibold">Loan documents</p>
                </div>

                <div className="mb-4 cursor-pointer rounded-lg border-2 border-dashed border-border px-7 py-7 text-center transition-colors hover:border-primary hover:bg-primary/5">
                  <Plus className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-[13.5px] font-medium">Drop files here or click to upload</p>
                  <p className="text-xs text-muted-foreground">PDF, JPG, PNG up to 10MB</p>
                </div>

                <div className="rounded-lg border border-dashed py-10 text-center">
                  <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-muted-foreground">No documents uploaded yet.</p>
                </div>
              </div>
            )}

            {/* Activity tab */}
            {activeTab === 'activity' && (
              <div>
                <p className="mb-4 text-[15px] font-semibold">Audit & activity log</p>
                <div className="rounded-lg border border-dashed py-10 text-center">
                  <Info className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-muted-foreground">Activity log coming soon.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Sub-components ──

function MetricCell({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-card px-4 py-3.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`mt-0.5 text-[15px] font-semibold tabular-nums tracking-tight ${accent ? 'text-primary' : ''}`}>
        {value}
      </p>
    </div>
  )
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-border py-1.5 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`text-[12.5px] font-medium ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  )
}
