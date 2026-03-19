import { useState, useDeferredValue, useCallback, useMemo, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { useLoans, useLoanStatusCounts, useDeleteLoan } from '@/hooks/useLoans'
import { useGenerateReport } from '@/hooks/useReports'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SearchInput } from '@/components/common/SearchInput'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import { IconButton } from '@/components/common/IconButton'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { formatCurrency } from '@/lib/format'
import {
  Eye,
  Pencil,
  Trash2,
  Printer,
  Download,
  Filter,
  ArrowUpDown,
  Plus,
  X,
  Landmark,
  Search,
  Banknote,
} from 'lucide-react'
import type { Loan } from '@/types/loan.types'

const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Awaiting Agreement', value: 'AWAITING_AGREEMENT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Matured', value: 'MATURED' },
  { label: 'Closed', value: 'CLOSED' }
] as const

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest First' },
  { value: 'createdAt,asc', label: 'Oldest First' },
  { value: 'principalAmount,desc', label: 'Highest Principal' },
  { value: 'principalAmount,asc', label: 'Lowest Principal' },
  { value: 'maturityDate,asc', label: 'Maturity (Soonest)' },
  { value: 'maturityDate,desc', label: 'Maturity (Latest)' },
  { value: 'interestRate,desc', label: 'Highest Rate' },
  { value: 'interestRate,asc', label: 'Lowest Rate' },
]

const INTEREST_MODEL_OPTIONS = [
  { value: 'COMPOUNDED_BULLET', label: 'Compounded Bullet' },
  { value: 'NON_COMPOUND_MONTHLY', label: 'Non-Compound Monthly' },
  { value: 'NON_COMPOUND_BULLET', label: 'Non-Compound Bullet' },
]

const FILTER_SECTIONS = [
  {
    key: 'sort',
    label: 'Sort',
    icon: <ArrowUpDown className="h-4 w-4" />,
    type: 'single-select' as const,
    options: SORT_OPTIONS,
  },
  {
    key: 'interestModel',
    label: 'Interest Model',
    type: 'multi-select' as const,
    options: INTEREST_MODEL_OPTIONS,
  },
]

const DEFAULT_FILTERS: FilterValues = {
  sort: '',
  interestModel: [],
}

