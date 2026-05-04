import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCloseLoan, useDeleteLoan, useReopenLoan } from '@/hooks/useLoans'
import { useApproveLoan, useLoanApprovals, useRecallSubmission, useRejectLoan, useSubmitForApproval } from '@/hooks/useLoanApprovals'
import { Can } from '@/providers/PermissionProvider'
import {
  Pencil, Lock, RotateCcw, Send, Undo2, CheckCircle2, XCircle, Wallet, Trash2, AlertTriangle,
  MoreHorizontal,
} from 'lucide-react'
import type { ClosureReason, LoanStatus, RiskState } from '@/types/loan.types'

const CLOSURE_REASONS: { value: ClosureReason; label: string; hint: string }[] = [
  { value: 'FULLY_REPAID',     label: 'Fully repaid',         hint: 'All installments paid as scheduled.' },
  { value: 'EARLY_SETTLEMENT', label: 'Settled early',        hint: 'Paid off ahead of the original maturity date.' },
  { value: 'REFINANCED',       label: 'Refinanced',           hint: 'Replaced by a new loan agreement.' },
  { value: 'WRITTEN_OFF',      label: 'Written off by lender', hint: 'The lender forgave or stopped collecting the debt.' },
  { value: 'CANCELLED',        label: 'Cancelled',            hint: 'Recorded in error or never actually disbursed.' },
]

interface LoanActionBarProps {
  loanId: string
  loanCode?: string
  loanStatus: LoanStatus
  closureReason?: ClosureReason
  repaymentPeriods?: number
  onActivate: () => void
  onRecordRepayment?: () => void
  activateBlockedReason?: string | null
  // True when every schedule row is settled but the backend hasn't auto-closed yet. The
  // "Make repayment" button is hidden in this window so users don't try to record a payment
  // that the engine has nothing left to allocate.
  isFullyPaid?: boolean
}

