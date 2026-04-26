import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePayments, usePaymentSummary } from '@/hooks/usePayments'
import { ChevronLeft, ChevronRight, CreditCard, Eye, Search, Wallet, Calendar, Hash } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { usePortfolioCurrency } from '@/stores/portfolio.store'
import type { Payment } from '@/types/payment.types'
import { PaymentDetailModal } from '@/pages/loans/PaymentDetailModal'

export default function PaymentListPage() {
  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Payment | null>(null)
  const portfolioCurrency = usePortfolioCurrency()

  // Debounce search → server query, reset paging on new query
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const { data, isLoading } = usePayments({ page, size: 20, search: search || undefined })
  const { data: summary, isLoading: summaryLoading } = usePaymentSummary()

  const payments: Payment[] = (data?.data ?? []) as Payment[]
  const pagination = data?.pagination

  const fmt = (val: number | string, currency?: string) =>
    formatCurrency(val, currency || portfolioCurrency)

  const isSearching = search.length > 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="text-sm text-muted-foreground">
          All repayments recorded across your loans.
        </p>
      </div>

      {/* Metrics — server-computed across all payments */}
      {!summaryLoading && summary && summary.count > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <MetricCard
            icon={<Wallet className="h-4 w-4" />}
            label="Total paid"
            value={fmt(summary.totalPaid)}
          />
          <MetricCard
            icon={<Calendar className="h-4 w-4" />}
            label="Paid this month"
            value={fmt(summary.paidThisMonth)}
          />
          <MetricCard
            icon={<Hash className="h-4 w-4" />}
            label="Total payments"
            value={summary.count.toString()}
          />
        </div>
      )}

      {/* Search */}
      {(summary?.count ?? 0) > 0 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by loan code or reference…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <CreditCard className="h-8 w-8 text-muted-foreground/40" />
          <p className="mt-3 text-sm font-medium">
            {isSearching ? `No payments match "${search}"` : 'No payments yet'}
          </p>
          {!isSearching && (
            <p className="mt-1 text-xs text-muted-foreground">
              Repayments you record on a loan will appear here.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {payments.map((payment: Payment) => {
            const periods = payment.allocations && payment.allocations.length > 0
              ? payment.allocations.map((a) => a.periodNumber ?? '?').join(', ')
              : payment.periodNumber?.toString() ?? '—'
            return (
              <div key={payment.id} className="rounded-lg border bg-card">
                <div className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {payment.loanCode ? (
                        <Link
                          to={`/loans/${payment.loanId}`}
                          className="font-mono text-sm font-medium text-primary hover:underline"
                        >
                          {payment.loanCode}
                        </Link>
                      ) : (
                        <span className="font-mono text-sm font-medium">—</span>
                      )}
                      <span className="rounded-full bg-emerald-100 px-2 py-px text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        Paid
                      </span>
                      <span className="text-[10px] text-muted-foreground">Period {periods}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{formatDate(payment.paymentDate)}</span>
                      {payment.paymentMethod && <span>{payment.paymentMethod.replace('_', ' ')}</span>}
                      {payment.recordedByName && <span>by {payment.recordedByName}</span>}
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{fmt(payment.amount, payment.currency)}</p>
                  </div>

                  <button
                    onClick={() => setViewing(payment)}
                    title="View details"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border hover:bg-muted"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {pagination.page + 1} of {pagination.totalPages} · {pagination.totalElements} total
          </p>
          <div className="flex gap-1">
            <button
              disabled={pagination.isFirst}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              disabled={pagination.isLast}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {viewing && (
        <PaymentDetailModal
          payment={viewing}
          currency={viewing.currency || portfolioCurrency}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  )
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      <p className="mt-1.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  )
}
