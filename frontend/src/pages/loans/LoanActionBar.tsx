import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCloseLoan } from '@/hooks/useLoans'
import { Can } from '@/providers/PermissionProvider'
import {
  Download, Pencil, Lock,
} from 'lucide-react'
import type { LoanStatus } from '@/types/loan.types'

interface LoanActionBarProps {
  loanId: string
  loanStatus: LoanStatus
  repaymentPeriods?: number
  onToggleSidebar: () => void
  onActivate: () => void
}

export function LoanActionBar({ loanId, loanStatus, onToggleSidebar, onActivate }: LoanActionBarProps) {
  const navigate = useNavigate()

  const closeLoan = useCloseLoan()

  const [confirmAction, setConfirmAction] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const needsReason = false

  const executeConfirm = () => {
    if (confirmAction === 'close') closeLoan.mutate(loanId)
    setConfirmAction(null)
    setReason('')
  }

  const anyPending = closeLoan.isPending

  const anyError = closeLoan.error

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
          <Can entity="loans" action="Activate">
            <button onClick={() => onActivate()} disabled={anyPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
              Activate Loan
            </button>
          </Can>
        )}

        {/* ── ACTIVE actions ── */}
        {loanStatus === 'ACTIVE' && (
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