function computeDaysToMaturity(maturityDate: string): number {
  const maturity = new Date(maturityDate)
  const now = new Date()
  return Math.ceil((maturity.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

const STATUS_CARD_CONFIG: { key: string; label: string; color: string; bg: string }[] = [
  { key: 'ACTIVE', label: 'Active', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
  { key: 'AWAITING_AGREEMENT', label: 'Awaiting', color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-500/10' },
  { key: 'DRAFT', label: 'Draft', color: 'text-slate-500 dark:text-slate-400', bg: 'bg-slate-500/10' },
  { key: 'MATURED', label: 'Matured', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-500/10' },
  { key: 'CLOSED', label: 'Closed', color: 'text-gray-500 dark:text-gray-400', bg: 'bg-gray-500/10' },
]

function formatInterestModelShort(model: string) {
  const labels: Record<string, string> = {
    COMPOUNDED_BULLET: 'Comp. Bullet',
    NON_COMPOUND_MONTHLY: 'NC Monthly',
    NON_COMPOUND_BULLET: 'NC Bullet',
  }
  return labels[model] ?? model
}

export default function LoanListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteModalLoan, setDeleteModalLoan] = useState<Loan | null>(null)
  const [advancedFilters, setAdvancedFilters] = useState<FilterValues>(DEFAULT_FILTERS)
  const deferredSearch = useDeferredValue(search)

  const advancedFilterCount =
    (advancedFilters.sort ? 1 : 0) +
    ((advancedFilters.interestModel as string[])?.length || 0)

  const { data, isLoading } = useLoans({
    page,
    size: 20,
    search: deferredSearch || undefined,
    status: status || undefined,
    sort: (advancedFilters.sort as string) || undefined,
  })

  const { data: statusCountsData } = useLoanStatusCounts()
  const statusCounts = statusCountsData?.data ?? {}

  const deleteLoan = useDeleteLoan()
  const generateReport = useGenerateReport()
  const usage = useTenantStore((s) => s.usage)
  const canCreateLoan = useTenantStore((s) => s.canCreateLoan)
  const { can, isFieldVisible } = usePermissions()

  const loans = data?.data ?? []
  const pagination = data?.pagination

  // Compute total principal from status counts is not available, so we sum from current page
  // For a proper total we'd need a backend endpoint, but we can show total count
  const totalLoans = Object.values(statusCounts).reduce((a, b) => a + b, 0)

  const maturityMap = useMemo(() => {
    const map = new Map<string, { daysToMaturity: number; isOverdue: boolean; isUrgent: boolean }>()
    for (const loan of loans) {
      const daysToMaturity = computeDaysToMaturity(loan.maturityDate)
      map.set(loan.id, {
        daysToMaturity,
        isOverdue: daysToMaturity < 0 && loan.status === 'ACTIVE',
        isUrgent: daysToMaturity >= 0 && daysToMaturity <= 30 && loan.status === 'ACTIVE',
      })
    }
    return map
  }, [loans])

  const allSelected = loans.length > 0 && loans.every((l) => selectedIds.has(l.id))

  const toggleAll = useCallback(() => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(loans.map((l) => l.id)))
    }
  }, [allSelected, loans])

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const getRowActions = useCallback((loan: Loan) => {
    const actions = [
      { label: 'View', icon: Eye, onClick: () => navigate(`/loans/${loan.id}`) },
    ]
    if ((loan.status === 'DRAFT' || loan.status === 'AWAITING_AGREEMENT') && can('loans', 'Edit')) {
      actions.push({
        label: 'Edit',
        icon: Pencil,
        onClick: () => navigate(`/loans/${loan.id}`),
      })
      actions.push({
        label: 'Delete',
        icon: Trash2,
        onClick: () => setDeleteModalLoan(loan),
      })
    }
    return actions
  }, [navigate, can])

  const handleConfirmDelete = useCallback(() => {
    if (!deleteModalLoan) return
    deleteLoan.mutate(deleteModalLoan.id, {
      onSuccess: () => setDeleteModalLoan(null),
    })
  }, [deleteModalLoan, deleteLoan])

  const handleStatusCardClick = useCallback((key: string) => {
    setStatus(key)
    setPage(0)
  }, [])

  const handleRowNavigate = useCallback((loanId: string) => {
    navigate(`/loans/${loanId}`)
  }, [navigate])

  const handleStopPropagation = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
  }, [])

  const handleApplyAdvancedFilters = useCallback((f: FilterValues) => {
    setAdvancedFilters(f)
    setPage(0)
  }, [])

  const handleStatusChange = useCallback((v: string) => {
    setStatus(v)
    setPage(0)
  }, [])

  const handleSearchChange = useCallback((v: string) => {
    setSearch(v)
    setPage(0)
  }, [])

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set())
  }, [])

  const handlePrevPage = useCallback(() => {
    setPage((p) => Math.max(0, p - 1))
  }, [])

  const handleNextPage = useCallback(() => {
    setPage((p) => p + 1)
  }, [])

  const bulkActions = useMemo(() => [
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    ...(can('loans', 'Export')
      ? [{ icon: Download, label: 'Export CSV', onClick: () => generateReport.mutate({ type: 'LOAN_PORTFOLIO', format: 'CSV' }) }]
      : []),
  ], [can, generateReport])

  return (
    <div className="space-y-6">
      {/* Advanced Filter Panel */}
      {showAdvancedFilter && (
        <AdvancedFilterPanel
          sections={FILTER_SECTIONS}
          values={advancedFilters}
          onApply={handleApplyAdvancedFilters}
          onClose={() => setShowAdvancedFilter(false)}
        />
      )}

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

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Loans</h1>
          <p className="text-muted-foreground">Manage and track all loan records</p>
        </div>
        <div className="flex items-center gap-2">
          <Can entity="loans" action="Export">
            <IconButton
              icon={Download}
              tooltip="Export CSV"
              onClick={() => generateReport.mutate({ type: 'LOAN_PORTFOLIO', format: 'CSV' })}
              disabled={generateReport.isPending}
            />
          </Can>
          <Can entity="loans" action="Create">
            <button
              onClick={() => setShowCreateModal(true)}
              disabled={!canCreateLoan()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Create Loan
            </button>
          </Can>
        </div>
      </div>

      {/* Plan Limit Banner */}
      {usage && !canCreateLoan() && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          You have reached your plan limit of {usage.maxLoans} loans. Upgrade your
          plan to create more.
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {/* Total card */}
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Landmark className="h-4 w-4 text-primary" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{totalLoans}</p>
        </div>
        {STATUS_CARD_CONFIG.map(({ key, label, color, bg }) => (
          <div
            key={key}
            onClick={() => handleStatusCardClick(key)}
            className="cursor-pointer rounded-lg border bg-card p-4 shadow-sm transition-colors hover:bg-muted/30"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{label}</p>
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${bg}`}>
                <Banknote className={`h-4 w-4 ${color}`} />
              </div>
            </div>
            <p className={`mt-2 text-2xl font-bold tabular-nums ${color}`}>
              {statusCounts[key] ?? 0}
            </p>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className="rounded-lg border bg-card shadow-sm">
        <div className="space-y-4 p-6">
          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <StatusFilter
              value={status}
              onChange={handleStatusChange}
              options={STATUS_OPTIONS}
              className="sm:w-44"
            />
            <SearchInput
              value={search}
              onChange={handleSearchChange}
              placeholder="Search by loan code or investor..."
              className="sm:max-w-sm"
            />
            <button
              onClick={() => setShowAdvancedFilter(true)}
              aria-label="Open advanced filters"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted"
            >
              <Filter className="h-4 w-4" />
              {advancedFilterCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-white">
                  {advancedFilterCount}
                </span>
              )}
            </button>
          </div>

          <BulkActionsBar
            selectedCount={selectedIds.size}
            onClearSelection={handleClearSelection}
            actions={bulkActions}
          />

          {/* Table */}
          {isLoading ? (
            <TableSkeleton columns={11} rows={8} standalone />
          ) : loans.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                {search || status ? (
                  <Search className="h-7 w-7 text-muted-foreground/60" />
                ) : (
                  <Landmark className="h-7 w-7 text-muted-foreground/60" />
                )}
              </div>
              <p className="mt-4 text-lg font-medium">
                {search || status ? 'No loans match your filters' : 'No loans yet'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {search || status
                  ? 'Try adjusting your search or filter criteria'
                  : 'Create your first loan to get started'}
              </p>
              {!search && !status && (
                <Can entity="loans" action="Create">
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus className="h-4 w-4" />
                    Create Loan
                  </button>
                </Can>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleAll}
                          className="h-4 w-4 rounded border-input"
                        />
                      </th>
                      <th className="px-4 py-3 text-left font-medium">Loan</th>
                      {(isFieldVisible('loans', 'investorName') || isFieldVisible('loans', 'investorInitials')) && <th className="px-4 py-3 text-left font-medium">Investor</th>}
                      {isFieldVisible('loans', 'principalAmount') && <th className="px-4 py-3 text-right font-medium">Principal</th>}
                      {isFieldVisible('loans', 'interestRate') && <th className="px-4 py-3 text-right font-medium">Rate</th>}
                      {isFieldVisible('loans', 'interestRate') && <th className="px-4 py-3 text-left font-medium">Model</th>}
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      {isFieldVisible('loans', 'maturityDate') && <th className="px-4 py-3 text-left font-medium">Maturity</th>}
                      {isFieldVisible('loans', 'maturityDate') && <th className="px-4 py-3 text-right font-medium">Days Left</th>}
                      <th className="px-4 py-3 text-left font-medium">Officer</th>
                      <th className="w-12 px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan: Loan) => {
                      const { daysToMaturity, isOverdue, isUrgent } = maturityMap.get(loan.id) ?? {
                        daysToMaturity: computeDaysToMaturity(loan.maturityDate),
                        isOverdue: false,
                        isUrgent: false,
                      }

                      return (
                        <tr
                          key={loan.id}
                          onClick={() => handleRowNavigate(loan.id)}
                          className={`cursor-pointer border-b last:border-0 transition-colors hover:bg-muted/30 ${
                            selectedIds.has(loan.id) ? 'bg-muted/20' : ''
                          }`}
                        >
                          <td className="px-4 py-3" onClick={handleStopPropagation}>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(loan.id)}
                              onChange={() => toggleOne(loan.id)}
                              className="h-4 w-4 rounded border-input"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              <p className="font-mono text-xs font-medium">{loan.loanCode}</p>
                              {loan.maturityAmount != null && isFieldVisible('loans', 'maturityAmount') && (
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                  Mat: {formatCurrency(loan.maturityAmount, loan.currency, 0)}
                                </p>
                              )}
                            </div>
                          </td>
                          {(isFieldVisible('loans', 'investorName') || isFieldVisible('loans', 'investorInitials')) && (
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                                  {loan.investorInitials || loan.investorName?.split(' ').map(n => n.charAt(0)).join('').slice(0, 2) || '??'}
                                </div>
                                {isFieldVisible('loans', 'investorName') && (
                                  <span className="truncate">{loan.investorName}</span>
                                )}
                              </div>
                            </td>
                          )}
                          {isFieldVisible('loans', 'principalAmount') && (
                            <td className="px-4 py-3 text-right tabular-nums font-medium">
                              {formatCurrency(loan.principalAmount, loan.currency, 0)}
                            </td>
                          )}
                          {isFieldVisible('loans', 'interestRate') && (
                            <td className="px-4 py-3 text-right tabular-nums">
                              {loan.interestRate}%
                            </td>
                          )}
                          {isFieldVisible('loans', 'interestRate') && (
                            <td className="px-4 py-3">
                              <span className="text-xs text-muted-foreground">{formatInterestModelShort(loan.interestModel)}</span>
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <StatusBadge status={loan.status} variant="loan" />
                          </td>
                          {isFieldVisible('loans', 'maturityDate') && (
                            <td className="px-4 py-3 tabular-nums text-xs text-muted-foreground whitespace-nowrap">
                              {new Date(loan.maturityDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </td>
                          )}
                          {isFieldVisible('loans', 'maturityDate') && (
                            <td className="px-4 py-3 text-right">
                              {loan.status === 'ACTIVE' || loan.status === 'MATURED' ? (
                                <span
                                  className={`tabular-nums text-xs font-medium ${
                                    isOverdue
                                      ? 'text-red-600 dark:text-red-400'
                                      : isUrgent
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-muted-foreground'
                                  }`}
                                >
                                  {isOverdue ? `${Math.abs(daysToMaturity)}d overdue` : `${daysToMaturity}d`}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">-</span>
                              )}
                            </td>
                          )}
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {loan.assignedOfficerName ?? '-'}
                          </td>
                          <td className="px-4 py-3" onClick={handleStopPropagation}>
                            <RowActionMenu actions={getRowActions(loan)} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-sm text-muted-foreground">
                    Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements}{' '}
                    total)
                  </p>
                  <div className="flex gap-2">
                    <button
                      disabled={pagination.isFirst}
                      onClick={handlePrevPage}
                      className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      disabled={pagination.isLast}
                      onClick={handleNextPage}
                      className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Loan Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setShowCreateModal(false) }}
        >
          <div className="relative my-8 w-full max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-200">
            <button
              onClick={() => setShowCreateModal(false)}
              aria-label="Close create loan modal"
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
