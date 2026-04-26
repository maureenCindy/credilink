import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { useDeleteRepayment } from '@/hooks/usePayments'
import { useLoan, useRepayments } from '@/hooks/useLoans'
import { Eye, Pencil, Receipt, Trash2 } from 'lucide-react'
import type { Payment } from '@/types/payment.types'
import { RecordRepaymentModal } from '../RecordRepaymentModal'
import { PaymentDetailModal } from '../PaymentDetailModal'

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

  const payments = paymentsData?.data ?? []
  const totalRecorded = payments.reduce((s, p) => s + Number(p.amount), 0)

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
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold">Payments</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {payments.length} transaction{payments.length !== 1 ? 's' : ''}
            {totalRecorded > 0 && ` · ${formatCurrency(totalRecorded, currency)} total recorded`}
          </p>
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <Receipt className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Period(s)</th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Payment date</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 140 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => {
                const isConfirmingDelete = confirmDeleteId === payment.id
                const periods = payment.allocations && payment.allocations.length > 0
                  ? payment.allocations.map((a) => a.periodNumber ?? '?').join(', ')
                  : payment.periodNumber?.toString() ?? '—'
                return (
                  <tr key={payment.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">{periods}</td>
                    <td className="px-3.5 py-2.5">{formatDate(payment.paymentDate)}</td>
                    <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                      {formatCurrency(Number(payment.amount), currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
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
        <RecordRepaymentModal
          loan={loanData.data}
          schedule={repaymentsData.data}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