export function LoanActionBar({ loanId, loanCode, loanStatus, closureReason, onActivate, onRecordRepayment, activateBlockedReason, isFullyPaid }: LoanActionBarProps) {
  const navigate = useNavigate()

  const closeLoan = useCloseLoan()
  const reopenLoan = useReopenLoan()
  const deleteLoan = useDeleteLoan()
  const submit = useSubmitForApproval(loanId)
  const recall = useRecallSubmission(loanId)
  const approve = useApproveLoan(loanId)
  const reject = useRejectLoan(loanId)
  const { data: approvals } = useLoanApprovals(loanStatus === 'DRAFT' ? loanId : '')

  const [showCloseModal, setShowCloseModal] = useState(false)
  const [closeReason, setCloseReason] = useState<ClosureReason>('FULLY_REPAID')
  const [closeNote, setCloseNote] = useState('')
  const [showReopenModal, setShowReopenModal] = useState(false)
  const [reopenNote, setReopenNote] = useState('')
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [overflowOpen, setOverflowOpen] = useState(false)
  const overflowRef = useRef<HTMLDivElement>(null)

  // Close overflow on outside click / Escape — same pattern as PortfolioSwitcher.
  useEffect(() => {
    if (!overflowOpen) return
    const onPointer = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) setOverflowOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOverflowOpen(false) }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [overflowOpen])

  const anyPending = closeLoan.isPending || reopenLoan.isPending || deleteLoan.isPending || submit.isPending || recall.isPending || approve.isPending || reject.isPending
  const anyError = closeLoan.error || reopenLoan.error || deleteLoan.error

  const isCancelledClosure = loanStatus === 'CLOSED' && closureReason === 'CANCELLED'
  const canDelete = loanStatus === 'DRAFT' || isCancelledClosure

  // Approval-aware action visibility — backend computes the gates and exposes them on the summary.
  const phase = approvals?.phase
  const approvalsRequired = (approvals?.requiredApprovers ?? 0) > 0
  const isLockedForApproval = approvalsRequired && (phase === 'AWAITING' || phase === 'READY')
  const canSubmit = loanStatus === 'DRAFT' && (approvals?.canCurrentUserSubmit ?? false)
  const canRecall = loanStatus === 'DRAFT' && (approvals?.canCurrentUserRecall ?? false)
  const canDecide = loanStatus === 'DRAFT' && (approvals?.canCurrentUserDecide ?? false)
  // Show Activate only when no approval is required, or when approvals are READY.
  const showActivate = loanStatus === 'DRAFT' && (!approvalsRequired || phase === 'READY' || phase === 'DISABLED')
  // Highlight: Submit while DRAFTING, Approve when this user can decide, Activate when ready to fire.
  const nextStep: 'submit' | 'approve' | 'activate' | null = canSubmit
    ? 'submit'
    : canDecide
      ? 'approve'
      : (showActivate && !activateBlockedReason ? 'activate' : null)

  return (
    <>
      {/* Action bar — actions on the right; the page <h1> carries the loan code, status badge,
          and risk pill. Approval phase stays here because it's a workflow-state read tied to
          the action surface (Submit / Approve / Recall) on the right. */}
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2 rounded-xl border bg-card px-4 py-3 print:hidden">
        {approvals && approvalsRequired && (
          <ApprovalPhasePill phase={phase} approved={approvals.approvedCount} required={approvals.requiredApprovers} />
        )}
        <div className="flex-1" />

        {/* Edit — DRAFT only, locked once submitted for approval */}
        {loanStatus === 'DRAFT' && (
          <Can entity="loans" action="Edit">
            <button
              onClick={() => navigate(`/loans/new?edit=${loanId}`)}
              disabled={isLockedForApproval}
              title={isLockedForApproval ? 'Locked while awaiting approval — recall the submission to edit' : undefined}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Pencil className="h-3 w-3" /> <span className="hidden sm:inline">Edit</span>
            </button>
          </Can>
        )}

        {/* ── DRAFT actions ── */}
        {canRecall && (
          <button
            type="button"
            onClick={() => recall.mutate()}
            disabled={anyPending}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            <Undo2 className="h-3 w-3" /> Recall
          </button>
        )}
        {canSubmit && (
          <button
            type="button"
            onClick={() => submit.mutate()}
            disabled={anyPending}
            className={
              nextStep === 'submit'
                ? 'inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-[0_0_0_3px] shadow-primary/20 hover:bg-primary/90 disabled:opacity-50'
                : 'inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50'
            }
          >
            <Send className="h-3 w-3" /> Submit for approval
          </button>
        )}
        {canDecide && (
          <>
            <button
              type="button"
              onClick={() => approve.mutate(undefined)}
              disabled={anyPending}
              className={
                nextStep === 'approve'
                  ? 'inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white shadow-[0_0_0_3px] shadow-emerald-500/30 hover:bg-emerald-500 disabled:opacity-50'
                  : 'inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50'
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              type="button"
              onClick={() => setShowRejectModal(true)}
              disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-300 px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
          </>
        )}

        {showActivate && (
          <Can entity="loans" action="Activate">
            <button
              onClick={() => onActivate()}
              disabled={anyPending || !!activateBlockedReason}
              title={activateBlockedReason ?? undefined}
              className={
                nextStep === 'activate'
                  ? 'inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white shadow-[0_0_0_3px] shadow-emerald-500/30 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed'
                  : 'inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed'
              }
            >
              Activate loan
            </button>
          </Can>
        )}

        {/* ── ACTIVE actions ── */}
        {/* Hidden when isFullyPaid: the schedule has nothing left to allocate; the backend
            auto-close path may not have fired yet. Showing the button in that window invites
            an impossible action and a confusing "no unpaid installments" toast. */}
        {loanStatus === 'ACTIVE' && onRecordRepayment && !isFullyPaid && (
          <Can entity="payments" action="Record Payment">
            <button
              onClick={onRecordRepayment}
              disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Wallet className="h-3 w-3" /> Record payment
            </button>
          </Can>
        )}
        {loanStatus === 'ACTIVE' && (
          <Can entity="loans" action="Close">
            <button
              onClick={() => { setCloseReason('FULLY_REPAID'); setCloseNote(''); setShowCloseModal(true) }}
              disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Lock className="h-3 w-3" /> Close
            </button>
          </Can>
        )}

        {/* ── CLOSED actions ── */}
        {loanStatus === 'CLOSED' && (
          <Can entity="loans" action="Close">
            <button
              onClick={() => { setReopenNote(''); setShowReopenModal(true) }}
              disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-3 w-3" /> Re-open
            </button>
          </Can>
        )}

        {/* Overflow menu — destructive/rare actions (Delete) live here so they don't share
            visual weight with primary action buttons. Opens to a small dropdown anchored to
            the trigger; closes on outside-click or Escape. */}
        {canDelete && (
          <Can entity="loans" action="Delete">
            <div ref={overflowRef} className="relative">
              <button
                type="button"
                onClick={() => setOverflowOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={overflowOpen}
                aria-label="More actions"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-background text-muted-foreground hover:bg-muted"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
              {overflowOpen && (
                <div role="menu" className="absolute right-0 top-full z-10 mt-1 min-w-[180px] rounded-md border bg-popover py-1 shadow-md">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setOverflowOpen(false); setDeleteConfirmText(''); setShowDeleteModal(true) }}
                    disabled={anyPending}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    title={isCancelledClosure ? 'Permanently remove this cancelled loan record' : 'Delete this draft loan'}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete loan
                  </button>
                </div>
              )}
            </div>
          </Can>
        )}
      </div>

      {/* Close modal */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowCloseModal(false)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold">Close loan</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Set the closure reason. You can re-open the loan later if needed.
            </p>
            <div className="mt-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Reason</label>
                <select
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value as ClosureReason)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {CLOSURE_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">{CLOSURE_REASONS.find((r) => r.value === closeReason)?.hint}</p>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Note <span className="text-muted-foreground/50">(optional)</span></label>
                <textarea
                  rows={3}
                  value={closeNote}
                  onChange={(e) => setCloseNote(e.target.value)}
                  placeholder="e.g. final payment was settled in cash on 26 Apr"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t pt-3">
              <button onClick={() => setShowCloseModal(false)}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
                Cancel
              </button>
              <button
                disabled={anyPending}
                onClick={() => closeLoan.mutate({ id: loanId, reason: closeReason, note: closeNote || undefined }, {
                  onSuccess: () => setShowCloseModal(false),
                })}
                className="inline-flex h-9 items-center rounded-md bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {closeLoan.isPending ? 'Closing…' : 'Close loan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Re-open modal */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowReopenModal(false)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold">Re-open loan</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              The loan will return to ACTIVE and the closure reason will be cleared. The audit log keeps the close→re-open history.
            </p>
            <div className="mt-4 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Reason for re-opening <span className="text-muted-foreground/50">(optional)</span></label>
              <textarea
                rows={3}
                value={reopenNote}
                onChange={(e) => setReopenNote(e.target.value)}
                placeholder="e.g. Closed by mistake, or lender extended the loan"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t pt-3">
              <button onClick={() => setShowReopenModal(false)}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
                Cancel
              </button>
              <button
                disabled={anyPending}
                onClick={() => reopenLoan.mutate({ id: loanId, note: reopenNote || undefined }, {
                  onSuccess: () => setShowReopenModal(false),
                })}
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {reopenLoan.isPending ? 'Re-opening…' : 'Re-open loan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowDeleteModal(false)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">Delete loan {loanCode ?? ''}?</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isCancelledClosure
                    ? 'This loan was closed as cancelled. Deleting permanently removes it and all its repayment-schedule entries from this portfolio. This cannot be undone.'
                    : 'This draft has not been activated yet. Deleting will remove it permanently. This cannot be undone.'}
                </p>
              </div>
            </div>

            {isCancelledClosure && (
              <div className="mt-4 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Type the loan code <span className="font-mono">{loanCode}</span> to confirm
                </label>
                <input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm font-mono"
                  placeholder={loanCode}
                  autoFocus
                />
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2 border-t pt-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              >
                Cancel
              </button>
              <button
                disabled={
                  anyPending ||
                  (isCancelledClosure && deleteConfirmText.trim() !== (loanCode ?? '__'))
                }
                onClick={() =>
                  deleteLoan.mutate(loanId, {
                    onSuccess: () => {
                      setShowDeleteModal(false)
                      navigate('/loans')
                    },
                  })
                }
                className="inline-flex h-9 items-center rounded-md bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteLoan.isPending ? 'Deleting…' : 'Delete loan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error display */}
      {anyError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {(anyError as any)?.response?.data?.message ?? 'Action failed. Please try again.'}
        </div>
      )}

      {/* Reject modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-lg">
            <h3 className="text-sm font-semibold">Reject loan</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Provide a reason. Rejecting clears prior approvals and returns the loan to drafting so the creator can address issues.
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="e.g. Income documentation incomplete"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowRejectModal(false); setRejectReason('') }}
                className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || reject.isPending}
                onClick={() => {
                  reject.mutate(rejectReason.trim(), {
                    onSuccess: () => { setShowRejectModal(false); setRejectReason('') },
                  })
                }}
                className="inline-flex h-8 items-center rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                Confirm reject
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function RiskStatePill({ state }: { state: RiskState }) {
  const map: Record<RiskState, { label: string; cls: string }> = {
    HEALTHY:    { label: 'Healthy',    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' },
    AT_RISK:    { label: 'At risk',    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400' },
    DELINQUENT: { label: 'Delinquent', cls: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400' },
  }
  const v = map[state]
  if (!v) return null
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider ${v.cls}`}>
      {v.label}
    </span>
  )
}

function ApprovalPhasePill({
  phase,
  approved,
  required,
}: {
  phase?: string
  approved: number
  required: number
}) {
  if (!phase || phase === 'DISABLED' || phase === 'NOT_APPLICABLE' || phase === 'DRAFTING') return null
  const map: Record<string, { label: string; cls: string }> = {
    AWAITING: {
      label: `Awaiting approval · ${approved}/${required}`,
      cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
    },
    READY: {
      label: `Approved · ${approved}/${required}`,
      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
    },
    REJECTED: {
      label: 'Rejected',
      cls: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
    },
  }
  const v = map[phase]
  if (!v) return null
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider ${v.cls}`}>
      {v.label}
    </span>
  )
}
