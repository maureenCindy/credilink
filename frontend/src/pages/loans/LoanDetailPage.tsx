import { useState, useMemo, useCallback } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useLoan, useRepayments, useActivateLoan, useConfirmAgreement } from '@/hooks/useLoans'
import { investorsApi } from '@/api/investors.api'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ScheduleTab } from './tabs/ScheduleTab'
import { PaymentsTab } from './tabs/PaymentsTab'
import { DocumentsTab } from './tabs/DocumentsTab'
import { ActivityTab } from './tabs/ActivityTab'
import { RecordPaymentModal } from './tabs/RecordPaymentModal'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { Download, ArrowRight, ChevronLeft, FileCheck, Upload } from 'lucide-react'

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

function isValidTab(tab: string | null): tab is TabId {
  return tab === 'schedule' || tab === 'payments' || tab === 'documents' || tab === 'activity'
}

// ── Skeleton ──

function LoanDetailSkeleton() {
  return (
    <div className="flex h-[calc(100vh-64px)] flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b bg-card px-6 py-3">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-8 w-24 animate-pulse rounded bg-muted" />
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="w-[320px] shrink-0 space-y-0 overflow-hidden border-r bg-card max-lg:hidden">
          <div className="border-b px-5 py-5">
            <div className="h-6 w-32 animate-pulse rounded bg-muted" />
            <div className="mt-3 flex gap-2">
              <div className="h-5 w-16 animate-pulse rounded-full bg-muted" />
              <div className="h-5 w-28 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="mt-4 flex gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-3 w-14 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-20 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          </div>
          <div className="border-b px-5 py-4 space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
            <div className="h-1.5 w-full animate-pulse rounded-full bg-muted" />
            <div className="flex justify-between">
              <div className="h-3 w-20 animate-pulse rounded bg-muted" />
              <div className="h-3 w-20 animate-pulse rounded bg-muted" />
            </div>
          </div>
          <div className="grid grid-cols-2 border-b" style={{ gap: '1px' }}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-card px-4 py-3.5 space-y-1.5">
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
                <div className="h-5 w-24 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-1 flex-col">
          <div className="flex shrink-0 gap-4 border-b bg-card px-6 py-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-5 w-16 animate-pulse rounded bg-muted" />
            ))}
          </div>
          <div className="flex-1 p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Component ──

