import { useState, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLenders, useLenderStatusCounts, useDeleteLender } from '@/hooks/useLenders'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import { Plus, Search, Users, Eye, Trash2 } from 'lucide-react'

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!domain) return '•••@•••'
  return `${local[0]}${'•'.repeat(Math.min(local.length - 1, 4))}@${domain}`
}

function maskPhone(phone: string): string {
  return '•'.repeat(Math.max(phone.length - 4, 3)) + phone.slice(-4)
}

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Inactive', value: 'INACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
]

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'createdAt,asc', label: 'Oldest' },
  { value: 'surname,asc', label: 'Name A-Z' },
  { value: 'surname,desc', label: 'Name Z-A' },
]

export default function LenderListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('createdAt,desc')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null)
  const deferredSearch = useDeferredValue(search)

  const { data, isLoading } = useLenders({ page, size: 20, search: deferredSearch || undefined, status: status || undefined, sort })
  const { data: countsData } = useLenderStatusCounts()
  const deleteLender = useDeleteLender()
  const canCreateLender = useTenantStore((s) => s.canCreateLender)
  const usage = useTenantStore((s) => s.usage)
  const { isFieldVisible, getFieldVisibility } = usePermissions()

  const lenders = data?.data ?? []
  const pagination = data?.pagination
  const counts = countsData?.data ?? {}
  const totalLenders = Object.values(counts).reduce((a: number, b: number) => a + (b as number), 0)

  return (
    <div className="space-y-6">
      {/* Delete modal */}
      {deleteTarget && (
        <ConfirmDeleteModal
          title="Delete Lender"
          items={[deleteTarget]}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => deleteLender.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) })}
          isPending={deleteLender.isPending}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lenders</h1>
          <p className="text-sm text-muted-foreground">
            {totalLenders} {totalLenders === 1 ? 'lender' : 'lenders'} in this portfolio
          </p>
        </div>
        <Can entity="lenders" action="Create">
          <button
            onClick={() => navigate('/lenders/new')}
            disabled={!canCreateLender()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Lender
          </button>
        </Can>
      </div>

      {/* Plan limit */}
      {usage && !canCreateLender() && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          Plan limit of {usage.maxLenders} lenders reached. Upgrade to add more.
        </div>
      )}

      {/* Status pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => { setStatus(''); setPage(0) }}
          className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition-colors', !status ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
        >
          All ({totalLenders})
        </button>
        {STATUS_OPTIONS.filter((o) => o.value).map((opt) => {
          const count = counts[opt.value] ?? 0
          if (count === 0 && opt.value !== status) return null
          return (
            <button
              key={opt.value}
              onClick={() => { setStatus(opt.value); setPage(0) }}
              className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition-colors', status === opt.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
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
            placeholder="Search by name, email, or code..."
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

      {/* Lender list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : lenders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            {search || status ? <Search className="h-6 w-6 text-muted-foreground/60" /> : <Users className="h-6 w-6 text-muted-foreground/60" />}
          </div>
          <p className="mt-4 text-base font-medium">{search || status ? 'No lenders match your filters' : 'No lenders yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{search || status ? 'Try adjusting your search' : 'Add your first lender to get started'}</p>
          {!search && !status && (
            <Can entity="lenders" action="Create">
              <button
                onClick={() => navigate('/lenders/new')}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" /> Add Lender
              </button>
            </Can>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {lenders.map((lender: any) => {
            const showFirst = isFieldVisible('lenders', 'firstName')
            const showSurname = isFieldVisible('lenders', 'surname')
            const emailVis = getFieldVisibility('lenders', 'email')
            const phoneVis = getFieldVisibility('lenders', 'phone')

            const nameVisible = showFirst || showSurname
            const firstName = showFirst ? (lender.firstName || '') : ''
            const surname = showSurname ? (lender.surname || '') : ''
            const fullName = `${firstName} ${surname}`.trim()
            const name = nameVisible ? (fullName || 'Unnamed') : (lender.lenderCode || 'Lender')
            const initials = nameVisible && fullName
              ? fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
              : (lender.lenderCode?.slice(0, 2)?.toUpperCase() ?? '??')

            return (
              <div
                key={lender.id}
                onClick={() => navigate(`/lenders/${lender.id}`)}
                className="group flex cursor-pointer items-center gap-4 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30"
              >
                {/* Avatar */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials || '??'}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{name}</p>
                    <StatusBadge status={lender.status} variant="lender" />
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    {lender.lenderCode && <span className="font-mono">{lender.lenderCode}</span>}
                    {emailVis !== 'hidden' && lender.email && (
                      <span className={emailVis === 'masked' ? 'font-mono' : ''}>
                        {emailVis === 'masked' ? maskEmail(lender.email) : lender.email}
                      </span>
                    )}
                    {phoneVis !== 'hidden' && lender.phone && (
                      <span className={phoneVis === 'masked' ? 'font-mono' : ''}>
                        {phoneVis === 'masked' ? maskPhone(lender.phone) : lender.phone}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => navigate(`/lenders/${lender.id}`)} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View">
                    <Eye className="h-4 w-4" />
                  </button>
                  <Can entity="lenders" action="Delete">
                    <button onClick={() => setDeleteTarget({ id: lender.id, label: name })} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-red-600" title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Can>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Page {pagination.page + 1} of {pagination.totalPages}</p>
          <div className="flex gap-2">
            <button disabled={pagination.isFirst} onClick={() => setPage((p) => Math.max(0, p - 1))} className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Previous</button>
            <button disabled={pagination.isLast} onClick={() => setPage((p) => p + 1)} className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}
