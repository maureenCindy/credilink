import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { useDeleteRepayment } from '@/hooks/usePayments'
import { useLoan, useRepayments } from '@/hooks/useLoans'
import { usePermissions } from '@/providers/PermissionProvider'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { cn } from '@/lib/utils'
import { AlertTriangle, Eye, Paperclip, Pencil, Receipt, Trash2 } from 'lucide-react'
import type { Payment } from '@/types/payment.types'
import { RecordPaymentModal } from '@/components/payments/RecordPaymentModal'
import { PaymentDetailModal } from '@/components/payments/PaymentDetailModal'

// v1 method labels — must stay in sync with PaymentDetailModal. Worth a shared constant
// later if we add a third surface.
const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank transfer',
  MOBILE_MONEY: 'Mobile money',
  CASH: 'Cash',
  OTHER: 'Other',
}

// Status filter chips. "Recorded" lumps RECORDED + VERIFIED (both credit the schedule);
// "Disputed" surfaces the rare audit-attention rows. "All" is the default.
type StatusFilter = 'all' | 'recorded' | 'disputed'

interface PaymentHistoryTabProps {
  loanId: string
  currency: string
}

export function PaymentHistoryTab({ loanId, currency }: PaymentHistoryTabProps) {
  const { data: paymentsData, isLoading } = useQuery({
    queryKey: [...queryKeys.payments.all, 'loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId).then((r) => r.data),
  })
  const { data: loanData } = useLoan(loanId)
  const { data: repaymentsData } = useRepayments(loanId)
  const deletePayment = useDeleteRepayment(loanId)
  // Edit and delete share the same "ledger mutation" semantics as recording a payment, so we
  // gate them on the same action. Backend enforces the specific update/delete permission
  // separately (defense-in-depth), so users without the finer-grained perm get a 403 if they
  // somehow trigger the mutation.
  const { can } = usePermissions()
  const canMutatePayment = can('payments', 'Record Payment')
  // Edits and deletes are blocked server-side once the loan is CLOSED (see PaymentService
  // state guards). Mirror the rule client-side so the buttons aren't dangled on a closed
  // loan's history view.
  const isLoanActive = loanData?.data?.status === 'ACTIVE'
  const canEditOrDelete = canMutatePayment && isLoanActive
  // Field-tier check: a tenant can hide payments.amount for a role; if so we mask the column
  // so the figure doesn't leak through this surface.
  const { state: amountVis } = useFieldVisibility('payments', 'amount')
  const amountVisible = amountVis !== 'hidden'

  const payments = paymentsData?.data ?? []

  // Settled payments (RECORDED + VERIFIED) are the ones that credit the schedule. The header
  // total now sums only those — DISPUTED and PENDING_VERIFICATION shouldn't inflate the
  // figure, since the engine doesn't credit them. Same rule the schedule recompute uses.
  const settledTotal = useMemo(
    () => payments.reduce((s, p) => p.status === 'RECORDED' || p.status === 'VERIFIED' ? s + Number(p.amount) : s, 0),
    [payments],
  )
  const disputedCount = useMemo(() => payments.filter((p) => p.status === 'DISPUTED').length, [payments])

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const filteredPayments = useMemo(() => {
    if (statusFilter === 'all') return payments
    if (statusFilter === 'disputed') return payments.filter((p) => p.status === 'DISPUTED')
    // 'recorded' bucket pairs RECORDED + VERIFIED — both are "this counts" states.
    return payments.filter((p) => p.status === 'RECORDED' || p.status === 'VERIFIED')
  }, [payments, statusFilter])

  const [viewing, setViewing] = useState<Payment | null>(null)
  const [editing, setEditing] = useState<Payment | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    )
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold">Payments</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {payments.length} transaction{payments.length !== 1 ? 's' : ''}
            {settledTotal > 0 && ` · ${formatCurrency(settledTotal, currency)} settled`}
            {disputedCount > 0 && ` · ${disputedCount} disputed`}
          </p>
        </div>
        {/* Status filter chips — only render when there's something to filter. Compact and
            keyboard-reachable; mirror of the Schedule tab's filter pattern. */}
        {payments.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterChip label={`All · ${payments.length}`} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
            <FilterChip
              label={`Recorded · ${payments.length - disputedCount}`}
              active={statusFilter === 'recorded'}
              onClick={() => setStatusFilter('recorded')}
              tone="emerald"
            />
            {disputedCount > 0 && (
              <FilterChip label={`Disputed · ${disputedCount}`} active={statusFilter === 'disputed'} onClick={() => setStatusFilter('disputed')} tone="red" />
            )}
          </div>
        )}
      </div>

      {payments.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <Receipt className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Period(s)</th>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Payment date</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Method</th>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Reference</th>
                <th className="px-3 py-2 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 70 }}>Proof</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 130 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-xs text-muted-foreground">
                    No payments match this filter.
                  </td>
                </tr>
              ) : filteredPayments.map((payment) => {
                const isConfirmingDelete = confirmDeleteId === payment.id
                const periods = payment.allocations && payment.allocations.length > 0
                  ? payment.allocations.map((a) => a.periodNumber ?? '?').join(', ')
                  : payment.periodNumber?.toString() ?? '—'
                const isDisputed = payment.status === 'DISPUTED'
                const hasProof = !!payment.proofOfPaymentPath
                return (
                  <tr
                    key={payment.id}
                    className={cn(
                      'border-b last:border-0 hover:bg-muted/30',
                      // DISPUTED rows get a red tint so they read as audit-attention at a
                      // glance, the same treatment Schedule uses for OVERDUE.
                      isDisputed && 'bg-destructive/5 hover:bg-destructive/10',
                    )}
                  >
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{periods}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span>{formatDate(payment.paymentDate)}</span>
                        {/* DISPUTED is the only non-default status meaningful in v1 — surface
                            it inline so reviewers don't miss it. RECORDED/VERIFIED render
                            no badge since they're the normal "this counts" path. */}
                        {isDisputed && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-400" title="The lender has disputed this payment">
                            <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                            Disputed
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">
                      {amountVisible
                        ? formatCurrency(Number(payment.amount), currency)
                        : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {payment.paymentMethod ? METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                      {payment.paymentReference ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {/* Proof of payment is the audit artifact for the out-of-band transfer.
                          Surface presence at a glance — paperclip when attached, muted "—"
                          when not so a reviewer can spot evidence gaps quickly. */}
                      {hasProof ? (
                        <button
                          type="button"
                          onClick={() => setViewing(payment)}
                          title="Proof attached — click to view"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                        >
                          <Paperclip className="h-3 w-3" />
                        </button>
                      ) : (
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground" title="No proof of payment attached">
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {isConfirmingDelete ? (
                        <div className="flex items-center justify-end gap-1.5 text-xs">
                          <span className="text-muted-foreground">Delete?</span>
                          <button
                            disabled={deletePayment.isPending}
                            onClick={() => deletePayment.mutate(payment.id, { onSuccess: () => setConfirmDeleteId(null) })}
                            className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-500 disabled:opacity-50"
                          >
                            Yes
                          </button>
                          <button onClick={() => setConfirmDeleteId(null)} className="rounded-md border px-2 py-1 hover:bg-muted">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setViewing(payment)}
                            title="View details"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border hover:bg-muted"
                          >
                            <Eye className="h-3 w-3" />
                          </button>
                          {canEditOrDelete && (
                            <>
                              <button
                                onClick={() => setEditing(payment)}
                                title="Edit"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border hover:bg-muted"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(payment.id)}
                                title="Delete"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewing && (
        <PaymentDetailModal payment={viewing} currency={currency} onClose={() => setViewing(null)} />
      )}

      {editing && loanData?.data && repaymentsData?.data && (
        <RecordPaymentModal
          loan={loanData.data}
          schedule={repaymentsData.data}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

// Compact pill used in the toolbar's status filter row. Tone adds a subtle accent so
// "Disputed · 2" reads as the kind of attention it deserves at a glance. Mirror of the
// chip pattern used in ScheduleTab's filter row.
function FilterChip({
  label, active, onClick, tone,
}: {
  label: string
  active: boolean
  onClick: () => void
  tone?: 'red' | 'emerald'
}) {
  const toneClass =
    tone === 'red' ? 'border-red-300 text-red-700 dark:border-red-800 dark:text-red-400' :
    tone === 'emerald' ? 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400' :
    ''
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
        active
          ? 'border-primary bg-primary/10 text-primary'
          : cn('bg-background hover:bg-muted', toneClass),
      )}
    >
      {label}
    </button>
  )
}
