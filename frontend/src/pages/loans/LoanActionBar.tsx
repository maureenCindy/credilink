import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  useConfirmAgreement, useCloseLoan,
  useSubmitForApproval, useApproveLoan, useRejectLoan,
  useMarkDefaulted, useMarkRestructured, useWriteOff,
} from '@/hooks/useLoans'
import { Can } from '@/providers/PermissionProvider'
import { useActivePortfolioId } from '@/stores/portfolio.store'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import {
  Download, FileCheck, Pencil, Lock, Send, CheckCircle, XCircle,
  AlertTriangle, RefreshCw, FileX,
} from 'lucide-react'
import type { LoanStatus } from '@/types/loan.types'

interface LifecycleStage {
  stage: string
  isEnabled: boolean
  displayOrder: number
}

/** Ordered lifecycle flow — defines valid "next" transitions per status */
const NEXT_STAGES: Record<string, string[]> = {
  DRAFT: ['PENDING_APPROVAL', 'ACTIVE'],
  PENDING_APPROVAL: ['AWAITING_AGREEMENT', 'ACTIVE', 'DRAFT'],
  AWAITING_AGREEMENT: ['ACTIVE'],
  ACTIVE: ['DEFAULTED', 'RESTRUCTURED', 'CLOSED'],
  DEFAULTED: ['WRITTEN_OFF'],
  MATURED: ['CLOSED'],
}

interface LoanActionBarProps {
  loanId: string
  loanStatus: LoanStatus
  repaymentPeriods?: number
  onToggleSidebar: () => void
  onActivate: () => void
}

