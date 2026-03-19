import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActivateLoan, useConfirmAgreement, useCloseLoan } from '@/hooks/useLoans'
import { Can } from '@/providers/PermissionProvider'
import { Download, FileCheck, Pencil, Lock } from 'lucide-react'
import type { LoanStatus } from '@/types/loan.types'

interface LoanActionBarProps {
  loanId: string
  loanStatus: LoanStatus
  onToggleSidebar: () => void
}

export function LoanActionBar({ loanId, loanStatus, onToggleSidebar }: LoanActionBarProps) {
  const navigate = useNavigate()
  const activateLoan = useActivateLoan()
  const confirmAgreement = useConfirmAgreement()
  const closeLoan = useCloseLoan()
  const [showCloseConfirm, setShowCloseConfirm] = useState(false)

  return (
    <>
      <div className="mb-3 flex items-center justify-end gap-2 rounded-xl border bg-card px-4 py-3 print:hidden" data-print-hide>
        {/* Mobile sidebar toggle */}
        <button
          onClick={onToggleSidebar}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted lg:hidden"
        >
          Details
        </button>
        <div className="flex-1" />

        {/* Edit — only DRAFT / AWAITING_AGREEMENT */}
        <Can entity="loans" action="Edit">
          {(loanStatus === 'DRAFT' || loanStatus === 'AWAITING_AGREEMENT') && (
            <button
              onClick={() => navigate(`/loans/new?edit=${loanId}`)}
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
          {loanStatus === 'DRAFT' && (
            <button
              onClick={() => activateLoan.mutate(loanId)}
              disabled={activateLoan.isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {activateLoan.isPending ? 'Processing...' : 'Activate Loan'}
            </button>
          )}
        </Can>
        <Can entity="loans" action="Change Status">
          {loanStatus === 'AWAITING_AGREEMENT' && (
            <button
              onClick={() => confirmAgreement.mutate(loanId)}
              disabled={confirmAgreement.isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <FileCheck className="h-3 w-3" />
              {confirmAgreement.isPending ? 'Confirming...' : 'Confirm & Activate'}
            </button>
          )}
        </Can>
        <Can entity="loans" action="Change Status">
          {(loanStatus === 'ACTIVE' || loanStatus === 'MATURED') && (
            <>
              {showCloseConfirm ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Close this loan?</span>
                  <button
                    onClick={() => { closeLoan.mutate(loanId); setShowCloseConfirm(false) }}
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
    </>
  )
}
