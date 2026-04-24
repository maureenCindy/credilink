import { useState } from 'react'
import { usePayments, useVerifyPayment, useDisputePayment } from '@/hooks/usePayments'
import { Can } from '@/providers/PermissionProvider'
import { StatusBadge } from '@/components/common/StatusBadge'
import { cn } from '@/lib/utils'
import { CheckCircle, XCircle, Download, ChevronLeft, ChevronRight, CreditCard } from 'lucide-react'
import { toast } from 'sonner'
import { formatCurrency } from '@/lib/format'
import { usePortfolioCurrency } from '@/stores/portfolio.store'
import type { Payment } from '@/types/payment.types'

const STATUS_FILTERS = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'PENDING_VERIFICATION' },
  { label: 'Verified', value: 'VERIFIED' },
  { label: 'Disputed', value: 'DISPUTED' },
]

export default function PaymentListPage() {
  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const portfolioCurrency = usePortfolioCurrency()

  const { data, isLoading } = usePayments({ page, size: 20, status: statusFilter || undefined })
  const verifyPayment = useVerifyPayment()
  const disputePayment = useDisputePayment()

  const payments = data?.data ?? []
  const pagination = data?.pagination

  const handleReject = (id: string) => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection')
      return
    }
    disputePayment.mutate({ id, reason: rejectReason }, {
      onSuccess: () => { setRejectingId(null); setRejectReason('') },
    })
  }

  const fmt = (val: number | string, currency?: string) =>
    formatCurrency(val, currency || portfolioCurrency)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="text-sm text-muted-foreground">
          Manage payment records, approvals, and proof of payment.
        </p>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => { setStatusFilter(f.value); setPage(0) }}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              statusFilter === f.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Payment list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg border bg-muted/30" />)}
        </div>
      ) : payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <CreditCard className="h-8 w-8 text-muted-foreground/40" />
          <p className="mt-3 text-sm font-medium">No payments found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {statusFilter ? 'Try adjusting the filter' : 'Payments will appear here when recorded against loans'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {payments.map((payment: Payment) => (
            <div key={payment.id} className="rounded-lg border bg-card">
              <div className="flex items-center gap-4 px-4 py-3">
                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium font-mono">{payment.loanCode || '—'}</span>
                    <StatusBadge status={payment.status} variant="payment" />
                    {payment.periodNumber && (
                      <span className="text-[10px] text-muted-foreground">Period {payment.periodNumber}</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{new Date(payment.paymentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    {payment.paymentMethod && <span>{payment.paymentMethod.replace('_', ' ')}</span>}
                    {payment.paymentReference && <span className="font-mono">Ref: {payment.paymentReference}</span>}
                    {payment.recordedByName && <span>by {payment.recordedByName}</span>}
                  </div>
                </div>

                {/* Amount */}
                <div className="text-right">
                  <p className="text-sm font-semibold">{fmt(payment.amount, payment.currency)}</p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1">
                  {payment.status === 'PENDING_VERIFICATION' && (
                    <>
                      <Can entity="payments" action="Approve">
                        <button
                          onClick={() => verifyPayment.mutate(payment.id)}
                          disabled={verifyPayment.isPending}
                          className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                          title="Verify"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </button>
                      </Can>
                      <Can entity="payments" action="Reject">
                        <button
                          onClick={() => setRejectingId(payment.id)}
                          className="rounded-md p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                          title="Dispute"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      </Can>
                    </>
                  )}
                  {payment.proofOfPaymentPath && (
                    <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent" title="Download proof">
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Rejection reason inline */}
              {payment.status === 'DISPUTED' && payment.rejectionReason && (
                <div className="border-t px-4 py-2 text-xs text-red-600 dark:text-red-400">
                  Disputed: {payment.rejectionReason}
                </div>
              )}

              {/* Reject form inline */}
              {rejectingId === payment.id && (
                <div className="border-t px-4 py-3 space-y-2">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejection"
                    className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReject(payment.id)}
                      disabled={disputePayment.isPending}
                      className="inline-flex h-8 items-center rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                    >
                      {disputePayment.isPending ? 'Rejecting...' : 'Confirm Reject'}
                    </button>
                    <button
                      onClick={() => { setRejectingId(null); setRejectReason('') }}
                      className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Page {pagination.page + 1} of {pagination.totalPages}</p>
          <div className="flex gap-1">
            <button disabled={pagination.isFirst} onClick={() => setPage((p) => Math.max(0, p - 1))} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button disabled={pagination.isLast} onClick={() => setPage((p) => p + 1)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
