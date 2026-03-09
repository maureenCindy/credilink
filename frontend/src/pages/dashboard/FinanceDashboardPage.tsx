import { Link } from 'react-router-dom'
import { useFinanceDashboard, useApprovePayment, useRejectPayment } from '@/hooks/usePayments'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Clock, CheckCircle, XCircle, DollarSign, AlertTriangle, Check, X } from 'lucide-react'
import { useState } from 'react'

function formatCurrency(amount: number, currency = 'KES') {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

export default function FinanceDashboardPage() {
  const { data, isLoading } = useFinanceDashboard()
  const approvePayment = useApprovePayment()
  const rejectPayment = useRejectPayment()
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const dashboard = data?.data

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Loading dashboard...</p>
      </div>
    )
  }

  if (!dashboard) return null

  const cards = [
    { label: 'Pending Approvals', value: dashboard.pendingApprovals, icon: Clock, color: 'text-amber-600' },
    { label: 'Approved This Month', value: dashboard.approvedThisMonth, icon: CheckCircle, color: 'text-green-600' },
    { label: 'Rejected This Month', value: dashboard.rejectedThisMonth, icon: XCircle, color: 'text-red-600' },
    { label: 'Collected This Month', value: formatCurrency(dashboard.totalCollectedThisMonth), icon: DollarSign, color: 'text-primary' },
    { label: 'Outstanding Repayments', value: dashboard.totalOutstanding, icon: AlertTriangle, color: 'text-amber-600' },
  ]

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <card.icon className={`h-5 w-5 ${card.color}`} />
              <span className="text-sm text-muted-foreground">{card.label}</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Recent Payments / Approval Queue */}
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Recent Payments</h2>
            <p className="text-sm text-muted-foreground">Latest payment transactions across all loans</p>
          </div>
          <Link
            to="/payments"
            className="text-sm font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        {dashboard.recentPayments.length === 0 ? (
          <div className="mt-6 flex items-center justify-center rounded-lg border border-dashed py-8">
            <p className="text-sm text-muted-foreground">No payments recorded yet</p>
          </div>
        ) : (
          <div className="mt-4 rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium">Loan</th>
                  <th className="px-4 py-3 text-left font-medium">Investor</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-left font-medium">Date</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.recentPayments.map((p) => (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs">{p.loanCode ?? '—'}</td>
                    <td className="px-4 py-3">{p.investorName ?? '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="px-4 py-3">{p.paymentDate}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} variant="payment" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status === 'PENDING_APPROVAL' && (
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => approvePayment.mutate(p.id)}
                            disabled={approvePayment.isPending}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-green-600 px-2 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> Approve
                          </button>
                          <button
                            onClick={() => { setRejectId(p.id); setRejectReason('') }}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-red-600 px-2 text-xs font-medium text-white hover:bg-red-700"
                          >
                            <X className="h-3 w-3" /> Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
    </div>
  )
}
