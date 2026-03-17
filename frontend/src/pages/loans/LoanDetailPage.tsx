import { useState, useMemo, useCallback } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useLoan, useRepayments, useActivateLoan, useConfirmAgreement, useCloseLoan, useUpdateNotes } from '@/hooks/useLoans'
import { useTasks } from '@/hooks/useTasks'
import { documentsApi } from '@/api/documents.api'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { investorsApi } from '@/api/investors.api'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ScheduleTab } from './tabs/ScheduleTab'
import { PaymentHistoryTab } from './tabs/PaymentHistoryTab'
import { DocumentsTab } from './tabs/DocumentsTab'
import { ActivityTab } from './tabs/ActivityTab'
import { TasksTab } from './tabs/TasksTab'
import { Can, Field as FieldGate } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import { Download, ArrowRight, ChevronLeft, FileCheck, Pencil, Lock, CalendarClock, StickyNote, Send } from 'lucide-react'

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

type TabId = 'schedule' | 'payment-history' | 'documents' | 'tasks' | 'comments' | 'activity'

const TABS: { id: TabId; label: string }[] = [
  { id: 'schedule', label: 'Repayment Schedule' },
  { id: 'payment-history', label: 'Payment History' },
  { id: 'documents', label: 'Documents' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'comments', label: 'Comments' },
  { id: 'activity', label: 'Activity' },
]

function isValidTab(tab: string | null): tab is TabId {
  return tab === 'schedule' || tab === 'payment-history' || tab === 'documents' || tab === 'tasks' || tab === 'comments' || tab === 'activity'
}

// ── Skeleton ──

