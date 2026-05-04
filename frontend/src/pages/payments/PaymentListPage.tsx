import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePayments } from '@/hooks/usePayments'
import { useLoans } from '@/hooks/useLoans'
import type { PaymentListParams } from '@/api/payments.api'
import { usePermissions } from '@/providers/PermissionProvider'
import {
  AlertCircle, AlertTriangle, ChevronLeft, ChevronRight, CreditCard, Eye, Paperclip, Search,
} from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { usePortfolioCurrency } from '@/stores/portfolio.store'
import type { Payment, PaymentMethod } from '@/types/payment.types'
import { PaymentDetailModal } from '@/components/payments/PaymentDetailModal'

const METHOD_OPTIONS: Array<{ value: PaymentMethod | ''; label: string }> = [
  { value: '', label: 'Any method' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OTHER', label: 'Other' },
]

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank transfer',
  MOBILE_MONEY: 'Mobile money',
  CASH: 'Cash',
  OTHER: 'Other',
}

export default function PaymentListPage() {
  const { canAccess, can, canSeeField, isLoaded: permsLoaded } = usePermissions()
  // Page-level gate. Backend enforces with @RequiresPermission(payments, read), but without
  // this the page renders for any authenticated user and the empty state masquerades as "no
  // payments yet" instead of "you don't have access".
  const isAllowed = !permsLoaded ? null : (canAccess('payments') && can('payments', 'View'))
  // Field tiers: paymentMethod is `standard`, currency is `full`. Below those tiers we hide the
  // column / fall back to portfolio currency. `paymentReference` is `reference` (always shown
  // when access is granted), so the search field stays available.
  const showMethodColumn = canSeeField('payments', 'standard')
  const showCurrency = canSeeField('payments', 'full')

  const portfolioCurrency = usePortfolioCurrency()

  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [loanId, setLoanId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [viewing, setViewing] = useState<Payment | null>(null)

  // Debounce search → server query, reset paging on new query.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  // Reset page when any non-search filter changes — server treats them as a different query.
  useEffect(() => { setPage(0) }, [status, method, loanId, dateFrom, dateTo])

  const dateRangeValid = !dateFrom || !dateTo || dateFrom <= dateTo

  const queryParams: PaymentListParams = {
    page,
    size: 20,
    search: search || undefined,
    status: status || undefined,
    method: method || undefined,
    loanId: loanId || undefined,
    dateFrom: dateRangeValid ? (dateFrom || undefined) : undefined,
    dateTo: dateRangeValid ? (dateTo || undefined) : undefined,
  }

  const { data, isLoading, isError, refetch } = usePayments(queryParams)

  // Loan dropdown for the loan filter — small page is fine since this is a single-portfolio
  // typeahead; the backend already orders by createdAt desc which surfaces recent loans first.
  const { data: loansData } = useLoans({ page: 0, size: 100, sort: 'createdAt,desc' })
  const loans = loansData?.data ?? []

  const payments: Payment[] = data?.data ?? []
  const pagination = data?.pagination

  const fmt = (val: number | string, currency?: string) =>
    formatCurrency(val, (showCurrency && currency) ? currency : portfolioCurrency)

  const isFiltering = !!(search || status || method || loanId || dateFrom || dateTo)
  const disputedCount = useMemo(
    () => payments.filter((p) => p.status === 'DISPUTED').length,
    [payments],
  )

  if (isAllowed === null) {
    return <div className="space-y-6"><div className="h-9 w-64 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <CreditCard className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
        <p className="mt-3 text-base font-medium">You don't have access to payments</p>
        <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Payments permission on your role.</p>
      </div>
    )
  }

  // Filter UI shows when there are payments to filter OR when the user has an active filter
  // (so they can adjust/clear after a no-match result). Hidden on the very first empty state.
  const showFilters = payments.length > 0 || isFiltering

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="text-sm text-muted-foreground">
          All repayments recorded across your loans. For totals and date-range exports, see{' '}
          <Link to="/reports" className="font-medium text-primary hover:underline">Reports</Link>.
        </p>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="space-y-3">
          {/* Top row: search + disputed quick-filter */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-md flex-1">
              <label htmlFor="payments-search" className="sr-only">Search payments</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="payments-search"
                type="search"
                placeholder="Search by loan code or reference…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <button
              onClick={() => setStatus(status === 'DISPUTED' ? '' : 'DISPUTED')}
              aria-pressed={status === 'DISPUTED'}
              className={
                'inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ' +
                (status === 'DISPUTED'
                  ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300'
                  : 'bg-background text-muted-foreground hover:bg-muted')
              }
            >
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Disputed only
            </button>
          </div>

          {/* Filter row */}
          <div className="flex flex-wrap items-end gap-3">
            {showMethodColumn && (
              <div className="space-y-1">
                <label htmlFor="payments-method" className="text-[11px] font-medium text-muted-foreground">Method</label>
                <select
                  id="payments-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="payments-loan" className="text-[11px] font-medium text-muted-foreground">Loan</label>
              <select
                id="payments-loan"
                value={loanId}
                onChange={(e) => setLoanId(e.target.value)}
                className="h-9 max-w-[12rem] rounded-md border border-input bg-background px-2.5 text-sm"
              >
                <option value="">Any loan</option>
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>{l.loanCode}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="payments-from" className="text-[11px] font-medium text-muted-foreground">From</label>
              <input
                id="payments-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="payments-to" className="text-[11px] font-medium text-muted-foreground">To</label>
              <input
                id="payments-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
              />
            </div>

            {isFiltering && (
              <button
                onClick={() => {
                  setSearchInput(''); setSearch('')
                  setStatus(''); setMethod(''); setLoanId('')
                  setDateFrom(''); setDateTo('')
                }}
                className="h-9 rounded-md border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                Clear filters
              </button>
            )}
          </div>

          {!dateRangeValid && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              "From" must be on or before "To". Filter ignored.
            </p>
          )}

          {disputedCount > 0 && status !== 'DISPUTED' && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {disputedCount} disputed {disputedCount === 1 ? 'payment' : 'payments'} on this page —{' '}
              <button onClick={() => setStatus('DISPUTED')} className="font-medium underline-offset-2 hover:underline">
                show only disputed
              </button>
            </p>
          )}
        </div>
      )}

      {/* List */}
      {isError ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <AlertCircle className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Couldn't load payments</p>
          <button
            onClick={() => refetch()}
            className="mt-2 text-xs font-medium text-primary hover:underline"
          >
            Try again
          </button>
        </div>
      ) : isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <CreditCard className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">
            {isFiltering ? 'No payments match these filters' : 'No payments yet'}
          </p>
          {!isFiltering && (
            <p className="mt-1 text-xs text-muted-foreground">
              Repayments you record on a loan will appear here.
            </p>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {payments.map((payment) => {
            const periods = payment.allocations && payment.allocations.length > 0
              ? payment.allocations.map((a) => a.periodNumber ?? '?').join(', ')
              : payment.periodNumber?.toString() ?? '—'
            const hasProof = !!payment.proofOfPaymentPath
            const isDisputed = payment.status === 'DISPUTED'
            return (
              <li key={payment.id} className="rounded-lg border bg-card">
                <div className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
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
                      {payment.lenderName && (
                        <span className="text-xs text-muted-foreground">· {payment.lenderName}</span>
                      )}
                      {/* DISPUTED is the one non-default status that matters in v1 — surface
                          it distinctly. Other statuses (RECORDED/VERIFIED/PENDING) are noise
                          per the v1 payment model: proof presence is the audit-risk signal. */}
                      {isDisputed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-px text-[10px] font-semibold uppercase tracking-wider text-red-700 dark:bg-red-950/40 dark:text-red-300">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Disputed
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground">Period {periods}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{formatDate(payment.paymentDate)}</span>
                      {showMethodColumn && payment.paymentMethod && (
                        <span>{METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod}</span>
                      )}
                      {payment.recordedByName && <span>by {payment.recordedByName}</span>}
                      <span
                        className={
                          'inline-flex items-center gap-1 ' +
                          (hasProof ? 'text-foreground' : 'text-amber-600 dark:text-amber-400')
                        }
                        title={hasProof ? 'Proof of payment attached' : 'No proof attached'}
                      >
                        <Paperclip className={'h-3 w-3 ' + (hasProof ? '' : 'opacity-50')} aria-hidden="true" />
                        {hasProof ? 'Receipt' : 'No receipt'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">
                      {fmt(payment.amount, payment.currency)}
                    </p>
                  </div>

                  <button
                    onClick={() => setViewing(payment)}
                    aria-label={`View payment details for ${payment.loanCode ?? 'payment'}`}
                    title="View details"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border hover:bg-muted"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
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
              aria-label="Previous page"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              disabled={pagination.isLast}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
