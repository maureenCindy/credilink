import { useState } from 'react'
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'
import { useApproveLoan, useLoanApprovals, useRejectLoan } from '@/hooks/useLoanApprovals'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date'
import type { Loan } from '@/types/loan.types'

export function ApprovalsCard({ loan }: { loan: Loan }) {
  const { data, isLoading } = useLoanApprovals(loan.id)
  const approve = useApproveLoan(loan.id)
  const reject = useRejectLoan(loan.id)

  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  if (isLoading || !data) {
    return (
      <div className="bg-card p-4">
        <Header />
        <p className="mt-2 text-xs text-muted-foreground">Loading…</p>
      </div>
    )
  }

  if (data.phase === 'DISABLED' || data.phase === 'NOT_APPLICABLE') {
    return (
      <div className="bg-card p-4">
        <Header />
        <p className="mt-2 text-xs text-muted-foreground">
          {data.phase === 'NOT_APPLICABLE'
            ? 'Loan is past the draft stage; no approval workflow applied.'
            : 'Approval workflow not enabled for this portfolio.'}
        </p>
      </div>
    )
  }

  const canDecide = data.canCurrentUserDecide
  const rejection = data.decisions.find((d) => d.decision === 'REJECTED')

  return (
    <div className="bg-card p-4">
      <Header />
      <div className="mt-2 flex items-center gap-2 text-xs">
        <PhasePill phase={data.phase} approved={data.approvedCount} required={data.requiredApprovers} />
        {data.enforceMakerChecker && (
          <span className="text-[10px] text-muted-foreground">· maker-checker enforced</span>
        )}
      </div>

      {data.phase === 'REJECTED' && rejection && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs dark:border-red-900 dark:bg-red-950/30">
          <p className="font-medium text-red-700 dark:text-red-400">
            Rejected by {rejection.approverName ?? '—'}
          </p>
          {rejection.comment && <p className="mt-1 text-red-600/80 dark:text-red-300/80">{rejection.comment}</p>}
        </div>
      )}

      {data.decisions.length > 0 && data.phase !== 'REJECTED' && (
        <ul className="mt-3 space-y-1.5 text-xs">
          {data.decisions.map((d) => (
            <li key={d.id} className="flex items-center gap-2">
              {d.decision === 'APPROVED' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-red-600" />
              )}
              <span className="text-foreground">{d.approverName ?? '—'}</span>
              <span className="text-muted-foreground">— {formatDate(d.decidedAt)}</span>
            </li>
          ))}
        </ul>
      )}

      {data.phase === 'AWAITING' && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          Waiting for {data.requiredApprovers - data.approvedCount} more approver
          {data.requiredApprovers - data.approvedCount === 1 ? '' : 's'} ·
          {' '}eligible roles: {data.eligibleApproverRoles.join(', ')}
        </p>
      )}

      {canDecide && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => approve.mutate(undefined)}
            disabled={approve.isPending}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
          </button>
          <button
            type="button"
            onClick={() => setShowRejectModal(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-300 px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <XCircle className="h-3.5 w-3.5" /> Reject
          </button>
        </div>
      )}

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
    </div>
  )
}

function Header() {
  return (
    <div className="flex items-center gap-2">
      <ShieldCheck className="h-4 w-4 text-muted-foreground" />
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Approvals</span>
    </div>
  )
}

function PhasePill({ phase, approved, required }: { phase: string; approved: number; required: number }) {
  const map: Record<string, { label: string; cls: string }> = {
    DRAFTING:  { label: 'Drafting',                                cls: 'bg-muted text-muted-foreground' },
    AWAITING:  { label: `Awaiting — ${approved}/${required}`,      cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400' },
    READY:     { label: `Approved — ${approved}/${required}`,      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' },
    REJECTED:  { label: 'Rejected',                                cls: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400' },
    COMPLETED: { label: `Approved (history) — ${approved}/${required}`, cls: 'bg-muted text-foreground' },
  }
  const v = map[phase] ?? { label: phase, cls: 'bg-muted text-muted-foreground' }
  return <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', v.cls)}>{v.label}</span>
}