export default function LoanDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // URL-synced tab
  const tabParam = searchParams.get('tab')
  const activeTab: TabId = isValidTab(tabParam) ? tabParam : 'schedule'
  const setActiveTab = useCallback(
    (tab: TabId) => {
      setSearchParams(tab === 'schedule' ? {} : { tab }, { replace: true })
    },
    [setSearchParams],
  )

  // Record payment modal
  const [paymentEntry, setPaymentEntry] = useState<RepaymentScheduleEntry | null>(null)

  // Mobile sidebar toggle
  const [showSidebar, setShowSidebar] = useState(false)

  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)
  const activateLoan = useActivateLoan()
  const confirmAgreement = useConfirmAgreement()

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
    const totalExpected = repayments.reduce((s, r) => s + r.expectedAmount, 0)
    const totalPaid = repayments.reduce((s, r) => s + (r.actualAmountPaid ?? 0), 0)
    const progressPct = totalExpected > 0 ? Math.min(100, (totalPaid / totalExpected) * 100) : 0
    return { paid: paid.length, overdue: overdue.length, totalPaid, totalExpected, progressPct }
  }, [repayments])

  if (isLoading) return <LoanDetailSkeleton />

  if (isError || !loan) {
    return (
      <div className="space-y-4 p-6">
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
  const isActive = loan.status === 'ACTIVE'

  // ── Sidebar content (shared between desktop & mobile) ──
  const sidebarContent = (
    <>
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
    </>
  )

  return (
    <div className="flex h-[calc(100vh-64px)] flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between border-b bg-card px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <Link to="/loans" className="hover:text-foreground">← Loans</Link>
          <span>/</span>
          <span className="font-mono font-medium text-foreground">{loan.loanCode}</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted lg:hidden"
          >
            Details
          </button>
          {loan.status === 'DRAFT' && (
            <button
              onClick={() => activateLoan.mutate(id!)}
              disabled={activateLoan.isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {activateLoan.isPending ? 'Processing...' : 'Activate Loan'}
            </button>
          )}
          {loan.status === 'AWAITING_AGREEMENT' && (
            <button
              onClick={() => confirmAgreement.mutate(id!)}
              disabled={confirmAgreement.isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <FileCheck className="h-3 w-3" />
              {confirmAgreement.isPending ? 'Confirming...' : 'Confirm & Activate'}
            </button>
          )}
          <button className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
            <Download className="h-3 w-3" /> <span className="hidden sm:inline">Export PDF</span>
          </button>
        </div>
      </div>

      {activateLoan.isError && (
        <div className="shrink-0 border-b border-red-200 bg-red-50 px-6 py-2 text-sm text-red-700">
          {(activateLoan.error as any)?.response?.data?.message ?? 'Failed to activate loan.'}
        </div>
      )}

      {confirmAgreement.isError && (
        <div className="shrink-0 border-b border-red-200 bg-red-50 px-6 py-2 text-sm text-red-700">
          {(confirmAgreement.error as any)?.response?.data?.message ?? 'Failed to confirm agreement.'}
        </div>
      )}

      {/* Agreement workflow banner */}
      {loan.status === 'AWAITING_AGREEMENT' && (
        <div className="shrink-0 border-b border-orange-200 bg-orange-50 px-6 py-3 dark:border-orange-800 dark:bg-orange-950/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Upload className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              <div>
                <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
                  {loan.documentState === 'DRAFT_GENERATED'
                    ? 'Agreement generated — upload signed copy to activate'
                    : 'Upload signed agreement to activate this loan'}
                </p>
                <p className="text-xs text-orange-700/70 dark:text-orange-400/70">
                  Go to the Documents tab to upload the signed agreement, then click "Confirm & Activate".
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('documents')}
              className="shrink-0 rounded-md border border-orange-300 bg-white px-3 py-1.5 text-xs font-medium text-orange-700 hover:bg-orange-50 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-300"
            >
              Go to Documents
            </button>
          </div>
        </div>
      )}

      {/* Content: Left panel + Right panel */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left Panel (desktop) ── */}
        <div className="hidden w-[320px] shrink-0 overflow-y-auto border-r bg-card lg:block">
          {sidebarContent}
        </div>

        {/* ── Left Panel (mobile overlay) ── */}
        {showSidebar && (
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setShowSidebar(false)}
          >
            <div
              className="absolute inset-y-0 left-0 w-[320px] max-w-[85vw] overflow-y-auto bg-card shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </div>
          </div>
        )}

        {/* ── Right Panel ── */}
        <div className="flex flex-1 flex-col overflow-hidden">

          {/* Tab bar */}
          <div className="flex shrink-0 items-center gap-0 overflow-x-auto border-b bg-card px-4 sm:px-6">
            {TABS.map((tab) => {
              const isActiveTab = activeTab === tab.id
              let badge: string | null = null
              if (tab.id === 'schedule' && scheduleStats?.overdue) badge = `${scheduleStats.overdue} overdue`
              if (tab.id === 'schedule' && repayments.length) badge = badge ?? `${repayments.length}`
              if (tab.id === 'payments') badge = String(repayments.filter((r) => r.actualAmountPaid).length || 0)

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-[13.5px] transition-colors ${
                    isActiveTab
                      ? 'border-primary font-medium text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                  {badge && (
                    <span
                      className={`rounded-full px-1.5 py-px text-[10.5px] font-medium ${
                        isActiveTab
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
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {activeTab === 'schedule' && (
              <ScheduleTab
                repayments={repayments}
                repaymentsLoading={repaymentsLoading}
                currency={currency}
                loanStatus={loan.status}
                fmtCurrency={fmtCurrency}
                fmtDate={fmtDate}
                onRecordPayment={isActive ? setPaymentEntry : undefined}
              />
            )}

            {activeTab === 'payments' && (
              <PaymentsTab
                repayments={repayments}
                currency={currency}
                fmtCurrency={fmtCurrency}
                fmtDate={fmtDate}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentsTab
                loanId={id!}
                documentState={loan.documentState}
                loanStatus={loan.status}
              />
            )}

            {activeTab === 'activity' && (
              <ActivityTab loanId={id!} />
            )}
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {paymentEntry && (
        <RecordPaymentModal
          entry={paymentEntry}
          loanId={id!}
          currency={currency}
          fmtCurrency={fmtCurrency}
          fmtDate={fmtDate}
          onClose={() => setPaymentEntry(null)}
        />
      )}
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
