import { useState, useDeferredValue } from 'react'
import { Link } from 'react-router-dom'
import {
  useInvestors,
  useDeleteInvestor,
  useBatchUpdateStatus,
  useBatchDeleteInvestors,
} from '@/hooks/useInvestors'
import { CURRENCIES, CHANNELS } from '@/components/investors/InvestorForm'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SearchInput } from '@/components/common/SearchInput'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { UpdateStatusModal } from '@/components/common/UpdateStatusModal'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import { ViewInvestorModal } from '@/components/investors/ViewInvestorModal'
import { EditInvestorModal } from '@/components/investors/EditInvestorModal'
import { ExportInvestorsModal } from '@/components/investors/ExportInvestorsModal'
import { ImportInvestorsModal } from '@/components/investors/ImportInvestorsModal'
import {
  Eye,
  Pencil,
  Trash2,
  Download,
  Printer,
  Filter,
  ArrowUpDown,
  Upload,
  Plus,
} from 'lucide-react'
import type { Investor } from '@/types/investor.types'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
  { label: 'Disabled', value: 'DISABLED' },
] as const

const STATUS_CHANGE_OPTIONS = [
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
  { label: 'Disabled', value: 'DISABLED' },
] as const

const SORT_OPTIONS = [
  { value: 'surname,asc', label: 'Surname (A-Z)' },
  { value: 'surname,desc', label: 'Surname (Z-A)' },
  { value: 'firstName,asc', label: 'First Name (A-Z)' },
  { value: 'firstName,desc', label: 'First Name (Z-A)' },
  { value: 'nationality,asc', label: 'Nationality (A-Z)' },
  { value: 'createdAt,desc', label: 'Newest First' },
  { value: 'createdAt,asc', label: 'Oldest First' },
]

const NATIONALITY_OPTIONS = [
  'Kenyan', 'Ugandan', 'Tanzanian', 'Rwandan', 'Ethiopian',
  'Nigerian', 'South African', 'Ghanaian', 'British', 'American', 'Other',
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
    key: 'nationality',
    label: 'Nationality',
    type: 'multi-select' as const,
    options: NATIONALITY_OPTIONS.map((n) => ({ value: n, label: n })),
  },
  {
    key: 'currencies',
    label: 'Currencies',
    type: 'multi-select' as const,
    options: CURRENCIES.map((c) => ({ value: c.value, label: c.label })),
  },
  {
    key: 'channels',
    label: 'Channels',
    type: 'multi-select' as const,
    options: CHANNELS.map((c) => ({ value: c.value, label: c.label })),
  },
]

const DEFAULT_FILTERS: FilterValues = {
  sort: '',
  nationality: [],
  currencies: [],
  channels: [],
}

