import { useState, useDeferredValue } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLoans } from '@/hooks/useLoans'
import { useGenerateReport } from '@/hooks/useReports'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SearchInput } from '@/components/common/SearchInput'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import {
  Eye,
  Pencil,
  Printer,
  Download,
  Filter,
  ArrowUpDown,
  Plus,
} from 'lucide-react'
import type { Loan } from '@/types/loan.types'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Matured', value: 'MATURED' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'Defaulted', value: 'DEFAULTED' },
  { label: 'Restructured', value: 'RESTRUCTURED' },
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

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatInterestModel(model: string) {
  const labels: Record<string, string> = {
    COMPOUNDED_BULLET: 'Compounded Bullet',
    NON_COMPOUND_MONTHLY: 'Non-Compound Monthly',
    NON_COMPOUND_BULLET: 'Non-Compound Bullet',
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

  const generateReport = useGenerateReport()
  const usage = useTenantStore((s) => s.usage)
  const canCreateLoan = useTenantStore((s) => s.canCreateLoan)

  const loans = data?.data ?? []
  const pagination = data?.pagination

  const allSelected = loans.length > 0 && loans.every((l) => selectedIds.has(l.id))

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(loans.map((l) => l.id)))
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function getRowActions(loan: Loan) {
    const actions = [
      { label: 'View', icon: Eye, onClick: () => navigate(`/loans/${loan.id}`) },
    ]
    if (loan.status === 'DRAFT') {
      actions.push({
        label: 'Edit',
        icon: Pencil,
        onClick: () => navigate(`/loans/${loan.id}`),
      })
    }
    return actions
  }

  const bulkActions = [
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    { icon: Download, label: 'Export CSV', onClick: () => generateReport.mutate({ type: 'LOAN_PORTFOLIO', format: 'CSV' }) },
  ]

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="space-y-6">
        {/* Advanced Filter Panel */}
        {showAdvancedFilter && (
          <AdvancedFilterPanel
            sections={FILTER_SECTIONS}
            values={advancedFilters}
            onApply={(f) => { setAdvancedFilters(f); setPage(0) }}
            onClose={() => setShowAdvancedFilter(false)}
          />
        )}

        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Loans</h1>
            <p className="text-muted-foreground">Manage and track all loan records</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/loans/new"
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 ${
                !canCreateLoan() ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Plus className="h-4 w-4" />
              Create Loan
            </Link>
          </div>
        </div>

        {/* Plan Limit Banner */}
        {usage && !canCreateLoan() && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            You have reached your plan limit of {usage.maxLoans} loans. Upgrade your
            plan to create more.
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <StatusFilter
            value={status}
            onChange={(v) => { setStatus(v); setPage(0) }}
            options={STATUS_OPTIONS}
            className="sm:w-44"
          />
          <SearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(0) }}
            placeholder="Search by loan code or investor..."
            className="sm:max-w-sm"
          />
          <button
            onClick={() => setShowAdvancedFilter(true)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted"
          >
            <Filter className="h-4 w-4" />
            {advancedFilterCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                {advancedFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading loans...</p>
          </div>
        ) : loans.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
            <p className="text-lg font-medium">No loans found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || status
                ? 'Try adjusting your search or filter'
                : 'Create your first loan to get started'}
            </p>
            {!search && !status && (
              <Link
                to="/loans/new"
                className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Create Loan
              </Link>
            )}
          </div>
        ) : (
          <>
            <BulkActionsBar
              selectedCount={selectedIds.size}
              onClearSelection={() => setSelectedIds(new Set())}
              actions={bulkActions}
            />

            <div className="rounded-md border">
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
                    <th className="px-4 py-3 text-left font-medium">Loan Code</th>
                    <th className="px-4 py-3 text-left font-medium">Investor</th>
                    <th className="px-4 py-3 text-right font-medium">Principal</th>
                    <th className="px-4 py-3 text-right font-medium">Rate</th>
                    <th className="px-4 py-3 text-left font-medium">Interest Model</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Duration</th>
                    <th className="w-12 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan: Loan) => (
                    <tr
                      key={loan.id}
                      className={`border-b last:border-0 hover:bg-muted/30 ${
                        selectedIds.has(loan.id) ? 'bg-muted/20' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(loan.id)}
                          onChange={() => toggleOne(loan.id)}
                          className="h-4 w-4 rounded border-input"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{loan.loanCode}</td>
                      <td className="px-4 py-3">{loan.investorName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(loan.principalAmount, loan.currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{loan.interestRate}%</td>
                      <td className="px-4 py-3">{formatInterestModel(loan.interestModel)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={loan.status} variant="loan" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {loan.tenorMonths ? `${loan.tenorMonths}mo` : `${loan.repaymentPeriods}p`}
                      </td>
                      <td className="px-4 py-3">
                        <RowActionMenu actions={getRowActions(loan)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements}{' '}
                  total)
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
      </div>
    </div>
  )
}
