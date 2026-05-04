import { useState, useMemo, useCallback } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import { useLoan, useRepayments } from '@/hooks/useLoans'
import { useTasks } from '@/hooks/useTasks'
import { documentsApi } from '@/api/documents.api'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { LoanDetailSidebar, MobileKeyFacts } from './LoanDetailSidebar'
import { StatusBadge } from '@/components/common/StatusBadge'
import { LoanActionBar, RiskStatePill } from './LoanActionBar'
import { ActivateLoanModal } from './ActivateLoanModal'
import { PreActivationReview } from './PreActivationReview'
import { ApprovalsCard } from './ApprovalsCard'
import { RecordPaymentModal } from '@/components/payments/RecordPaymentModal'
import { useLoanApprovals } from '@/hooks/useLoanApprovals'
import { ScheduleTab } from './tabs/ScheduleTab'
import { PaymentHistoryTab } from './tabs/PaymentHistoryTab'
import { DocumentsTab } from './tabs/DocumentsTab'
import { ActivityTab } from './tabs/ActivityTab'
import { TasksTab } from './tabs/TasksTab'
import { CommentsTab } from './tabs/CommentsTab'
import { usePermissions } from '@/providers/PermissionProvider'
import { formatCurrency } from '@/lib/format'
import { ChevronLeft, X } from 'lucide-react'

// ── Tabs ──

type TabId = 'schedule' | 'payment-history' | 'documents' | 'tasks' | 'comments' | 'approvals' | 'activity'

