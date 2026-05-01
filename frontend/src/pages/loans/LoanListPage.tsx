import { useCallback, useEffect, useMemo, useState, useDeferredValue, lazy, Suspense } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { useLoans, useLoanStatusCounts, useDeleteLoan } from '@/hooks/useLoans'
import { useLenders } from '@/hooks/useLenders'
import { useTenantStore } from '@/stores/tenant.store'
import { usePortfolioTimezone } from '@/stores/portfolio.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  Eye, Trash2, Plus, X, Landmark, Search, SlidersHorizontal, RotateCcw, AlertCircle,
} from 'lucide-react'
import type { Loan } from '@/types/loan.types'
import type { LoanListParams } from '@/api/loans.api'

const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))

const STATUS_OPTIONS = [
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Closed', value: 'CLOSED' },
]

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'createdAt,asc', label: 'Oldest' },
  { value: 'principalAmount,desc', label: 'Highest amount' },
  { value: 'maturityDate,asc', label: 'Maturing soon' },
]

const INTEREST_METHODS = [
  { value: '', label: 'Any method' },
  { value: 'SIMPLE', label: 'Simple' },
  { value: 'COMPOUND', label: 'Compound' },
]

const PAYMENT_FREQUENCIES = [
  { value: '', label: 'Any frequency' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BI_WEEKLY', label: 'Bi-weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'SEMI_ANNUALLY', label: 'Semi-annually' },
  { value: 'ANNUALLY', label: 'Annually' },
  { value: 'BULLET', label: 'Bullet' },
]

const MATURITY_WINDOWS = [
  { value: '', label: 'Any maturity' },
  { value: '7', label: 'Next 7 days' },
  { value: '30', label: 'Next 30 days' },
  { value: '90', label: 'Next 90 days' },
]

/**
 * Compute "days until maturity" anchored to the portfolio's timezone, not the browser's.
 * Without this, users near midnight in non-server TZs could see off-by-one "days left" pills.
 */
