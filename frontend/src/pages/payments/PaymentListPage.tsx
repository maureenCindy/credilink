import { useState } from 'react'
import { usePayments, useApprovePayment, useRejectPayment } from '@/hooks/usePayments'
import { useAuthStore } from '@/stores/auth.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { Check, X, Eye } from 'lucide-react'
import type { Payment } from '@/types/payment.types'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Pending Approval', value: 'PENDING_APPROVAL' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
] as const

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatMethod(method?: string) {
  if (!method) return '—'
  return method.replace(/_/g, ' ')
}

export default function PaymentListPage() {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [viewPayment, setViewPayment] = useState<Payment | null>(null)

  const user = useAuthStore((s) => s.user)
  const canApprove = user?.role === 'OWNER' || user?.role === 'ADMIN' || user?.role === 'FINANCE'

  const { data, isLoading } = usePayments({
    page,
    size: 20,
    status: status || undefined,
  })

  const approvePayment = useApprovePayment()
  const rejectPayment = useRejectPayment()

  const payments = data?.data ?? []
  const pagination = data?.pagination

  function getRowActions(payment: Payment) {
    const actions: Array<{ label: string; icon: typeof Eye; onClick: () => void; destructive?: boolean }> = [
      { label: 'View', icon: Eye, onClick: () => setViewPayment(payment) },
    ]
    if (canApprove && payment.status === 'PENDING_APPROVAL') {
      actions.push(
        { label: 'Approve', icon: Check, onClick: () => approvePayment.mutate(payment.id) },
        { label: 'Reject', icon: X, onClick: () => { setRejectId(payment.id); setRejectReason('') }, destructive: true },
      )
    }
    return actions
  }

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
          <p className="text-muted-foreground">Record, review, and approve payment transactions</p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <StatusFilter
            value={status}
            onChange={(v) => { setStatus(v); setPage(0) }}
            options={STATUS_OPTIONS}
            className="sm:w-48"
          />
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading payments...</p>
          </div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
            <p className="text-lg font-medium">No payments found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {status ? 'Try adjusting your filter' : 'Payments will appear here once recorded'}
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">Loan</th>
                    <th className="px-4 py-3 text-left font-medium">Investor</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                    <th className="px-4 py-3 text-left font-medium">Method</th>
                    <th className="px-4 py-3 text-left font-medium">Date</th>
                    <th className="px-4 py-3 text-left font-medium">Reference</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="w-12 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs">{payment.loanCode ?? '—'}</td>
                      <td className="px-4 py-3">{payment.investorName ?? '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(payment.amount, payment.currency)}
                      </td>
                      <td className="px-4 py-3">{formatMethod(payment.paymentMethod)}</td>
                      <td className="px-4 py-3">{payment.paymentDate}</td>
                      <td className="px-4 py-3 font-mono text-xs">{payment.paymentReference ?? '—'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={payment.status} variant="payment" />
                      </td>
                      <td className="px-4 py-3">
                        <RowActionMenu actions={getRowActions(payment)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} total)
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={pagination.isFirst}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={pagination.isLast}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Reject Modal */}
        {rejectId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
              <h2 className="text-lg font-semibold">Reject Payment</h2>
              <p className="mt-1 text-sm text-muted-foreground">Provide a reason for rejecting this payment.</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Rejection reason..."
                className="mt-4 w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                rows={3}
              />
              <div className="mt-4 flex justify-end gap-2">
                <button
                  onClick={() => setRejectId(null)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  disabled={!rejectReason.trim() || rejectPayment.isPending}
                  onClick={() => {
                    rejectPayment.mutate({ id: rejectId, reason: rejectReason }, {
                      onSuccess: () => setRejectId(null),
                    })
                  }}
                  className="inline-flex h-9 items-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Payment Modal */}
        {viewPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="w-full max-w-lg rounded-lg border bg-card p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Payment Details</h2>
                <button onClick={() => setViewPayment(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 space-y-3">
                <Row label="Loan" value={viewPayment.loanCode ?? '—'} />
                <Row label="Investor" value={viewPayment.investorName ?? '—'} />
                <Row label="Amount" value={formatCurrency(viewPayment.amount, viewPayment.currency)} />
                <Row label="Method" value={formatMethod(viewPayment.paymentMethod)} />
                <Row label="Payment Date" value={viewPayment.paymentDate} />
                <Row label="Reference" value={viewPayment.paymentReference ?? '—'} />
                <Row label="Status" value={viewPayment.status.replace(/_/g, ' ')} />
                {viewPayment.rejectionReason && (
                  <Row label="Rejection Reason" value={viewPayment.rejectionReason} />
                )}
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setViewPayment(null)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{value}</span>
    </div>
  )
}