// Tab id stays `comments` to preserve existing deep-links; label updated to "Notes" to match
// what the field actually is (a single notes blob, not a threaded discussion).
const TABS: { id: TabId; label: string }[] = [
  { id: 'schedule', label: 'Repayment Schedule' },
  { id: 'payment-history', label: 'Payments' },
  { id: 'documents', label: 'Documents' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'comments', label: 'Correspondence' },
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

  // URL-synced tab. Default depends on loan state — see `defaultTab` below, computed once
  // the loan + approvals data are available so we can route DRAFT loans to the most actionable
  // tab (Documents when an agreement is pending, Approvals when awaiting decisions).
  //
  // Important: writing the tab to the URL is unconditional. The previous shortcut
  // (`tab === 'schedule' ? {} : { tab }`) cleared the param for Schedule under the assumption
  // that Schedule is always the default. Once state-dependent defaults landed, clearing the
  // URL re-applied the default — meaning a user clicking Schedule on a DRAFT-with-pending-
  // agreement loan got silently bounced back to Documents on the next render. Always-write
  // closes that loop.
  const tabParam = searchParams.get('tab')
  const setActiveTab = useCallback(
    (tab: TabId) => {
      setSearchParams({ tab }, { replace: true })
    },
    [setSearchParams],
  )

  // Record payment modal
  // Mobile sidebar toggle
  const [showActivateModal, setShowActivateModal] = useState(false)
  const [showRepaymentModal, setShowRepaymentModal] = useState(false)

  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)

  // Banner dismissals — persisted only for the current session so they reappear after the
  // user reloads if the underlying state is still pending. localStorage scoped per-loan.
  const [dismissedAgreement, setDismissedAgreement] = useState<boolean>(() => {
    try { return sessionStorage.getItem(`loan:${id}:dismissed:agreement`) === '1' } catch { return false }
  })
  const dismissAgreementBanner = useCallback(() => {
    setDismissedAgreement(true)
    try { sessionStorage.setItem(`loan:${id}:dismissed:agreement`, '1') } catch { /* ignore */ }
  }, [id])

  // Correspondence (comments) state lives entirely inside CommentsTab now — no per-page
  // notes editing flags needed. canSeeField gate stays so we deny access to the tab content
  // for users without the required field tier.
  const { canSeeField, canAccess } = usePermissions()
  const canSeePayments = canAccess('payments')
  const canSeeTasks = canAccess('tasks')
  // Correspondence is gated on full field-tier on `loans`; users below that tier shouldn't
  // see a tab they can only land on a "no permission" message inside.
  const canSeeCorrespondence = canSeeField('loans', 'full')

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
  // Tasks tab badge: count parent tasks only. Sub-tasks roll up under their parent in
  // the list view, so counting them in the badge would over-state the work the user has.
  // Mirrors the filter the TasksTab list itself uses.
  const { data: tasksData } = useTasks({ loanId: id!, parentOnly: true, size: 1 })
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

  // Default tab: DRAFT routes the user to the most actionable thing first. When the URL
  // already names a tab, that wins. We compute lazily so we don't redirect on mount — just
  // render the right tab content.
  const defaultTab: TabId = (() => {
    if (isDraft) {
      if (loan.documentState === 'PENDING') return 'documents'
      if (approvalSummary?.phase === 'AWAITING' || approvalSummary?.phase === 'DRAFTING') return 'approvals'
    }
    return 'schedule'
  })()
  const requestedTab: TabId = isValidTab(tabParam) ? tabParam : defaultTab
  // If the URL deep-links to a tab the user can no longer access (e.g. payments-tab link
  // shared from a higher-permission session), fall back to the default rather than render an
  // empty pane the data fetch would 403 on anyway.
  const activeTab: TabId = (
    (requestedTab === 'payment-history' && !canSeePayments)
    || (requestedTab === 'tasks' && !canSeeTasks)
    || (requestedTab === 'comments' && !canSeeCorrespondence)
  ) ? defaultTab : requestedTab

  return (
    <div className="min-h-[calc(100vh-64px)] overflow-y-auto p-4 sm:p-6">

        {/* Page heading — real <h1> for screen readers/print/SEO, paired with the lifecycle
            status (DRAFT/ACTIVE/CLOSED) and the risk pill (HEALTHY/AT_RISK/DELINQUENT) so a
            user lands on the page knowing both "where in the flow" and "is it healthy". The
            risk pill renders only on ACTIVE loans where the computation is meaningful. */}
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Link
            to="/loans"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Back to loans"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <h1 className="font-mono text-base font-semibold tracking-tight sm:text-lg">{loan.loanCode}</h1>
          <StatusBadge status={loan.status} variant="loan" />
          {loan.status === 'ACTIVE' && loan.riskState && <RiskStatePill state={loan.riskState} />}
        </div>

        {/* Mobile-only "key facts" strip. Replaces the full sidebar on small screens so the
            tabs surface above the fold instead of after 9 stacked sections. Desktop keeps the
            sticky sidebar (hidden lg:block on the column below). */}
        <MobileKeyFacts
          loan={loan}
          nextPayment={nextPayment}
          scheduleStats={scheduleStats}
          onTabSelect={(t) => setActiveTab(t)}
        />

        <LoanActionBar
          loanId={id!}
          loanCode={loan.loanCode}
          loanStatus={loan.status}
          closureReason={loan.closureReason}
          repaymentPeriods={loan.repaymentPeriods}
          onActivate={() => setShowActivateModal(true)}
          onRecordRepayment={() => setShowRepaymentModal(true)}
          activateBlockedReason={activateBlockedReason}
          // Auto-close runs server-side when the final payment lands, but the UI may render
          // before that transaction completes. Suppress "Make repayment" in that window so
          // the user doesn't try to record a payment with zero outstanding allocations.
          isFullyPaid={!!repayments.length && repayments.every((r) => r.status === 'PAID' || r.status === 'WAIVED')}
        />

        {showActivateModal && loan && (
          <ActivateLoanModal loan={loan} onClose={() => setShowActivateModal(false)} />
        )}

        {showRepaymentModal && loan && (
          <RecordPaymentModal
            loan={loan}
            schedule={repayments}
            onClose={() => setShowRepaymentModal(false)}
          />
        )}

        {/* Agreement workflow banner — dismissable for the session so users who've uploaded
            a doc and are awaiting verification aren't yelled at every page load. The banner
            still re-appears on a fresh session if the document is still pending. */}
        {loan.documentState === 'PENDING' && loan.status === 'DRAFT' && !dismissedAgreement && (
          <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-lg bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
            <div className="flex-1 leading-relaxed">
              <strong>Signed agreement required</strong>
              {' — '}
              Upload a signed agreement in the Documents tab to enable activation.
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => setActiveTab('documents')}
                className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300"
              >
                Documents
              </button>
              <button
                onClick={dismissAgreementBanner}
                aria-label="Dismiss agreement banner"
                className="rounded-full p-1 text-amber-700/70 hover:bg-amber-100 dark:text-amber-400/70 dark:hover:bg-amber-900/40"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Maturing-soon callout — fires on ACTIVE loans within 14 days of maturity, even when
            no payment is overdue. Gives users a heads-up to plan, not a panic message.

            Day count uses date-only arithmetic so a maturity of "2026-05-10" reads the same
            for users in any timezone (the previous Date.now() vs. UTC parse could shift the
            count by ±1 across timezones). "Today" gets a dedicated label since "in 0 days"
            reads oddly. */}
        {isActive && loan.maturityDate && (() => {
          const todayMidnight = new Date()
          todayMidnight.setHours(0, 0, 0, 0)
          const matMidnight = new Date(`${loan.maturityDate.split('T')[0]}T00:00:00`)
          if (isNaN(matMidnight.getTime())) return null
          const daysLeft = Math.round((matMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
          if (daysLeft < 0 || daysLeft > 14) return null
          const headline = daysLeft === 0
            ? 'Maturing today'
            : `Maturing in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`
          return (
            <div role="status" className="mb-3 flex items-start gap-2.5 rounded-lg bg-blue-50 p-3.5 text-sm text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
              <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-500" aria-hidden="true" />
              <div className="flex-1 leading-relaxed">
                <strong>{headline}</strong>
                {' — '}
                Final repayment due {matMidnight.toLocaleDateString()}. Plan ahead.
              </div>
              <button
                onClick={() => setActiveTab('schedule')}
                className="shrink-0 rounded-full border border-blue-300 bg-white px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-300"
              >
                View schedule
              </button>
            </div>
          )
        })()}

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

        {/* 2-column on lg+. Mobile renders only the tabs column — the sidebar's compact
            "key facts" strip up top covers the at-a-glance need without pushing the tabs
            below 9 stacked sections. */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[380px_1fr] print:grid-cols-1">

          {/* ── Column 1: Sidebar — desktop only, hidden on mobile ── */}
          <div className="hidden lg:block">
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
              {(() => {
                // Build the tab list for this loan's state. Two state-driven shapes:
                //   • Hide tabs that don't apply (Payments on DRAFT; empty Activity; Approvals
                //     when no workflow or already completed).
                //   • Reorder: when approvals are pending decisions, promote Approvals to slot 2
                //     so the user reaches the actionable surface without scanning through
                //     Documents/Tasks/Notes first.
                const filtered = TABS
                  // Payments tab: hide on DRAFT (no payments yet) or when the user has no
                  // `payments` entity access at all (the data fetch would 403; tab would be a
                  // dead-end). Backend mirrors this with @RequiresPermission(payments, read).
                  .filter((t) => !(isDraft && t.id === 'payment-history'))
                  .filter((t) => !(t.id === 'payment-history' && !canSeePayments))
                  // Tasks tab: hide when user has no `tasks` access — same reasoning as
                  // Payments. Backend mirrors with @RequiresPermission(tasks, read).
                  .filter((t) => !(t.id === 'tasks' && !canSeeTasks))
                  // Correspondence tab: hide when user lacks full field-tier on loans. The
                  // content gate below was already enforcing this — hiding the tab too means
                  // the user doesn't see a tab they can only land on a deny message.
                  .filter((t) => !(t.id === 'comments' && !canSeeCorrespondence))
                  .filter((t) => {
                    if (t.id === 'activity') return activityCount > 0
                    if (t.id !== 'approvals') return true
                    if (!approvalSummary || approvalSummary.requiredApprovers <= 0) return false
                    return approvalSummary.phase !== 'COMPLETED' && approvalSummary.phase !== 'NOT_APPLICABLE'
                  })

                // Promote Approvals to position 2 (right after Schedule) while in flight.
                const inFlight = approvalSummary?.phase === 'AWAITING' || approvalSummary?.phase === 'DRAFTING'
                const ordered = inFlight
                  ? (() => {
                      const idx = filtered.findIndex((t) => t.id === 'approvals')
                      if (idx <= 1) return filtered
                      const copy = filtered.slice()
                      const [approvals] = copy.splice(idx, 1)
                      copy.splice(1, 0, approvals)
                      return copy
                    })()
                  : filtered

                return ordered
              })().map((tab) => {
                const isActiveTab = activeTab === tab.id
                // Standardised badge semantics: counts only — status info lives inside the tab
                // content, not on the tab label. Schedule-overdue gets a danger tone when the
                // active loan has overdue rows; otherwise everything's a neutral count.
                let badge: number | null = null
                if (tab.id === 'schedule' && repayments.length) badge = repayments.length
                if (tab.id === 'payment-history' && paymentCount > 0) badge = paymentCount
                if (tab.id === 'documents' && docCount > 0) badge = docCount
                if (tab.id === 'tasks' && taskCount > 0) badge = taskCount
                if (tab.id === 'approvals' && approvalSummary) {
                  // Required approvers as the count (e.g. "2/3" replaced with "3" — phase
                  // information shows in the tab content).
                  badge = approvalSummary.requiredApprovers
                }
                if (tab.id === 'activity' && activityCount > 0) badge = activityCount
                // Schedule tab gets a danger tint when there's overdue work — the only state
                // info we surface on the bar, because it's actionable from anywhere on the page.
                const danger = tab.id === 'schedule' && (scheduleStats?.overdue ?? 0) > 0

                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActiveTab ? 'page' : undefined}
                    className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-[13.5px] transition-colors ${
                      isActiveTab
                        ? 'border-primary font-medium text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                    {badge != null && badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-px text-[10.5px] font-medium tabular-nums ${
                          danger
                            ? 'bg-destructive/10 text-destructive'
                            : isActiveTab
                              ? 'bg-primary/10 text-primary'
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
                <TasksTab loanId={id!} />
              )}

              {activeTab === 'approvals' && (
                <ApprovalsCard loan={loan} />
              )}

              {/* Tab visibility + activeTab fallback already enforce canSeeCorrespondence,
                  so by the time we render here the user has the right field tier. The inner
                  gate that lived here became unreachable and was removed. */}
              {activeTab === 'comments' && <CommentsTab loanId={id!} />}

              {activeTab === 'activity' && (
                <ActivityTab loanId={id!} />
              )}
            </div>
          </div>
        </div>

    </div>
  )
}