function daysUntilInTz(dateStr: string | undefined, timezone: string): number {
  if (!dateStr) return NaN
  // Both the maturity date (stored as a calendar date) and "today" (resolved to the portfolio's
  // local calendar day) are compared as YYYY-MM-DD strings to dodge UTC/local conversion.
  const todayParts = new Date().toLocaleDateString('en-CA', { timeZone: timezone }) // en-CA → YYYY-MM-DD
  const today = new Date(`${todayParts}T00:00:00Z`).getTime()
  const target = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`).getTime()
  if (isNaN(today) || isNaN(target)) return NaN
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

function daysLabel(days: number, status: string): { text: string; color: string } | null {
  if (status !== 'ACTIVE' || isNaN(days)) return null
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, color: 'text-red-600 dark:text-red-400' }
  if (days <= 30) return { text: `${days}d left`, color: 'text-amber-600 dark:text-amber-400' }
  return { text: `${days}d left`, color: 'text-muted-foreground' }
}

// ── Filter state lives in URL params so refresh / share-link / back-button preserve filters.
// Each helper reads/writes a single param; the page binds local form state to whatever the URL
// currently says, which is the single source of truth.

interface Filters {
  search: string
  status: string
  sort: string
  interestMethod: string
  paymentFrequency: string
  lenderId: string
  currency: string
  minPrincipal: string
  maxPrincipal: string
  maturingWithinDays: string
  page: number
}

function readFilters(sp: URLSearchParams): Filters {
  return {
    search: sp.get('q') ?? '',
    status: sp.get('status') ?? '',
    sort: sp.get('sort') ?? 'createdAt,desc',
    interestMethod: sp.get('interestMethod') ?? '',
    paymentFrequency: sp.get('paymentFrequency') ?? '',
    lenderId: sp.get('lenderId') ?? '',
    currency: sp.get('currency') ?? '',
    minPrincipal: sp.get('minPrincipal') ?? '',
    maxPrincipal: sp.get('maxPrincipal') ?? '',
    maturingWithinDays: sp.get('maturingWithinDays') ?? '',
    page: parseInt(sp.get('page') ?? '0', 10) || 0,
  }
}

function filtersToParams(f: Filters): LoanListParams {
  return {
    page: f.page,
    size: 20,
    search: f.search || undefined,
    status: f.status || undefined,
    sort: f.sort,
    interestMethod: (f.interestMethod || undefined) as 'SIMPLE' | 'COMPOUND' | undefined,
    paymentFrequency: f.paymentFrequency || undefined,
    lenderId: f.lenderId || undefined,
    currency: f.currency || undefined,
    minPrincipal: f.minPrincipal ? parseFloat(f.minPrincipal) : undefined,
    maxPrincipal: f.maxPrincipal ? parseFloat(f.maxPrincipal) : undefined,
    maturingWithinDays: f.maturingWithinDays ? parseInt(f.maturingWithinDays, 10) : undefined,
  }
}

/** Count active facet filters (excluding search/status which are surfaced in their own controls). */
function activeFilterCount(f: Filters): number {
  let n = 0
  if (f.interestMethod) n++
  if (f.paymentFrequency) n++
  if (f.lenderId) n++
  if (f.currency) n++
  if (f.minPrincipal) n++
  if (f.maxPrincipal) n++
  if (f.maturingWithinDays) n++
  return n
}

export default function LoanListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => readFilters(searchParams), [searchParams])
  const [showFilters, setShowFilters] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteModalLoan, setDeleteModalLoan] = useState<Loan | null>(null)

  // Local search input is debounced via useDeferredValue so we don't hit the server on every
  // keystroke — but we still write to URL params on commit so the URL reflects what the user
  // sees. The deferred value drives the actual query.
  const [searchInput, setSearchInput] = useState(filters.search)
  const deferredSearch = useDeferredValue(searchInput)

  const portfolioTimezone = usePortfolioTimezone()
  const { can } = usePermissions()
  const canCreateLoan = useTenantStore((s) => s.canCreateLoan)
  const usage = useTenantStore((s) => s.usage)
  const canDeleteLoans = can('loans', 'Delete')
  const canViewLenders = can('lenders', 'View Profile') || can('lenders', 'View List')

  // Sync URL when the deferred search changes — but only when it actually differs from the URL,
  // to avoid an infinite loop when reading the URL on mount.
  useEffect(() => {
    if (deferredSearch === filters.search) return
    const next = new URLSearchParams(searchParams)
    if (deferredSearch) next.set('q', deferredSearch)
    else next.delete('q')
    next.delete('page') // any filter change resets to page 0
    setSearchParams(next, { replace: true })
  }, [deferredSearch, filters.search, searchParams, setSearchParams])

  const queryParams = useMemo(() => ({ ...filtersToParams(filters), search: deferredSearch || undefined }), [filters, deferredSearch])
  const { data, isLoading, isError, refetch } = useLoans(queryParams)
  const { data: statusCountsData } = useLoanStatusCounts()
  const { data: lendersData } = useLenders({ size: 200 })
  const deleteLoan = useDeleteLoan()

  const loans = data?.data ?? []
  const pagination = data?.pagination
  const statusCounts = (statusCountsData?.data ?? {}) as Record<string, number>
  const lenders = lendersData?.data ?? []
  const totalLoans = Object.values(statusCounts).reduce((a, b) => a + b, 0)

  const updateFilter = useCallback((patch: Partial<Filters>) => {
    const next = new URLSearchParams(searchParams)
    // Each filter has its own URL-key mapping so deep-links read naturally.
    const map: Record<keyof Filters, string> = {
      search: 'q', status: 'status', sort: 'sort', interestMethod: 'interestMethod',
      paymentFrequency: 'paymentFrequency', lenderId: 'lenderId', currency: 'currency',
      minPrincipal: 'minPrincipal', maxPrincipal: 'maxPrincipal',
      maturingWithinDays: 'maturingWithinDays', page: 'page',
    }
    for (const [k, v] of Object.entries(patch)) {
      const key = map[k as keyof Filters]
      if (v == null || v === '' || v === 0) next.delete(key)
      else next.set(key, String(v))
    }
    // Any non-page change resets to page 0 — otherwise filtering down can leave you on a
    // page that no longer exists.
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const clearAllFilters = useCallback(() => {
    setSearchInput('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }, [setSearchParams])

  const handleConfirmDelete = useCallback(() => {
    if (!deleteModalLoan) return
    deleteLoan.mutate(deleteModalLoan.id, { onSuccess: () => setDeleteModalLoan(null) })
  }, [deleteModalLoan, deleteLoan])

  const facetCount = activeFilterCount(filters)
  const hasAnyFilter = !!filters.search || !!filters.status || facetCount > 0

  return (
    <div className="space-y-6">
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

      {/* Status pills — counts now portfolio-scoped (matches the list rows below). */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => updateFilter({ status: '' })}
          className={cn(
            'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            !filters.status ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
          aria-pressed={!filters.status}
        >
          All ({totalLoans})
        </button>
        {STATUS_OPTIONS.map((opt) => {
          const count = statusCounts[opt.value] ?? 0
          if (count === 0 && opt.value !== filters.status) return null
          const active = filters.status === opt.value
          return (
            <button
              key={opt.value}
              onClick={() => updateFilter({ status: opt.value })}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
              aria-pressed={active}
            >
              {opt.label} ({count})
            </button>
          )
        })}
      </div>

      {/* Search + Sort + Filter toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by loan code or lender..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-9 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Search loans"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <select
          value={filters.sort}
          onChange={(e) => updateFilter({ sort: e.target.value })}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          aria-label="Sort loans"
        >
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors',
            facetCount > 0 || showFilters ? 'border-primary text-primary' : 'border-input text-muted-foreground hover:bg-muted'
          )}
          aria-expanded={showFilters}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Filters
          {facetCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {facetCount}
            </span>
          )}
        </button>
      </div>

      {/* Filter panel — collapsible, deep-linkable via URL params */}
      {showFilters && (
        <div className="rounded-lg border bg-card p-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FilterField label="Interest method">
              <select
                value={filters.interestMethod}
                onChange={(e) => updateFilter({ interestMethod: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {INTEREST_METHODS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </FilterField>
            <FilterField label="Payment frequency">
              <select
                value={filters.paymentFrequency}
                onChange={(e) => updateFilter({ paymentFrequency: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {PAYMENT_FREQUENCIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </FilterField>
            <FilterField label="Lender">
              <select
                value={filters.lenderId}
                onChange={(e) => updateFilter({ lenderId: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Any lender</option>
                {lenders.map((l) => (
                  <option key={l.id} value={l.id}>{`${l.firstName ?? ''} ${l.surname ?? ''}`.trim() || l.id.slice(0, 8)}</option>
                ))}
              </select>
            </FilterField>
            <FilterField label="Maturing within">
              <select
                value={filters.maturingWithinDays}
                onChange={(e) => updateFilter({ maturingWithinDays: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {MATURITY_WINDOWS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </FilterField>
            <FilterField label="Min principal">
              <input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={filters.minPrincipal}
                onChange={(e) => updateFilter({ minPrincipal: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </FilterField>
            <FilterField label="Max principal">
              <input
                type="number"
                inputMode="decimal"
                placeholder="No limit"
                value={filters.maxPrincipal}
                onChange={(e) => updateFilter({ maxPrincipal: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </FilterField>
          </div>
          {hasAnyFilter && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" /> Clear all filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Loan list — error / loading / empty / data, distinguished states */}
      {isError ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 py-12 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
          <p className="mt-2 font-medium">Couldn't load loans</p>
          <button onClick={() => refetch()} className="mt-3 inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900">
            Try again
          </button>
        </div>
      ) : isLoading && loans.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : loans.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            {hasAnyFilter ? <Search className="h-6 w-6 text-muted-foreground/60" /> : <Landmark className="h-6 w-6 text-muted-foreground/60" />}
          </div>
          <p className="mt-4 text-base font-medium">{hasAnyFilter ? 'No loans match your filters' : 'No loans yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{hasAnyFilter ? 'Try adjusting your search or filters' : 'Create your first loan to get started'}</p>
          {!hasAnyFilter && (
            <Can entity="loans" action="Create">
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" /> New Loan
              </button>
            </Can>
          )}
          {hasAnyFilter && (
            <button
              onClick={clearAllFilters}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md border px-4 text-sm font-medium hover:bg-muted"
            >
              <RotateCcw className="h-3 w-3" /> Clear filters
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {loans.map((loan) => {
            const days = daysUntilInTz(loan.maturityDate, portfolioTimezone)
            const maturity = daysLabel(days, loan.status)
            // Delete eligibility: status-driven AND permission-gated. Backend enforces both;
            // hiding the button is purely a UI nicety so users don't see a 403-on-click.
            const statusAllowsDelete = loan.status === 'DRAFT' || (loan.status === 'CLOSED' && loan.closureReason === 'CANCELLED')
            const canDeleteThis = statusAllowsDelete && canDeleteLoans

            return (
              <li key={loan.id}>
                <div className="group relative flex items-center gap-4 rounded-lg border bg-card transition-colors focus-within:border-primary hover:bg-muted/30">
                  {/* Primary action — entire row navigates to detail. Real <button> for keyboard
                      reachability; positioned absolutely so the row content can include nested
                      links/buttons that won't trigger the parent (no event-bubble fights). */}
                  <button
                    type="button"
                    onClick={() => navigate(`/loans/${loan.id}`)}
                    className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`View loan ${loan.loanCode}`}
                  />

                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary ml-4 my-3">
                    {loan.lenderCode?.slice(0, 2)?.toUpperCase() ?? loan.lenderInitials ?? '??'}
                  </div>

                  <div className="relative z-10 min-w-0 flex-1 py-3">
                    <div className="flex items-center gap-2">
                      {canViewLenders ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); navigate(`/lenders/${loan.lenderId}`) }}
                          className="text-sm font-medium truncate text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                        >
                          {loan.lenderCode || loan.lenderId.slice(0, 8)}
                        </button>
                      ) : (
                        <span className="text-sm font-medium truncate">{loan.lenderCode || loan.lenderId.slice(0, 8)}</span>
                      )}
                      <StatusBadge status={loan.status} variant="loan" />
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono">{loan.loanCode}</span>
                      <span>{parseFloat(loan.interestRate) || 0}% · {loan.repaymentPeriods || 0}mo</span>
                      {maturity && <span className={maturity.color}>{maturity.text}</span>}
                    </div>
                  </div>

                  <div className="relative z-10 hidden shrink-0 text-right sm:block">
                    <p className="text-sm font-semibold tabular-nums">{formatCurrency(parseFloat(loan.principalAmount) || 0, loan.currency, 0)}</p>
                    {loan.maturityAmount && (
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        At maturity: {formatCurrency(parseFloat(loan.maturityAmount) || 0, loan.currency, 0)}
                      </p>
                    )}
                  </div>

                  {/* Action buttons — focus-within reveals them too, so keyboard users can reach
                      Delete without a mouse hover. */}
                  <div className="relative z-10 flex shrink-0 items-center gap-1 mr-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    {canDeleteThis && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDeleteModalLoan(loan) }}
                        className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:opacity-100"
                        aria-label={`Delete loan ${loan.loanCode}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); navigate(`/loans/${loan.id}`) }}
                      className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:opacity-100"
                      aria-label={`Open loan ${loan.loanCode}`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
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
              onClick={() => updateFilter({ page: filters.page - 1 })}
              className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={pagination.isLast}
              onClick={() => updateFilter({ page: filters.page + 1 })}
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

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted-foreground mb-1">{label}</span>
      {children}
    </label>
  )
}
