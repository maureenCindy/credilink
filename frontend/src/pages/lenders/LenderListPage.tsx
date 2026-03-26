import { useState, useDeferredValue, lazy, Suspense } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  useLenders,
  useLenderStatusCounts,
  useDeleteLender,
  useBatchUpdateStatus,
  useBatchDeleteLenders,
} from '@/hooks/useLenders'
import { LENDER_CURRENCIES, NOTIFICATION_CHANNELS } from '@/lib/constants'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SearchInput } from '@/components/common/SearchInput'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { UpdateStatusModal } from '@/components/common/UpdateStatusModal'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import { StatCard, STAT_COLORS } from '@/components/common/StatCard'
import { IconButton } from '@/components/common/IconButton'
import { EmptyState } from '@/components/common/EmptyState'
import { TableSkeleton } from '@/components/common/TableSkeleton'
const ViewLenderModal = lazy(() => import('@/components/lenders/ViewLenderModal').then(m => ({ default: m.ViewLenderModal })))
const EditLenderModal = lazy(() => import('@/components/lenders/EditLenderModal').then(m => ({ default: m.EditLenderModal })))
const ExportLendersModal = lazy(() => import('@/components/lenders/ExportLendersModal').then(m => ({ default: m.ExportLendersModal })))
const ImportLendersModal = lazy(() => import('@/components/lenders/ImportLendersModal').then(m => ({ default: m.ImportLendersModal })))
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { formatRelative } from '@/lib/date'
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
  Users,
  UserCheck,
  UserX,
  UserMinus,
  Search,
} from 'lucide-react'
import type { Lender } from '@/types/lender.types'

type ModalState =
  | { type: 'closed' }
  | { type: 'view'; lender: Lender }
  | { type: 'edit'; lender: Lender }
  | { type: 'status'; lenders: Lender[] }
  | { type: 'delete'; lenders: Lender[] }
  | { type: 'export' }
  | { type: 'import' }

const CLOSED_MODAL: ModalState = { type: 'closed' }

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
  { value: 'createdAt,desc', label: 'Newest First' },
  { value: 'createdAt,asc', label: 'Oldest First' },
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
    key: 'currencies',
    label: 'Currencies',
    type: 'multi-select' as const,
    options: LENDER_CURRENCIES.map((c) => ({ value: c.value, label: c.label })),
  },
  {
    key: 'channels',
    label: 'Channels',
    type: 'multi-select' as const,
    options: NOTIFICATION_CHANNELS.map((c) => ({ value: c.value, label: c.label })),
  },
]

const DEFAULT_FILTERS: FilterValues = {
  sort: '',
  currencies: [],
  channels: [],
}