export function LoanActionBar({ loanId, loanStatus, onToggleSidebar, onActivate }: LoanActionBarProps) {
  const navigate = useNavigate()
  const portfolioId = useActivePortfolioId()

  // Fetch lifecycle stages for this portfolio
  const { data: stagesData } = useQuery({
    queryKey: ['lifecycle-stages', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<LifecycleStage[]>>(`/portfolios/${portfolioId}/lifecycle-stages`).then((r) => r.data.data),
    enabled: !!portfolioId,
    staleTime: 5 * 60 * 1000,
  })

  const stages = stagesData ?? []
  const isStageEnabled = (stage: string) => stages.find((s) => s.stage === stage)?.isEnabled ?? true
  const isNextStage = (targetStage: string) => (NEXT_STAGES[loanStatus] ?? []).includes(targetStage)

  const confirmAgreement = useConfirmAgreement()
  const closeLoan = useCloseLoan()
  const submitForApproval = useSubmitForApproval()
  const approveLoan = useApproveLoan()
  const rejectLoan = useRejectLoan()
  const markDefaulted = useMarkDefaulted()
  const markRestructured = useMarkRestructured()
  const writeOff = useWriteOff()

  const [confirmAction, setConfirmAction] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const needsReason = confirmAction === 'reject' || confirmAction === 'defaulted' || confirmAction === 'restructured' || confirmAction === 'writeoff'

  const executeConfirm = () => {
    if (confirmAction === 'close') closeLoan.mutate(loanId)
    if (confirmAction === 'reject') rejectLoan.mutate({ id: loanId, reason: reason || undefined })
    if (confirmAction === 'defaulted') markDefaulted.mutate({ id: loanId, reason: reason || undefined })
    if (confirmAction === 'restructured') markRestructured.mutate({ id: loanId, reason: reason || undefined })
    if (confirmAction === 'writeoff') writeOff.mutate({ id: loanId, reason: reason || undefined })
    setConfirmAction(null)
    setReason('')
  }

  const anyPending = confirmAgreement.isPending || closeLoan.isPending ||
    submitForApproval.isPending || approveLoan.isPending || rejectLoan.isPending ||
    markDefaulted.isPending || markRestructured.isPending || writeOff.isPending

  const anyError = confirmAgreement.error || closeLoan.error ||
    submitForApproval.error || approveLoan.error || rejectLoan.error ||
    markDefaulted.error || markRestructured.error || writeOff.error

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2 rounded-xl border bg-card px-4 py-3 print:hidden">
        {/* Mobile sidebar toggle */}
        <button onClick={onToggleSidebar} className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted lg:hidden">
          Details
        </button>
        <div className="flex-1" />

        {/* Edit — DRAFT only */}
        {loanStatus === 'DRAFT' && (
          <Can entity="loans" action="Edit">
            <button onClick={() => navigate(`/loans/new?edit=${loanId}`)} className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
              <Pencil className="h-3 w-3" /> <span className="hidden sm:inline">Edit</span>
            </button>
          </Can>
        )}

        {/* Export */}
        <Can entity="loans" action="Export">
          <button className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
            <Download className="h-3 w-3" /> <span className="hidden sm:inline">Export PDF</span>
          </button>
        </Can>

        {/* ── DRAFT actions ── */}
        {loanStatus === 'DRAFT' && (
          <>
            {isStageEnabled('PENDING_APPROVAL') && (
              <Can entity="loans" action="Submit for Approval">
                <button onClick={() => submitForApproval.mutate(loanId)} disabled={anyPending}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
                  <Send className="h-3 w-3" /> Submit for Approval
                </button>
              </Can>
            )}
            {!isStageEnabled('PENDING_APPROVAL') && (
              <Can entity="loans" action="Activate">
                <button onClick={() => onActivate()} disabled={anyPending}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                  Activate Loan
                </button>
              </Can>
            )}
          </>
        )}

        {/* ── PENDING_APPROVAL actions ── */}
        {loanStatus === 'PENDING_APPROVAL' && (
          <>
            <Can entity="loans" action="Approve">
              <button onClick={() => approveLoan.mutate(loanId)} disabled={anyPending}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                <CheckCircle className="h-3 w-3" /> {approveLoan.isPending ? 'Approving...' : 'Approve'}
              </button>
            </Can>
            <Can entity="loans" action="Reject">
              <button onClick={() => setConfirmAction('reject')}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-background px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">
                <XCircle className="h-3 w-3" /> Reject
              </button>
            </Can>
          </>
        )}

        {/* ── AWAITING_AGREEMENT actions ── */}
        {loanStatus === 'AWAITING_AGREEMENT' && (
          <Can entity="loans" action="Activate">
            <button onClick={() => confirmAgreement.mutate(loanId)} disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
              <FileCheck className="h-3 w-3" /> {confirmAgreement.isPending ? 'Confirming...' : 'Confirm & Activate'}
            </button>
          </Can>
        )}

        {/* ── ACTIVE actions ── */}
        {loanStatus === 'ACTIVE' && (
          <>
            {isStageEnabled('DEFAULTED') && isNextStage('DEFAULTED') && (
              <Can entity="loans" action="Mark Defaulted">
                <button onClick={() => setConfirmAction('defaulted')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-background px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">
                  <AlertTriangle className="h-3 w-3" /> Default
                </button>
              </Can>
            )}
            {isStageEnabled('RESTRUCTURED') && isNextStage('RESTRUCTURED') && (
              <Can entity="loans" action="Mark Restructured">
                <button onClick={() => setConfirmAction('restructured')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber-200 bg-background px-3 text-xs font-medium text-amber-600 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-950">
                  <RefreshCw className="h-3 w-3" /> Restructure
                </button>
              </Can>
            )}
            {isStageEnabled('CLOSED') && isNextStage('CLOSED') && (
              <Can entity="loans" action="Close">
                <button onClick={() => setConfirmAction('close')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
                  <Lock className="h-3 w-3" /> Close
                </button>
              </Can>
            )}
          </>
        )}

        {/* ── DEFAULTED actions ── */}
        {loanStatus === 'DEFAULTED' && isStageEnabled('WRITTEN_OFF') && isNextStage('WRITTEN_OFF') && (
          <Can entity="loans" action="Write Off">
            <button onClick={() => setConfirmAction('writeoff')}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-background px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">
              <FileX className="h-3 w-3" /> Write Off
            </button>
          </Can>
        )}

        {/* ── MATURED actions ── */}
        {loanStatus === 'MATURED' && isStageEnabled('CLOSED') && (
          <Can entity="loans" action="Close">
            <button onClick={() => setConfirmAction('close')}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
              <Lock className="h-3 w-3" /> Close
            </button>
          </Can>
        )}
      </div>

      {/* Confirmation dialog */}
      {confirmAction && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/10 px-4 py-3">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
            {confirmAction === 'close' && 'Are you sure you want to close this loan?'}
            {confirmAction === 'reject' && 'Reject this loan? It will be returned to draft.'}
            {confirmAction === 'defaulted' && 'Mark this loan as defaulted?'}
            {confirmAction === 'restructured' && 'Mark this loan as restructured?'}
            {confirmAction === 'writeoff' && 'Write off this loan? This action is significant.'}
          </p>
          {needsReason && (
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (optional)"
              className="mt-2 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            />
          )}
          <div className="mt-2 flex gap-2">
            <button onClick={executeConfirm} disabled={anyPending}
              className="inline-flex h-8 items-center rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50">
              {anyPending ? 'Processing...' : 'Confirm'}
            </button>
            <button onClick={() => { setConfirmAction(null); setReason('') }}
              className="inline-flex h-8 items-center rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Error display */}
      {anyError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {(anyError as any)?.response?.data?.message ?? 'Action failed. Please try again.'}
        </div>
      )}
    </>
  )
}
