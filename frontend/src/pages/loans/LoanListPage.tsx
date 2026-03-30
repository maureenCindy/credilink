import { useState, useDeferredValue, useCallback, useMemo, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { Can } from '@/providers/PermissionProvider'
import { useLoans, useLoanStatusCounts, useDeleteLoan } from '@/hooks/useLoans'
import { useGenerateReport } from '@/hooks/useReports'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  Eye, Trash2, Download, Plus, X, Landmark, Search, ChevronDown,
} from 'lucide-react'
import type { Loan } from '@/types/loan.types'

const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Defaulted', value: 'DEFAULTED' },
  { label: 'Matured', value: 'MATURED' },
  { label: 'Closed', value: 'CLOSED' },
]

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'createdAt,asc', label: 'Oldest' },
  { value: 'principalAmount,desc', label: 'Highest amount' },
  { value: 'maturityDate,asc', label: 'Maturing soon' },
]

function daysUntil(dateStr: string): number {
  if (!dateStr) return NaN
  const ms = new Date(dateStr).getTime()
  if (isNaN(ms)) return NaN
  return Math.ceil((ms - Date.now()) / (1000 * 60 * 60 * 24))
}

function daysLabel(days: number, status: string): { text: string; color: string } | null {
  if (status !== 'ACTIVE' || isNaN(days)) return null
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, color: 'text-red-600 dark:text-red-400' }
  if (days <= 30) return { text: `${days}d left`, color: 'text-amber-600 dark:text-amber-400' }
  return { text: `${days}d left`, color: 'text-muted-foreground' }
}

export default function LoanListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('createdAt,desc')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteModalLoan, setDeleteModalLoan] = useState<Loan | null>(null)
  const deferredSearch = useDeferredValue(search)

  const { data, isLoading } = useLoans({
    page,
    size: 20,
    search: deferredSearch || undefined,
    status: status || undefined,
    sort,
  })

  const { data: statusCountsData } = useLoanStatusCounts()
  const statusCounts = statusCountsData?.data ?? {}
  const deleteLoan = useDeleteLoan()
  const generateReport = useGenerateReport()
  const canCreateLoan = useTenantStore((s) => s.canCreateLoan)
  const usage = useTenantStore((s) => s.usage)

  const loans = data?.data ?? []
  const pagination = data?.pagination
  const totalLoans = Object.values(statusCounts).reduce((a, b) => a + b, 0)

  // Portfolio health summary from current page
  const summary = useMemo(() => {
    let principal = 0
    let outstanding = 0
    for (const loan of loans) {
      const p = parseFloat(loan.principalAmount) || 0
      principal += p
      if (loan.status === 'ACTIVE') outstanding += parseFloat(loan.maturityAmount ?? '') || p
    }
    return { principal, outstanding }
  }, [loans])

  const handleConfirmDelete = useCallback(() => {
    if (!deleteModalLoan) return
    deleteLoan.mutate(deleteModalLoan.id, { onSuccess: () => setDeleteModalLoan(null) })
  }, [deleteModalLoan, deleteLoan])

  return (
    <div className="space-y-6">
      {/* Delete Modal */}
      {deleteModalLoan && (
        <ConfirmDeleteModal
          title="Delete Loan"
          items={[{ id: deleteModalLoan.id, label: deleteModalLoan.loanCode }]}
          onClose={() => setDeleteModalLoan(null)}
          onConfirm={handleConfirmDelete}
          isPending={deleteLoan.isPending}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Loans</h1>
          <p className="text-sm text-muted-foreground">
            {totalLoans} {totalLoans === 1 ? 'loan' : 'loans'} in this portfolio
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can entity="loans" action="Export">
            <button
              onClick={() => generateReport.mutate({ type: 'LOAN_PORTFOLIO', format: 'CSV' })}
              disabled={generateReport.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </Can>
          <Can entity="loans" action="Create">
            <button
              onClick={() => setShowCreateModal(true)}
              disabled={!canCreateLoan()}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Loan
            </button>
          </Can>
        </div>
      </div>

      {/* Plan limit warning */}
      {usage && !canCreateLoan() && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          Plan limit of {usage.maxLoans} loans reached. Upgrade to create more.
        </div>
      )}

      {/* Status pills — horizontal, compact */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => { setStatus(''); setPage(0) }}
          className={cn(
            'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            !status ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          All ({totalLoans})
        </button>
        {STATUS_OPTIONS.filter((o) => o.value).map((opt) => {
          const count = statusCounts[opt.value] ?? 0
          if (count === 0 && opt.value !== status) return null
          return (
            <button
              key={opt.value}
              onClick={() => { setStatus(opt.value); setPage(0) }}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                status === opt.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label} ({count})
            </button>
          )
        })}
      </div>

      {/* Search + Sort */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            placeholder="Search by loan code or lender..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(0) }}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Loan list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : loans.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            {search || status ? <Search className="h-6 w-6 text-muted-foreground/60" /> : <Landmark className="h-6 w-6 text-muted-foreground/60" />}
          </div>
          <p className="mt-4 text-base font-medium">{search || status ? 'No loans match your filters' : 'No loans yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{search || status ? 'Try adjusting your search or filter' : 'Create your first loan to get started'}</p>
          {!search && !status && (
            <Can entity="loans" action="Create">
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" /> New Loan
              </button>
            </Can>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {loans.map((loan) => {
            const days = daysUntil(loan.maturityDate)
            const maturity = daysLabel(days, loan.status)
            const canDelete = loan.status === 'DRAFT' || loan.status === 'AWAITING_AGREEMENT'

            return (
              <div
                key={loan.id}
                onClick={() => navigate(`/loans/${loan.id}`)}
                className="group flex cursor-pointer items-center gap-4 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30"
              >
                {/* Lender avatar */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {loan.lenderCode?.slice(0, 2)?.toUpperCase() ?? loan.lenderInitials ?? '??'}
                </div>

                {/* Main info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/lenders/${loan.lenderId}`) }}
                      className="text-sm font-medium truncate text-primary hover:underline"
                    >
                      {loan.lenderCode || loan.lenderId.slice(0, 8)}
                    </button>
                    <StatusBadge status={loan.status} variant="loan" />
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="font-mono">{loan.loanCode}</span>
                    <span>{parseFloat(loan.interestRate) || 0}% · {loan.repaymentPeriods || 0}mo</span>
                    {maturity && <span className={maturity.color}>{maturity.text}</span>}
                  </div>
                </div>

                {/* Amount */}
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(parseFloat(loan.principalAmount) || 0, loan.currency, 0)}</p>
                  {loan.maturityAmount && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Maturity: {formatCurrency(parseFloat(loan.maturityAmount) || 0, loan.currency, 0)}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => navigate(`/loans/${loan.id}`)} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View">
                    <Eye className="h-4 w-4" />
                  </button>
                  {canDelete && (
                    <button onClick={() => setDeleteModalLoan(loan)} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-red-600" title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {pagination.page + 1} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              disabled={pagination.isFirst}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={pagination.isLast}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Create Loan Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setShowCreateModal(false) }}
        >
          <div className="relative my-8 w-full max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-200">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <Suspense
              fallback={
                <div className="flex items-center justify-center rounded-2xl border bg-card py-20">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                </div>
              }
            >
              <CreateLoanPage onComplete={() => setShowCreateModal(false)} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  )
}