export default function InvestorListPage() {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [viewInvestor, setViewInvestor] = useState<Investor | null>(null)
  const [editInvestor, setEditInvestor] = useState<Investor | null>(null)
  const [statusModalInvestors, setStatusModalInvestors] = useState<Investor[] | null>(null)
  const [deleteModalInvestors, setDeleteModalInvestors] = useState<Investor[] | null>(null)
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<FilterValues>(DEFAULT_FILTERS)
  const deferredSearch = useDeferredValue(search)

  const deleteMutation = useDeleteInvestor()
  const batchUpdateStatusMutation = useBatchUpdateStatus()
  const batchDeleteMutation = useBatchDeleteInvestors()

  const advancedFilterCount =
    (advancedFilters.sort ? 1 : 0) +
    ((advancedFilters.nationality as string[])?.length || 0) +
    ((advancedFilters.currencies as string[])?.length || 0) +
    ((advancedFilters.channels as string[])?.length || 0)

  const { data, isLoading } = useInvestors({
    page,
    size: 20,
    search: deferredSearch || undefined,
    status: status || undefined,
    sort: (advancedFilters.sort as string) || undefined,
    nationality:
      (advancedFilters.nationality as string[])?.length > 0
        ? (advancedFilters.nationality as string[]).join(',')
        : undefined,
  })
  const usage = useTenantStore((s) => s.usage)
  const canCreate = useTenantStore((s) => s.canCreateInvestor)

  const investors = data?.data ?? []
  const pagination = data?.pagination

  const allSelected = investors.length > 0 && investors.every((i) => selectedIds.has(i.id))

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(investors.map((i) => i.id)))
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

  function getSelectedInvestors() {
    return investors.filter((i) => selectedIds.has(i.id))
  }

  function handleConfirmDelete() {
    if (!deleteModalInvestors) return
    const ids = deleteModalInvestors.map((i) => i.id)
    if (ids.length === 1) {
      deleteMutation.mutate(ids[0], {
        onSuccess: () => {
          setDeleteModalInvestors(null)
          setSelectedIds(new Set())
        },
      })
    } else {
      batchDeleteMutation.mutate(ids, {
        onSuccess: () => {
          setDeleteModalInvestors(null)
          setSelectedIds(new Set())
        },
      })
    }
  }

  function handleUpdateStatus(newStatus: string, remarks: string) {
    if (!statusModalInvestors) return
    const ids = statusModalInvestors.map((i) => i.id)
    batchUpdateStatusMutation.mutate(
      { ids, status: newStatus, remarks: remarks || undefined },
      {
        onSuccess: () => {
          setStatusModalInvestors(null)
          setSelectedIds(new Set())
        },
      }
    )
  }

  const bulkActions = [
    { icon: Pencil, label: 'Update Status', onClick: () => setStatusModalInvestors(getSelectedInvestors()) },
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    { icon: Download, label: 'Export', onClick: () => setShowExportModal(true) },
    { icon: Trash2, label: 'Delete', onClick: () => setDeleteModalInvestors(getSelectedInvestors()), destructive: true },
  ]

  function getRowActions(investor: Investor) {
    return [
      { label: 'View', icon: Eye, onClick: () => setViewInvestor(investor) },
      { label: 'Edit', icon: Pencil, onClick: () => setEditInvestor(investor) },
      { label: 'Update Status', icon: Pencil, onClick: () => setStatusModalInvestors([investor]) },
      { label: 'Delete', icon: Trash2, onClick: () => setDeleteModalInvestors([investor]), destructive: true },
    ]
  }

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

        {/* Modals */}
        {viewInvestor && (
          <ViewInvestorModal investor={viewInvestor} onClose={() => setViewInvestor(null)} />
        )}
        {editInvestor && (
          <EditInvestorModal investor={editInvestor} onClose={() => setEditInvestor(null)} />
        )}
        {statusModalInvestors && (
          <UpdateStatusModal
            title="Update Investor Status"
            items={statusModalInvestors.map((i) => ({
              id: i.id,
              label: `${i.firstName} ${i.surname}`,
              currentStatus: i.status,
            }))}
            statusOptions={STATUS_CHANGE_OPTIONS}
            onClose={() => setStatusModalInvestors(null)}
            onSubmit={handleUpdateStatus}
            isPending={batchUpdateStatusMutation.isPending}
            renderStatusBadge={(s) => <StatusBadge status={s} variant="investor" />}
          />
        )}
        {deleteModalInvestors && (
          <ConfirmDeleteModal
            title={deleteModalInvestors.length === 1 ? 'Delete Investor' : 'Delete Investors'}
            items={deleteModalInvestors.map((i) => ({
              id: i.id,
              label: `${i.firstName} ${i.surname}`,
            }))}
            onClose={() => setDeleteModalInvestors(null)}
            onConfirm={handleConfirmDelete}
            isPending={deleteMutation.isPending || batchDeleteMutation.isPending}
          />
        )}
        {showExportModal && (
          <ExportInvestorsModal
            onClose={() => setShowExportModal(false)}
            filters={{
              status: status || undefined,
              search: deferredSearch || undefined,
              nationality:
                (advancedFilters.nationality as string[])?.length > 0
                  ? (advancedFilters.nationality as string[]).join(',')
                  : undefined,
            }}
          />
        )}
        {showImportModal && (
          <ImportInvestorsModal onClose={() => setShowImportModal(false)} />
        )}

        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Investors</h1>
            <p className="text-muted-foreground">Manage your investor portfolio</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="group relative">
              <button
                onClick={() => setShowImportModal(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted"
              >
                <Upload className="h-4 w-4" />
              </button>
              <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow transition-opacity group-hover:opacity-100">
                Import Investors
              </span>
            </div>
            <Link
              to="/investors/new"
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 ${
                !canCreate() ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Plus className="h-4 w-4" />
              Add Investor
            </Link>
          </div>
        </div>

        {/* Plan Limit Banner */}
        {usage && usage.currentInvestors >= usage.maxInvestors && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            You have reached your plan limit of {usage.maxInvestors} investors. Upgrade your
            plan to add more investors.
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
            placeholder="Search by name, email or code..."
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
            <p className="text-muted-foreground">Loading investors...</p>
          </div>
        ) : investors.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
            <p className="text-lg font-medium">No investors found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || status
                ? 'Try adjusting your search or filter'
                : 'Get started by adding your first investor'}
            </p>
            {!search && !status && (
              <Link
                to="/investors/new"
                className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Add Investor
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
                    <th className="px-4 py-3 text-left font-medium">Code</th>
                    <th className="px-4 py-3 text-left font-medium">Name</th>
                    <th className="px-4 py-3 text-left font-medium">Email</th>
                    <th className="px-4 py-3 text-left font-medium">Phone</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-left font-medium">Nationality</th>
                    <th className="w-12 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {investors.map((investor: Investor) => (
                    <tr
                      key={investor.id}
                      className={`border-b last:border-0 hover:bg-muted/30 ${
                        selectedIds.has(investor.id) ? 'bg-muted/20' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(investor.id)}
                          onChange={() => toggleOne(investor.id)}
                          className="h-4 w-4 rounded border-input"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{investor.investorCode}</td>
                      <td className="px-4 py-3">
                        {investor.firstName} {investor.surname}
                      </td>
                      <td className="px-4 py-3">{investor.email}</td>
                      <td className="px-4 py-3">{investor.phone}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={investor.status} variant="investor" />
                      </td>
                      <td className="px-4 py-3">{investor.nationality || '-'}</td>
                      <td className="px-4 py-3">
                        <RowActionMenu actions={getRowActions(investor)} />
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