export default function LenderListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [modal, setModal] = useState<ModalState>(CLOSED_MODAL)
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<FilterValues>(DEFAULT_FILTERS)
  const deferredSearch = useDeferredValue(search)

  const deleteMutation = useDeleteLender()
  const batchUpdateStatusMutation = useBatchUpdateStatus()
  const batchDeleteMutation = useBatchDeleteLenders()

  const advancedFilterCount =
    (advancedFilters.sort ? 1 : 0) +
    ((advancedFilters.currencies as string[])?.length || 0) +
    ((advancedFilters.channels as string[])?.length || 0)

  const { data, isLoading } = useLenders({
    page,
    size: 20,
    search: deferredSearch || undefined,
    status: status || undefined,
    sort: (advancedFilters.sort as string) || undefined,
  })

  // Status counts for KPI cards
  const { data: statusCounts } = useLenderStatusCounts()

  const usage = useTenantStore((s) => s.usage)
  const canCreate = useTenantStore((s) => s.canCreateLender)
  const { can, isFieldVisible } = usePermissions()

  const lenders = data?.data ?? []
  const pagination = data?.pagination
  const counts = statusCounts?.data ?? {}
  const activeCount = counts.ACTIVE ?? 0
  const suspendedCount = counts.SUSPENDED ?? 0
  const disabledCount = counts.DISABLED ?? 0
  const totalLenders = activeCount + suspendedCount + disabledCount

  const allSelected = lenders.length > 0 && lenders.every((i) => selectedIds.has(i.id))

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(lenders.map((i) => i.id)))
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

  function getSelectedLenders() {
    return lenders.filter((i) => selectedIds.has(i.id))
  }

  function handleConfirmDelete() {
    if (modal.type !== 'delete') return
    const ids = modal.lenders.map((i) => i.id)
    if (ids.length === 1) {
      deleteMutation.mutate(ids[0], {
        onSuccess: () => {
          setModal(CLOSED_MODAL)
          setSelectedIds(new Set())
        },
      })
    } else {
      batchDeleteMutation.mutate(ids, {
        onSuccess: () => {
          setModal(CLOSED_MODAL)
          setSelectedIds(new Set())
        },
      })
    }
  }

  function handleUpdateStatus(newStatus: string, remarks: string) {
    if (modal.type !== 'status') return
    const ids = modal.lenders.map((i) => i.id)
    batchUpdateStatusMutation.mutate(
      { ids, status: newStatus, remarks: remarks || undefined },
      {
        onSuccess: () => {
          setModal(CLOSED_MODAL)
          setSelectedIds(new Set())
        },
      }
    )
  }

  const bulkActions = [
    ...(can('investors', 'Edit') ? [{ icon: Pencil, label: 'Update Status', onClick: () => setModal({ type: 'status', lenders: getSelectedLenders() }) }] : []),
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    ...(can('investors', 'Export') ? [{ icon: Download, label: 'Export', onClick: () => setModal({ type: 'export' }) }] : []),
    ...(can('investors', 'Edit') ? [{ icon: Trash2, label: 'Delete', onClick: () => setModal({ type: 'delete', lenders: getSelectedLenders() }), destructive: true }] : []),
  ]

  function getRowActions(lender: Lender) {
    return [
      { label: 'View', icon: Eye, onClick: () => setModal({ type: 'view', lender }) },
      ...(can('investors', 'Edit') ? [{ label: 'Edit', icon: Pencil, onClick: () => setModal({ type: 'edit', lender }) }] : []),
      ...(can('investors', 'Edit') ? [{ label: 'Update Status', icon: Pencil, onClick: () => setModal({ type: 'status', lenders: [lender] }) }] : []),
      ...(can('investors', 'Edit') ? [{ label: 'Delete', icon: Trash2, onClick: () => setModal({ type: 'delete', lenders: [lender] }), destructive: true }] : []),
    ]
  }

  return (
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
      <Suspense fallback={null}>
        {modal.type === 'view' && (
          <ViewLenderModal lender={modal.lender} onClose={() => setModal(CLOSED_MODAL)} />
        )}
        {modal.type === 'edit' && (
          <EditLenderModal lender={modal.lender} onClose={() => setModal(CLOSED_MODAL)} />
        )}
        {modal.type === 'export' && (
          <ExportLendersModal
            onClose={() => setModal(CLOSED_MODAL)}
            filters={{
              status: status || undefined,
              search: deferredSearch || undefined,
            }}
          />
        )}
        {modal.type === 'import' && (
          <ImportLendersModal onClose={() => setModal(CLOSED_MODAL)} />
        )}
      </Suspense>
      {modal.type === 'status' && (
        <UpdateStatusModal
          title="Update Lender Status"
          items={modal.lenders.map((i) => ({
            id: i.id,
            label: `${i.firstName} ${i.surname}`,
            currentStatus: i.status,
          }))}
          statusOptions={STATUS_CHANGE_OPTIONS}
          onClose={() => setModal(CLOSED_MODAL)}
          onSubmit={handleUpdateStatus}
          isPending={batchUpdateStatusMutation.isPending}
          renderStatusBadge={(s) => <StatusBadge status={s} variant="investor" />}
        />
      )}
      {modal.type === 'delete' && (
        <ConfirmDeleteModal
          title={modal.lenders.length === 1 ? 'Delete Lender' : 'Delete Lenders'}
          items={modal.lenders.map((i) => ({
            id: i.id,
            label: `${i.firstName} ${i.surname}`,
          }))}
          onClose={() => setModal(CLOSED_MODAL)}
          onConfirm={handleConfirmDelete}
          isPending={deleteMutation.isPending || batchDeleteMutation.isPending}
        />
      )}

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lenders</h1>
          <p className="text-muted-foreground">Manage your lender portfolio</p>
        </div>
        <div className="flex items-center gap-2">
          <Can entity="investors" action="Export">
            <IconButton icon={Download} tooltip="Export Lenders" onClick={() => setModal({ type: 'export' })} />
          </Can>
          <Can entity="investors" action="Create">
            <IconButton icon={Upload} tooltip="Import Lenders" onClick={() => setModal({ type: 'import' })} />
          </Can>
          <Can entity="investors" action="Create">
            <Link
              to="/lenders/new"
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 ${
                !canCreate() ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Plus className="h-4 w-4" />
              Add Lender
            </Link>
          </Can>
        </div>
      </div>

      {/* Plan Limit Banner */}
      {usage && usage.currentInvestors >= usage.maxInvestors && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          You have reached your plan limit of {usage.maxInvestors} lenders. Upgrade your
          plan to add more lenders.
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Lenders" value={totalLenders} icon={Users} />
        <StatCard label="Active" value={activeCount} icon={UserCheck} {...STAT_COLORS.emerald} />
        <StatCard label="Suspended" value={suspendedCount} icon={UserMinus} {...STAT_COLORS.amber} />
        <StatCard label="Disabled" value={disabledCount} icon={UserX} {...STAT_COLORS.red} />
      </div>

      {/* Table Card */}
      <div className="rounded-lg border bg-card shadow-sm">
        <div className="space-y-4 p-6">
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
              placeholder="Search"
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
            onClearSelection={() => setSelectedIds(new Set())}
            actions={bulkActions}
          />

          {/* Table */}
          {isLoading ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="w-10 px-4 py-3"><div className="h-4 w-4" /></th>
                    <th className="px-4 py-3 text-left font-medium">Lender</th>
                    {isFieldVisible('investors', 'email') && <th className="px-4 py-3 text-left font-medium">Email</th>}
                    {isFieldVisible('investors', 'phone') && <th className="px-4 py-3 text-left font-medium">Phone</th>}
                    {isFieldVisible('investors', 'preferredCurrencies') && <th className="px-4 py-3 text-left font-medium">Currencies</th>}
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-left font-medium">Joined</th>
                    <th className="w-12 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  <TableSkeleton columns={4 + (isFieldVisible('investors', 'email') ? 1 : 0) + (isFieldVisible('investors', 'phone') ? 1 : 0) + (isFieldVisible('investors', 'preferredCurrencies') ? 1 : 0) + 1} />
                </tbody>
              </table>
            </div>
          ) : lenders.length === 0 ? (
            <EmptyState
              icon={search || status ? Search : Users}
              title={search || status ? 'No lenders match your filters' : 'No lenders yet'}
              description={search || status
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by adding your first lender to the platform'}
              action={!search && !status ? (
                <Can entity="investors" action="Create">
                  <Link
                    to="/lenders/new"
                    className={`inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 ${
                      !canCreate() ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    Add Lender
                  </Link>
                </Can>
              ) : undefined}
            />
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
                      <th className="px-4 py-3 text-left font-medium">Lender</th>
                      {isFieldVisible('investors', 'email') && <th className="px-4 py-3 text-left font-medium">Email</th>}
                      {isFieldVisible('investors', 'phone') && <th className="px-4 py-3 text-left font-medium">Phone</th>}
                      {isFieldVisible('investors', 'preferredCurrencies') && <th className="px-4 py-3 text-left font-medium">Currencies</th>}
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Joined</th>
                      <th className="w-12 px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {lenders.map((lender: Lender) => (
                      <tr
                        key={lender.id}
                        onClick={() => navigate(`/lenders/${lender.id}`)}
                        className={`cursor-pointer border-b last:border-0 transition-colors hover:bg-muted/30 ${
                          selectedIds.has(lender.id) ? 'bg-muted/20' : ''
                        }`}
                      >
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.has(lender.id)}
                            onChange={() => toggleOne(lender.id)}
                            className="h-4 w-4 rounded border-input"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                              {isFieldVisible('investors', 'firstName')
                                ? `${lender.firstName?.charAt(0) ?? ''}${lender.surname?.charAt(0) ?? ''}`
                                : lender.lenderCode?.slice(0, 2) ?? '??'}
                            </div>
                            <div className="min-w-0">
                              {isFieldVisible('investors', 'firstName') ? (
                                <p className="truncate font-medium">
                                  {lender.firstName} {lender.surname}
                                </p>
                              ) : null}
                              <p className="truncate font-mono text-xs text-muted-foreground">
                                {lender.lenderCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        {isFieldVisible('investors', 'email') && (
                          <td className="px-4 py-3 text-muted-foreground">{lender.email}</td>
                        )}
                        {isFieldVisible('investors', 'phone') && (
                          <td className="px-4 py-3 text-muted-foreground">{lender.phone}</td>
                        )}
                        {isFieldVisible('investors', 'preferredCurrencies') && (
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {lender.preferredCurrencies?.length > 0 ? (
                                lender.preferredCurrencies.map((c) => (
                                  <span
                                    key={c}
                                    className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
                                  >
                                    {c}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-muted-foreground">-</span>
                              )}
                            </div>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <StatusBadge status={lender.status} variant="investor" />
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatRelative(lender.createdAt)}
                        </td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <RowActionMenu actions={getRowActions(lender)} />
                        </td>
                      </tr>
                    ))}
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
    </div>
  )
}
