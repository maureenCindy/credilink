import { useState, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLenders, useLenderStatusCounts, useDeleteLender } from '@/hooks/useLenders'
import { useTenantStore } from '@/stores/tenant.store'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { cn } from '@/lib/utils'
import type { Lender } from '@/types/lender.types'
import { Plus, Search, Users, Eye, Trash2 } from 'lucide-react'

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!domain) return '•••@•••'
  return `${local[0]}${'•'.repeat(Math.min(local.length - 1, 4))}@${domain}`
}

function maskPhone(phone: string): string {
  return '•'.repeat(Math.max(phone.length - 4, 3)) + phone.slice(-4)
}

// Backend enum is ACTIVE / SUSPENDED / DISABLED. The previous "Inactive → INACTIVE" pill
// sent a value the backend doesn't accept, so the filter silently matched nothing. Aligned
// with com.credilink.enums.LenderStatus.
const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
  { label: 'Disabled', value: 'DISABLED' },
]

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'createdAt,asc', label: 'Oldest' },
  { value: 'surname,asc', label: 'Name A-Z' },
  { value: 'surname,desc', label: 'Name Z-A' },
]

export default function LenderListPage() {
  const navigate = useNavigate()
  const { canAccess, can, isLoaded: permsLoaded } = usePermissions()
  // Page-level gate. Without this, a user with no `lenders` access lands on the page, sees
  // the header, then watches the data fetch silently 403. Backend enforces with
  // @RequiresPermission(lenders, read); we mirror so the UI doesn't pretend to work. The
  // `View List` action gate matches the registry — a user with entity access but no list
  // action would still see a permission-denied list otherwise.
  const isAllowed = !permsLoaded ? null : (canAccess('lenders') && can('lenders', 'View List'))

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('createdAt,desc')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null)
  const deferredSearch = useDeferredValue(search)

  const { data, isLoading, isError, refetch } = useLenders({ page, size: 20, search: deferredSearch || undefined, status: status || undefined, sort })
  const { data: countsData } = useLenderStatusCounts()
  const deleteLender = useDeleteLender()
  const canCreateLender = useTenantStore((s) => s.canCreateLender)
  const usage = useTenantStore((s) => s.usage)

  const lenders = data?.data ?? []
  const pagination = data?.pagination
  const counts: Record<string, number> = countsData?.data ?? {}
  // Object.values is typed `number[]` here thanks to the explicit Record annotation, so the
  // previous `as number` cast inside reduce is no longer needed.
  const totalLenders = Object.values(counts).reduce((sum, n) => sum + n, 0)

  // Loading state — permissions still resolving. Show a thin shell so the page doesn't flash
  // the deny screen between mount and IAM resolve.
  if (isAllowed === null) {
    return <div className="space-y-6"><div className="h-9 w-64 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Users className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
        <p className="mt-3 text-base font-medium">You don't have access to lenders</p>
        <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Lenders permission on your role.</p>
      </div>
    )
  }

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
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="lender-search" className="sr-only">Search lenders</label>
          <input
            id="lender-search"
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            placeholder="Search by name, email, or code..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <label htmlFor="lender-sort" className="sr-only">Sort lenders</label>
        <select
          id="lender-sort"
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(0) }}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Lender list — keep error/loading/empty paths separate so the empty state
          doesn't masquerade as a failed fetch (or vice versa). */}
      {isError ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/40 bg-destructive/5 py-12">
          <Users className="h-7 w-7 text-destructive/60" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-destructive">We couldn't load your lenders</p>
          <p className="mt-1 text-xs text-muted-foreground">Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 inline-flex h-8 items-center rounded-md border border-input px-3 text-xs font-medium hover:bg-muted"
          >
            Retry
          </button>
        </div>
      ) : isLoading ? (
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
        <ul className="space-y-2">
          {lenders.map((lender: Lender) => (
            <LenderCard
              key={lender.id}
              lender={lender}
              onView={() => navigate(`/lenders/${lender.id}`)}
              onDelete={(label) => setDeleteTarget({ id: lender.id, label })}
            />
          ))}
        </ul>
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

/* ─── Lender Card (uses IAM hooks for field visibility) ─── */

function LenderCard({ lender, onView, onDelete }: { lender: Lender; onView: () => void; onDelete: (label: string) => void }) {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')
  const { state: companyVis } = useFieldVisibility('lenders', 'companyName')
  const { state: emailVis } = useFieldVisibility('lenders', 'email')
  const { state: phoneVis } = useFieldVisibility('lenders', 'phone')

  const isCorporate = lender.lenderType === 'CORPORATE'

  let name: string
  let initials: string

  if (isCorporate) {
    // companyName respects field-tier visibility — was leaking before since the corporate
    // branch skipped all visibility checks. Falls back to lenderCode when hidden, matching
    // the individual branch's pattern.
    const companyVisible = companyVis !== 'hidden'
    name = companyVisible ? (lender.companyName || lender.lenderCode || 'Unnamed Company') : (lender.lenderCode || 'Lender')
    initials = companyVisible && lender.companyName
      ? lender.companyName.slice(0, 2).toUpperCase()
      : (lender.lenderCode?.slice(0, 2).toUpperCase() ?? '??')
  } else {
    const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
    const firstName = firstVis !== 'hidden' ? (lender.firstName || '') : ''
    const surname = surnameVis !== 'hidden' ? (lender.surname || '') : ''
    const fullName = `${firstName} ${surname}`.trim()
    name = nameVisible ? (fullName || 'Unnamed') : (lender.lenderCode || 'Lender')
    initials = nameVisible && fullName
      ? fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
      : (lender.lenderCode?.slice(0, 2)?.toUpperCase() ?? '??')
  }

  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(e) => {
        // Make rows keyboard-actionable. Enter/Space are the standard activate keys; the
        // mouse-only `onClick` left this dead for keyboard users before.
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onView()
        }
      }}
      aria-label={`View ${name}`}
      className="group flex cursor-pointer items-center gap-4 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold',
        isCorporate ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400' : 'bg-primary/10 text-primary'
      )}>
        {initials || '??'}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">{name}</p>
          <StatusBadge status={lender.status} variant="lender" />
          {isCorporate && (
            <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9px] font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">Corp</span>
          )}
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

      {/* Action buttons — always visible on touch devices (no hover state available there).
          On pointer devices they fade in on hover for a less cluttered default view. The
          stop-propagation prevents row navigation when an action is clicked. */}
      <div
        className="flex shrink-0 items-center gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button onClick={onView} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View" aria-label={`View ${name}`}>
          <Eye className="h-4 w-4" />
        </button>
        <Can entity="lenders" action="Delete">
          <button onClick={() => onDelete(name)} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-red-600" title="Delete" aria-label={`Delete ${name}`}>
            <Trash2 className="h-4 w-4" />
          </button>
        </Can>
      </div>
    </li>
  )
}
