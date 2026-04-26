import { useState, useMemo, useCallback, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import { useLoan, useRepayments, useUpdateNotes } from '@/hooks/useLoans'
import { useTasks } from '@/hooks/useTasks'
import { documentsApi } from '@/api/documents.api'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { LoanDetailSidebar } from './LoanDetailSidebar'
import { LoanActionBar } from './LoanActionBar'
import { ActivateLoanModal } from './ActivateLoanModal'
import { PreActivationReview } from './PreActivationReview'
import { ApprovalsCard } from './ApprovalsCard'
import { RecordRepaymentModal } from './RecordRepaymentModal'
import { useLoanApprovals } from '@/hooks/useLoanApprovals'
import { ScheduleTab } from './tabs/ScheduleTab'
import { PaymentHistoryTab } from './tabs/PaymentHistoryTab'
import { DocumentsTab } from './tabs/DocumentsTab'
import { ActivityTab } from './tabs/ActivityTab'
import { TasksTab } from './tabs/TasksTab'
import { CommentsTab } from './tabs/CommentsTab'
import { usePermissions } from '@/providers/PermissionProvider'
import { formatCurrency } from '@/lib/format'
import { ChevronLeft } from 'lucide-react'

// ── Tabs ──

type TabId = 'schedule' | 'payment-history' | 'documents' | 'tasks' | 'comments' | 'approvals' | 'activity'

const TABS: { id: TabId; label: string }[] = [
  { id: 'schedule', label: 'Repayment Schedule' },
  { id: 'payment-history', label: 'Payments' },
  { id: 'documents', label: 'Documents' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'comments', label: 'Comments' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'activity', label: 'Activity' },
]

function isValidTab(tab: string | null): tab is TabId {
  return tab === 'schedule' || tab === 'payment-history' || tab === 'documents' || tab === 'tasks' || tab === 'comments' || tab === 'approvals' || tab === 'activity'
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
  const [showActivateModal, setShowActivateModal] = useState(false)
  const [showRepaymentModal, setShowRepaymentModal] = useState(false)

  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)
  const updateNotes = useUpdateNotes()

  // Notes editing
  const [editingNotes, setEditingNotes] = useState(false)
  const [notesText, setNotesText] = useState('')
  const notesTextRef = useRef(notesText)
  notesTextRef.current = notesText
  const { canSeeField } = usePermissions()

  const loan = loanData?.data
  const repayments = repaymentsData?.data ?? []

  const { data: approvalSummary } = useLoanApprovals(id!)
  const activateBlockedReason: string | null =
    loan?.status === 'DRAFT' && approvalSummary && approvalSummary.requiredApprovers > 0 && approvalSummary.phase !== 'READY'
      ? approvalSummary.phase === 'DRAFTING'
        ? 'Submit for approval first'
        : approvalSummary.phase === 'AWAITING'
          ? `Awaiting ${approvalSummary.requiredApprovers - approvalSummary.approvedCount} more approver(s)`
          : approvalSummary.phase === 'REJECTED'
            ? 'Loan was rejected — address feedback and resubmit'
            : null
      : null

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

  // Activity badge count — uses the unified activity feed (status changes + audit events) plus payments.
  const { data: activityData } = useQuery({
    queryKey: ['loan-activity', id],
    queryFn: () => apiClient.get<ApiResponse<any[]>>(`/loans/${id}/activity`).then((r) => r.data.data),
    enabled: !!id,
  })
  const activityCount = (activityData?.length ?? 0) + paymentCount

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

  const currency = loan.currency
  const isActive = loan.status === 'ACTIVE'

  const isDraft = loan.status === 'DRAFT'

  return (
    <div className="min-h-[calc(100vh-64px)] overflow-y-auto p-4 sm:p-6">

        <LoanActionBar
          loanId={id!}
          loanCode={loan.loanCode}
          loanStatus={loan.status}
          closureReason={loan.closureReason}
          riskState={loan.riskState}
          repaymentPeriods={loan.repaymentPeriods}
          onActivate={() => setShowActivateModal(true)}
          onRecordRepayment={() => setShowRepaymentModal(true)}
          activateBlockedReason={activateBlockedReason}
        />

        {showActivateModal && loan && (
          <ActivateLoanModal loan={loan} onClose={() => setShowActivateModal(false)} />
        )}

        {showRepaymentModal && loan && (
          <RecordRepaymentModal
            loan={loan}
            schedule={repayments}
            onClose={() => setShowRepaymentModal(false)}
          />
        )}

        {/* Agreement workflow banner */}
        {loan.documentState === 'PENDING' && loan.status === 'DRAFT' && (
          <div className="mb-3 flex items-start gap-2.5 rounded-lg bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
            <div className="flex-1 leading-relaxed">
              <strong>Signed agreement required</strong>
              {' — '}
              Upload a signed agreement in the Documents tab to enable activation.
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
              {formatCurrency(overdueTotal, currency)} outstanding. Review the Payments tab to follow up.
            </div>
            <button
              onClick={() => setActiveTab('payment-history')}
              className="shrink-0 rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-red-950 dark:text-red-300"
            >
              Payments
            </button>
          </div>
        )}

        {/* Pre-activation review (DRAFT only) */}
        {loan.status === 'DRAFT' && <PreActivationReview loan={loan} />}

        {/* 2-column on lg+, stacked on mobile (sidebar appears above tabs) */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[380px_1fr] print:grid-cols-1">

          {/* ── Column 1: Sidebar — always rendered, sticky on desktop ── */}
          <div>
            <div className="space-y-4 lg:sticky lg:top-6">
              <div className="overflow-hidden rounded-xl border bg-card">
                <LoanDetailSidebar loan={loan} nextPayment={nextPayment} scheduleStats={scheduleStats} />
              </div>
            </div>
          </div>

          {/* ── Column 2: Tabs + content ── */}
          <div className="overflow-hidden rounded-xl border bg-card">
            {/* Tab bar */}
            <div className="flex items-center gap-0 overflow-x-auto border-b px-4 sm:px-5">
              {TABS
                .filter((t) => !(isDraft && t.id === 'payment-history'))
                .filter((t) => {
                  // Approvals tab only while DRAFT and a workflow is configured.
                  if (t.id !== 'approvals') return true
                  if (!approvalSummary || approvalSummary.requiredApprovers <= 0) return false
                  return approvalSummary.phase !== 'COMPLETED' && approvalSummary.phase !== 'NOT_APPLICABLE'
                })
                .map((tab) => {
                const isActiveTab = activeTab === tab.id
                let badge: string | null = null
                if (tab.id === 'schedule' && scheduleStats?.overdue) badge = `${scheduleStats.overdue} overdue`
                if (tab.id === 'schedule' && repayments.length) badge = badge ?? `${repayments.length}`
                if (tab.id === 'payment-history' && paymentCount > 0) badge = String(paymentCount)
                if (tab.id === 'documents' && docCount > 0) badge = String(docCount)
                if (tab.id === 'tasks' && taskCount > 0) badge = String(taskCount)
                if (tab.id === 'comments' && loan.notes) badge = '1'
                if (tab.id === 'approvals' && approvalSummary) {
                  badge = approvalSummary.phase === 'AWAITING' || approvalSummary.phase === 'DRAFTING'
                    ? `${approvalSummary.approvedCount}/${approvalSummary.requiredApprovers}`
                    : approvalSummary.phase === 'REJECTED' ? 'Rejected'
                    : approvalSummary.phase === 'READY' || approvalSummary.phase === 'COMPLETED' ? '✓' : null
                }
                if (tab.id === 'activity' && activityCount > 0) badge = String(activityCount)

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
                  loan={loan}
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

              {activeTab === 'approvals' && (
                <ApprovalsCard loan={loan} />
              )}

              {activeTab === 'comments' && (
                canSeeField('loans', 'full')
                  ? <CommentsTab
                      notes={loan.notes}
                      editingNotes={editingNotes}
                      setEditingNotes={setEditingNotes}
                      notesText={notesText}
                      setNotesText={setNotesText}
                      onSave={() => {
                        updateNotes.mutate({ id: id!, notes: notesTextRef.current })
                        setEditingNotes(false)
                      }}
                      isSaving={updateNotes.isPending}
                    />
                  : <div className="text-center py-10 text-muted-foreground">You do not have permission to view loan notes</div>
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