function LoanDetailSkeleton() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="h-8 w-24 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[380px_1fr]">
          <div className="space-y-4">
            <div className="rounded-xl border bg-card p-5 space-y-4">
              <div className="h-6 w-32 animate-pulse rounded bg-muted" />
              <div className="flex gap-2">
                <div className="h-5 w-16 animate-pulse rounded-full bg-muted" />
                <div className="h-5 w-28 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            </div>
            <div className="rounded-xl border bg-card p-5 space-y-3">
              <div className="h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex gap-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-5 w-16 animate-pulse rounded bg-muted" />
              ))}
            </div>
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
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
  // Mobile sidebar toggle
  const [showSidebar, setShowSidebar] = useState(false)

  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)
  const activateLoan = useActivateLoan()
  const confirmAgreement = useConfirmAgreement()
  const closeLoan = useCloseLoan()
  const updateNotes = useUpdateNotes()

  // Close loan confirmation
  const [showCloseConfirm, setShowCloseConfirm] = useState(false)

  // Notes editing
  const [editingNotes, setEditingNotes] = useState(false)
  const [notesText, setNotesText] = useState('')

  const loan = loanData?.data
  const repayments = repaymentsData?.data ?? []

  // Fetch investor details
  const { data: investorData } = useQuery({
    queryKey: ['investors', 'detail', loan?.investorId],
    queryFn: () => investorsApi.getById(loan!.investorId).then((r) => r.data),
    enabled: !!loan?.investorId,
  })
  const investor = investorData?.data

  // Document count for badge
  const { data: docsData } = useQuery({
    queryKey: queryKeys.documents.loan(id!),
    queryFn: () => documentsApi.getLoanDocuments(id!).then((r) => r.data),
    enabled: !!id,
  })
  const docCount = docsData?.data?.length ?? 0

  // Payment count for badge
  const { data: loanPaymentsData } = useQuery({
    queryKey: [...queryKeys.payments.all, 'loan', id],
    queryFn: () => paymentsApi.getByLoan(id!).then((r) => r.data),
    enabled: !!id,
  })
  const paymentCount = loanPaymentsData?.data?.length ?? 0

  // Task count for badge
  const { data: tasksData } = useTasks({ loanId: id!, size: 1 })
  const taskCount = tasksData?.pagination?.totalElements ?? 0

  // Repayment stats
  const scheduleStats = useMemo(() => {
    if (!repayments.length) return null
    const paid = repayments.filter((r) => r.status === 'PAID')
    const overdue = repayments.filter((r) => r.status === 'OVERDUE')
    const totalExpected = repayments.reduce((s, r) => s + (parseFloat(String(r.expectedAmount)) || 0), 0)
    const totalPaid = repayments.reduce((s, r) => s + (parseFloat(String(r.actualAmountPaid ?? 0))), 0)
    const progressPct = totalExpected > 0 ? Math.min(100, (totalPaid / totalExpected) * 100) : 0
    return { paid: paid.length, overdue: overdue.length, totalPaid, totalExpected, progressPct }
  }, [repayments])

  // Next payment due
  const nextPayment = useMemo(() => {
    const upcoming = repayments
      .filter((r) => r.status === 'PENDING' || r.status === 'PARTIAL' || r.status === 'OVERDUE')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    return upcoming[0] ?? null
  }, [repayments])

  // Overdue repayments
  const overdueRepayments = useMemo(() => {
    return repayments.filter((r) => r.status === 'OVERDUE')
  }, [repayments])

  const overdueTotal = useMemo(() => {
    return overdueRepayments.reduce((s, r) => s + (parseFloat(String(r.expectedAmount)) || 0) - (parseFloat(String(r.actualAmountPaid ?? 0))), 0)
  }, [overdueRepayments])

  if (isLoading) return <LoanDetailSkeleton />

  if (isError || !loan) {
    return (
      <div className="space-y-4 p-6">
        <Link to="/loans" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="mr-1 h-4 w-4" /> Back to Loans
        </Link>
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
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
      <div className="border-b px-5 pb-5 pt-5">
        <div className="mt-2 flex items-center gap-2">
          <StatusBadge status={loan.status} variant="loan" />
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
            {fmtInterestModel(loan.interestModel)}
          </span>
        </div>
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
            <div className="absolute left-0 right-0 top-0 h-0.5 bg-primary" />
            <p className="text-[10px] text-muted-foreground">Disbursed</p>
            <p className="text-[12px] font-medium"><FieldGate entity="loans" minTier="basic">{fmtDate(loan.disbursementDate)}</FieldGate></p>
          </div>
          <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
            <div className={cn('absolute left-0 right-0 top-0 h-0.5', overdueDays ? 'bg-red-500' : 'bg-violet-500')} />
            <p className="text-[10px] text-muted-foreground">Maturity</p>
            <p className={cn('text-[12px] font-medium', overdueDays && 'text-destructive')}>
              <FieldGate entity="loans" minTier="basic">{fmtDate(loan.maturityDate)}</FieldGate>
            </p>
          </div>
          <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
            <div className={cn('absolute left-0 right-0 top-0 h-0.5', overdueDays ? 'bg-red-500' : 'bg-emerald-500')} />
            <p className="text-[10px] text-muted-foreground">
              {overdueDays ? 'Overdue' : 'To maturity'}
            </p>
            <p className={cn('text-[12px] font-semibold', overdueDays && 'text-destructive')}>
              <FieldGate entity="loans" minTier="basic">{overdueDays ? `${overdueDays}d` : loan.status === 'DRAFT' ? '—' : `${Math.max(0, dtm)}d`}</FieldGate>
            </p>
          </div>
        </div>
      </div>

      {/* Next payment due */}
      <FieldGate entity="loans" minTier="standard">
      {isActive && nextPayment && (() => {
        const expected = parseFloat(String(nextPayment.expectedAmount)) || 0
        const paid = parseFloat(String(nextPayment.actualAmountPaid ?? 0)) || 0
        const remaining = Math.max(expected - paid, 0)
        const isPartial = paid > 0 && paid < expected
        return (
          <div className="border-b px-5 py-4">
            <SidebarLabel>Next payment due</SidebarLabel>
            <div className="flex items-center gap-3 rounded-xl border p-3">
              <div className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                nextPayment.status === 'OVERDUE'
                  ? 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400'
                  : 'bg-primary/10 text-primary'
              )}>
                <CalendarClock className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-light tabular-nums leading-none">
                  {fmtCurrency(remaining, currency)}
                </p>
                {isPartial && (
                  <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                    {fmtCurrency(paid, currency)} of {fmtCurrency(expected, currency)} paid
                  </p>
                )}
                <p className={cn(
                  'mt-0.5 text-[11px]',
                  nextPayment.status === 'OVERDUE' ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground'
                )}>
                  {nextPayment.status === 'OVERDUE' ? 'Overdue' : 'Due'} {fmtDate(nextPayment.dueDate)} · Period {nextPayment.periodNumber}
                </p>
              </div>
            </div>
          </div>
        )
      })()}
      </FieldGate>

      {/* Progress */}
      <FieldGate entity="loans" minTier="standard">
      {scheduleStats && (
        <div className="border-b px-5 py-4">
          <SidebarLabel>Repayment progress</SidebarLabel>
          <div className="flex items-center gap-3">
            <span className={cn(
              'text-3xl font-light',
              scheduleStats.progressPct >= 75 ? 'text-emerald-600 dark:text-emerald-400' :
              scheduleStats.progressPct >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'
            )}>
              {scheduleStats.progressPct.toFixed(0)}%
            </span>
            <div className="flex-1">
              <div className="mb-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    scheduleStats.progressPct >= 75 ? 'bg-emerald-500' :
                    scheduleStats.progressPct >= 40 ? 'bg-amber-500' : 'bg-primary'
                  )}
                  style={{ width: `${scheduleStats.progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>{fmtCurrency(scheduleStats.totalPaid, currency)} repaid</span>
                <span>of {fmtCurrency(scheduleStats.totalExpected, currency)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
      </FieldGate>

      {/* Key metrics */}
      <div className="border-b px-4 py-4">
        <SidebarLabel className="px-1">Financials</SidebarLabel>
        <div className="grid grid-cols-2 gap-2">
          <FieldGate entity="loans" minTier="standard">
            <MetricCard label="Principal" value={fmtCurrency(loan.principalAmount, currency)} accent="primary" />
          </FieldGate>
          <FieldGate entity="loans" minTier="full">
            <MetricCard label="Maturity amount" value={loan.maturityAmount ? fmtCurrency(loan.maturityAmount, currency) : '—'} accent="violet" />
          </FieldGate>
          <FieldGate entity="loans" minTier="full">
            <MetricCard label="Total interest" value={loan.totalInterest ? fmtCurrency(loan.totalInterest, currency) : '—'} accent="amber" />
          </FieldGate>
          <FieldGate entity="loans" minTier="standard">
            <MetricCard label="Monthly repayment" value={loan.monthlyRepayment ? fmtCurrency(loan.monthlyRepayment, currency) : '—'} accent="emerald" />
          </FieldGate>
          <FieldGate entity="loans" minTier="standard">
            <MetricCard label="Interest rate" value={`${loan.interestRate}%`} accent="primary" />
          </FieldGate>
          <FieldGate entity="loans" minTier="full">
            <MetricCard label="Effective rate" value={loan.effectiveRate ? `${loan.effectiveRate}%` : '—'} accent="primary" />
          </FieldGate>
        </div>
      </div>

      {/* Loan details */}
      <div className="border-b px-5 py-4">
        <SidebarLabel>Loan details</SidebarLabel>
        <FieldGate entity="loans" minTier="basic">
          <DetailRow label="Tenor" value={`${loan.tenorMonths ?? '—'} months / ${loan.tenorDays ?? '—'} days`} />
          <DetailRow label="Repayment periods" value={String(loan.repaymentPeriods)} />
          <DetailRow label="Currency" value={loan.currency} />
        </FieldGate>
        <DetailRow label="Loan code" value={loan.loanCode} mono />
      </div>

      {/* Assigned officer */}
      {loan.assignedOfficerName && (
        <div className="border-b px-5 py-4">
          <SidebarLabel>Assigned officer</SidebarLabel>
          <div className="rounded-xl border p-3">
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
        </div>
      )}

      {/* Investor */}
      <FieldGate entity="loans" minTier="basic">
      <div className="px-5 py-4">
        <SidebarLabel>Investor</SidebarLabel>
        <button
          onClick={() => navigate(`/investors/${loan.investorId}`)}
          className="flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50"
        >
          <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[13px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
            {initials(loan.investorName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">{loan.investorName}</p>
            <p className="truncate text-[11.5px] text-muted-foreground">
              {investor ? `${investor.investorCode}` : loan.investorId}
            </p>
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </div>
      </FieldGate>
    </>
  )

  return (
    <div className="min-h-[calc(100vh-64px)] overflow-y-auto p-4 sm:p-6">

        {/* Action bar */}
        <div className="mb-3 flex items-center justify-end gap-2 rounded-xl border bg-card px-4 py-3 print:hidden" data-print-hide>
          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted lg:hidden"
          >
            Details
          </button>
          <div className="flex-1" />

          {/* Edit — only DRAFT / AWAITING_AGREEMENT */}
          <Can entity="loans" action="Edit">
            {(loan.status === 'DRAFT' || loan.status === 'AWAITING_AGREEMENT') && (
              <button
                onClick={() => navigate(`/loans/new?edit=${id}`)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <Pencil className="h-3 w-3" /> <span className="hidden sm:inline">Edit</span>
              </button>
            )}
          </Can>

          {/* Export PDF */}
          <Can entity="loans" action="Export">
            <button className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
              <Download className="h-3 w-3" /> <span className="hidden sm:inline">Export PDF</span>
            </button>
          </Can>

          {/* Status actions — right side */}
          <Can entity="loans" action="Change Status">
            {loan.status === 'DRAFT' && (
              <button
                onClick={() => activateLoan.mutate(id!)}
                disabled={activateLoan.isPending}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {activateLoan.isPending ? 'Processing...' : 'Activate Loan'}
              </button>
            )}
          </Can>
          <Can entity="loans" action="Change Status">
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
          </Can>
          <Can entity="loans" action="Change Status">
            {(loan.status === 'ACTIVE' || loan.status === 'MATURED') && (
              <>
                {showCloseConfirm ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Close this loan?</span>
                    <button
                      onClick={() => { closeLoan.mutate(id!); setShowCloseConfirm(false) }}
                      disabled={closeLoan.isPending}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                    >
                      {closeLoan.isPending ? 'Closing...' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => setShowCloseConfirm(false)}
                      className="inline-flex h-8 items-center rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCloseConfirm(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-background px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    <Lock className="h-3 w-3" /> Close Loan
                  </button>
                )}
              </>
            )}
          </Can>
        </div>

        {activateLoan.isError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {(activateLoan.error as any)?.response?.data?.message ?? 'Failed to activate loan.'}
          </div>
        )}

        {confirmAgreement.isError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {(confirmAgreement.error as any)?.response?.data?.message ?? 'Failed to confirm agreement.'}
          </div>
        )}

        {closeLoan.isError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {(closeLoan.error as any)?.response?.data?.message ?? 'Failed to close loan.'}
          </div>
        )}

        {/* Agreement workflow banner */}
        {loan.status === 'AWAITING_AGREEMENT' && (
          <div className="mb-3 flex items-start gap-2.5 rounded-lg bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
            <div className="flex-1 leading-relaxed">
              <strong>
                {loan.documentState === 'DRAFT_GENERATED'
                  ? 'Agreement generated'
                  : 'Signed agreement required'}
              </strong>
              {' — '}
              {loan.documentState === 'DRAFT_GENERATED'
                ? 'Download the draft, get it signed, and upload the signed copy to activate this loan.'
                : 'Upload a signed agreement in the Documents tab, then click "Confirm & Activate".'}
            </div>
            <button
              onClick={() => setActiveTab('documents')}
              className="shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300"
            >
              Documents
            </button>
          </div>
        )}

        {/* Overdue repayments banner */}
        {isActive && overdueRepayments.length > 0 && (
          <div className="mb-3 flex items-start gap-2.5 rounded-lg bg-red-50 p-3.5 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-red-500" />
            <div className="flex-1 leading-relaxed">
              <strong>{overdueRepayments.length} repayment{overdueRepayments.length > 1 ? 's' : ''} overdue</strong>
              {' — '}
              {fmtCurrency(overdueTotal, currency)} outstanding. Review the Payments tab to follow up.
            </div>
            <button
              onClick={() => setActiveTab('payment-history')}
              className="shrink-0 rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-red-950 dark:text-red-300"
            >
              Payments
            </button>
          </div>
        )}

        {/* 2-column layout */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[380px_1fr] print:grid-cols-1">

          {/* ── Column 1: Sidebar content (desktop) ── */}
          <div className="hidden lg:block">
            <div className="sticky top-6 space-y-4">
              <div className="overflow-hidden rounded-xl border bg-card">
                {sidebarContent}
              </div>
            </div>
          </div>

          {/* ── Column 1: Mobile overlay ── */}
          {showSidebar && (
            <div
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              onClick={() => setShowSidebar(false)}
            >
              <div
                className="absolute inset-y-0 left-0 w-90 max-w-[85vw] overflow-y-auto bg-card shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                {sidebarContent}
              </div>
            </div>
          )}

          {/* ── Column 2: Tabs + content ── */}
          <div className="overflow-hidden rounded-xl border bg-card">
            {/* Tab bar */}
            <div className="flex items-center gap-0 overflow-x-auto border-b px-4 sm:px-5">
              {TABS.map((tab) => {
                const isActiveTab = activeTab === tab.id
                let badge: string | null = null
                if (tab.id === 'schedule' && scheduleStats?.overdue) badge = `${scheduleStats.overdue} overdue`
                if (tab.id === 'schedule' && repayments.length) badge = badge ?? `${repayments.length}`
                if (tab.id === 'payment-history' && paymentCount > 0) badge = String(paymentCount)
                if (tab.id === 'documents' && docCount > 0) badge = String(docCount)
                if (tab.id === 'tasks' && taskCount > 0) badge = String(taskCount)
                if (tab.id === 'comments' && loan.notes) badge = '1'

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
            <div className="p-4 sm:p-5">
              {activeTab === 'schedule' && (
                <ScheduleTab
                  repayments={repayments}
                  repaymentsLoading={repaymentsLoading}
                  currency={currency}
                  loanStatus={loan.status}
                  fmtCurrency={fmtCurrency}
                  fmtDate={fmtDate}
                />
              )}

              {activeTab === 'payment-history' && (
                <PaymentHistoryTab
                  loanId={id!}
                  currency={currency}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsTab
                  loanId={id!}
                  documentState={loan.documentState}
                  loanStatus={loan.status}
                />
              )}

              {activeTab === 'tasks' && (
                <TasksTab loanId={id!} loanCurrency={loan?.currency} repaymentSchedule={repaymentsData?.data} />
              )}

              {activeTab === 'comments' && (
                <FieldGate entity="loans" minTier="full">
                  <CommentsTab
                    notes={loan.notes}
                    editingNotes={editingNotes}
                    setEditingNotes={setEditingNotes}
                    notesText={notesText}
                    setNotesText={setNotesText}
                    onSave={() => {
                      updateNotes.mutate({ id: id!, notes: notesText })
                      setEditingNotes(false)
                    }}
                    isSaving={updateNotes.isPending}
                  />
                </FieldGate>
              )}

              {activeTab === 'activity' && (
                <ActivityTab loanId={id!} />
              )}
            </div>
          </div>
        </div>

    </div>
  )
}

// ── Sub-components ──

function SidebarLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('mb-3 text-[10px] font-medium uppercase tracking-widest text-muted-foreground', className)}>
      {children}
    </p>
  )
}

function MetricCard({ label, value, accent }: {
  label: string
  value: string
  accent: 'primary' | 'violet' | 'amber' | 'emerald'
}) {
  const accentColors = {
    primary: 'bg-primary',
    violet: 'bg-violet-500',
    amber: 'bg-amber-500',
    emerald: 'bg-emerald-500',
  }

  return (
    <div className="relative overflow-hidden rounded-xl border p-3">
      <div className={cn('absolute left-0 right-0 top-0 h-0.5', accentColors[accent])} />
      <p className="mb-1 text-[10px] text-muted-foreground">{label}</p>
      <p className="text-[15px] font-light tabular-nums leading-none tracking-tight">{value}</p>
    </div>
  )
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn('text-sm font-medium', mono && 'font-mono')}>{value}</span>
    </div>
  )
}

function CommentsTab({
  notes,
  editingNotes,
  setEditingNotes,
  notesText,
  setNotesText,
  onSave,
  isSaving,
}: {
  notes?: string
  editingNotes: boolean
  setEditingNotes: (v: boolean) => void
  notesText: string
  setNotesText: (v: string) => void
  onSave: () => void
  isSaving: boolean
}) {
  return (
    <div className="space-y-4">
      {/* Notes section */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium">Loan Notes</h3>
          {!editingNotes && (
            <Can entity="loans" action="Edit">
              <button
                onClick={() => { setNotesText(notes ?? ''); setEditingNotes(true) }}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium hover:bg-muted"
              >
                <Pencil className="h-3 w-3" /> {notes ? 'Edit' : 'Add note'}
              </button>
            </Can>
          )}
        </div>

        {editingNotes ? (
          <div className="space-y-3">
            <textarea
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              rows={5}
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Add notes about this loan..."
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={onSave}
                disabled={isSaving}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={() => { setEditingNotes(false); setNotesText(notes ?? '') }}
                className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : notes ? (
          <div className="rounded-lg border p-4">
            <div className="flex items-start gap-2.5">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{notes}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
            <StickyNote className="mb-2 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No notes yet</p>
            <p className="mt-0.5 text-xs text-muted-foreground/70">Add notes to keep track of important details about this loan.</p>
          </div>
        )}
      </div>
    </div>
  )
}
