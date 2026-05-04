import { useState, useEffect, useDeferredValue } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useTasks, useMyTasks, useTaskSummary, useUpdateTaskStatus } from '@/hooks/useTasks'
import { usePermissions } from '@/providers/PermissionProvider'
import { CreateTaskModal } from '@/components/tasks/CreateTaskModal'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date'
import {
  Plus, CheckCircle2, Search, ListChecks, AlertTriangle, Zap, UserX, Inbox, Shield,
} from 'lucide-react'

// Pill order is intentional: Overdue first (only state that demands action today),
// then My Tasks (the user's own queue), then Unassigned (claimable pool — gated by Claim
// permission), then Completed, then All as the catch-all browse view at the end.
type FilterValue = '' | 'MY' | 'UNASSIGNED' | 'OVERDUE' | 'COMPLETED'

interface PillDef {
  label: string
  value: FilterValue
  icon: typeof ListChecks
  /** When set, this pill only shows when the user has the named action on tasks. */
  requiresAction?: string
}

const PILLS: PillDef[] = [
  { label: 'Overdue', value: 'OVERDUE', icon: AlertTriangle },
  { label: 'My Tasks', value: 'MY', icon: Inbox },
  { label: 'Unassigned', value: 'UNASSIGNED', icon: UserX, requiresAction: 'Claim' },
  { label: 'Completed', value: 'COMPLETED', icon: CheckCircle2 },
  { label: 'All', value: '', icon: ListChecks },
]

const SORT_OPTIONS = [
  { value: '', label: 'Default order' },
  { value: 'dueDate,asc', label: 'Due soonest' },
  { value: 'dueDate,desc', label: 'Due latest' },
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'priority,desc', label: 'Highest priority' },
]

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'REPAYMENT', label: 'Repayment' },
  { value: 'DOCUMENT', label: 'Document' },
  { value: 'CUSTOM', label: 'General' },
  { value: 'WORKFLOW', label: 'Workflow' },
]

const PRIORITY_DOT: Record<string, string> = {
  LOW: 'bg-slate-400',
  MEDIUM: 'bg-blue-500',
  HIGH: 'bg-amber-500',
  URGENT: 'bg-red-500',
}

const PRIORITY_LABEL: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Pending', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
  OPEN: { label: 'Open', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  IN_PROGRESS: { label: 'In Progress', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  COMPLETED: { label: 'Done', cls: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400' },
}

const CATEGORY_LABEL: Record<string, string> = {
  REPAYMENT: 'Repayment',
  DOCUMENT: 'Document',
  CUSTOM: 'Task',
}

function daysUntilDue(dateStr?: string): { text: string; color: string } | null {
  if (!dateStr) return null
  const ms = new Date(dateStr).getTime()
  if (isNaN(ms)) return null
  const days = Math.ceil((ms - Date.now()) / (1000 * 60 * 60 * 24))
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, color: 'text-red-600 dark:text-red-400' }
  if (days === 0) return { text: 'Due today', color: 'text-amber-600 dark:text-amber-400' }
  if (days <= 3) return { text: `${days}d left`, color: 'text-amber-600 dark:text-amber-400' }
  return { text: `${days}d left`, color: 'text-muted-foreground' }
}

/**
 * Map dashboard tile click-throughs (?filter=mine|overdue|unassigned|completed) to the page's
 * internal filter state. Anything else is treated as no preference and hands control back to
 * the smart-default effect.
 */
function filterFromQueryParam(raw: string | null): FilterValue | null {
  switch (raw?.toLowerCase()) {
    case 'mine': return 'MY'
    case 'overdue': return 'OVERDUE'
    case 'unassigned': return 'UNASSIGNED'
    case 'completed': return 'COMPLETED'
    case 'all': return ''
    default: return null
  }
}

export default function TaskListPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  // Seed from URL so deep-links from the dashboard land on the right pill. Falls back to null
  // (smart-default effect kicks in) when the param is missing or unrecognised.
  const [filter, setFilter] = useState<FilterValue | null>(() => filterFromQueryParam(searchParams.get('filter')))
  const [sort, setSort] = useState('')
  const [category, setCategory] = useState('')
  // ?new=1 opens the create modal on mount (deep link from the dashboard's Quick Actions).
  // Gated behind canCreate further down — if the user lacks the permission, the param is ignored.
  const [showCreateForm, setShowCreateForm] = useState(() => searchParams.get('new') === '1')
  const deferredSearch = useDeferredValue(search)

  const { can, canAccess, isLoaded: permsLoaded } = usePermissions()
  const canCreate = can('tasks', 'Create')
  // Quick-complete is a write action — backend rejects without `tasks:Mark Complete`. Hide
  // the inline checkbox for users who don't have the action so they don't get a 403 toast
  // every time they click. Detail-page completion has its own gate.
  const canMarkComplete = can('tasks', 'Mark Complete')
  // Page-level gate. Backend gates list/read on `tasks:read`; mirror so users without access
  // see a deny screen instead of an empty list (which the silent 403 produces).
  const isAllowed = !permsLoaded ? null : canAccess('tasks')

  // Strip ?new=1 once handled so a refresh doesn't reopen the modal, and so the back button
  // doesn't bounce between modal-open and modal-closed states. Filter param stays so reload
  // preserves the current pill.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      navigate({ search: next.toString() }, { replace: true })
    }
  }, [searchParams, navigate])

  // Honour permissions: if the user can't create tasks, ignore a deep-linked ?new=1.
  useEffect(() => {
    if (showCreateForm && !canCreate) setShowCreateForm(false)
  }, [showCreateForm, canCreate])

  const { data: summaryData } = useTaskSummary()
  const summary = summaryData?.data

  // Smart default: land on My Tasks when the user has any in their own queue,
  // otherwise fall back to All. Computed once when summary first arrives so we don't
  // bounce filters as the data updates from server actions.
  useEffect(() => {
    if (filter !== null || !summary) return
    const hasOwnWork = (summary.myOpen ?? 0) + (summary.myInProgress ?? 0) + (summary.myOverdue ?? 0) > 0
    setFilter(hasOwnWork ? 'MY' : '')
  }, [summary, filter])

  // Treat null as "All" for query purposes until the smart-default effect runs.
  const activeFilter: FilterValue = filter ?? ''
  const isMyTasks = activeFilter === 'MY'
  const isUnassigned = activeFilter === 'UNASSIGNED'
  const isOverdue = activeFilter === 'OVERDUE'
  const isCompleted = activeFilter === 'COMPLETED'
  const statusFilter = isCompleted ? 'COMPLETED' : undefined

  const allQuery = useTasks({
    page, size: 20,
    search: deferredSearch || undefined,
    status: statusFilter,
    unassigned: isUnassigned || undefined,
    overdue: isOverdue || undefined,
    category: category || undefined,
    parentOnly: true,
    sort: sort || undefined,
  })
  const myQuery = useMyTasks({ page, size: 20 })

  const query = isMyTasks ? myQuery : allQuery
  const tasks = query.data?.data ?? []
  const pagination = query.data?.pagination

  const updateStatus = useUpdateTaskStatus()

  const handleQuickComplete = (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    updateStatus.mutate({ id: taskId, status: 'COMPLETED' }, {
      onSuccess: () => toast.success('Task completed'),
    })
  }

  // "Active" tasks = the headline metric in the page header (open + in-progress + pending).
  // Distinct from the "All" pill, which counts every leaf task regardless of status.
  const activeCount = summary
    ? summary.totalOpen + summary.totalInProgress + summary.totalPending
    : 0
  const allCount = summary?.totalAll ?? 0

  // Permissions still resolving — show a thin shell so we don't flash the deny screen
  // between mount and IAM resolve.
  if (isAllowed === null) {
    return <div className="space-y-6"><div className="h-9 w-64 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="space-y-4">
        <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          ← Back to dashboard
        </Link>
        <div className="rounded-lg border border-dashed p-8 text-center">
          <Shield className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 text-base font-medium">You don't have access to tasks</p>
          <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Tasks permission on your role.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            Coordinate repayments, documents, and follow-ups across your team.
            {summary && (
              <>
                <span className="ml-1">{activeCount} active</span>
                {summary.totalOverdue > 0 && <span className="text-red-600"> · {summary.totalOverdue} overdue</span>}
              </>
            )}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowCreateForm(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-3.5 w-3.5" /> New Task
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {PILLS
          .filter((p) => !p.requiresAction || can('tasks', p.requiresAction))
          .map((opt) => {
            const Icon = opt.icon
            const count = opt.value === '' ? allCount
              : opt.value === 'MY' ? (summary?.myOpen ?? 0) + (summary?.myInProgress ?? 0)
              : opt.value === 'UNASSIGNED' ? summary?.totalUnassigned
              : opt.value === 'OVERDUE' ? summary?.totalOverdue
              : opt.value === 'COMPLETED' ? summary?.totalCompleted
              : 0
            const selected = activeFilter === opt.value
            return (
              <button
                key={opt.value || 'all'}
                onClick={() => { setFilter(opt.value); setPage(0) }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3 w-3" />
                {opt.label} ({count ?? 0})
              </button>
            )
          })}
      </div>

      {/* Search + Filter by Category + Sort */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative flex-1 sm:max-w-sm">
          <label htmlFor="task-search" className="mb-1 block text-xs font-medium text-muted-foreground">Search</label>
          <Search className="absolute left-3 top-1/2 mt-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="task-search"
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            placeholder="Search tasks..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="sm:w-44">
          <label htmlFor="task-category" className="mb-1 block text-xs font-medium text-muted-foreground">Filter by</label>
          <select
            id="task-category"
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(0) }}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {CATEGORY_OPTIONS.map((o) => <option key={o.value || 'all'} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="sm:w-52">
          <label htmlFor="task-sort" className="mb-1 block text-xs font-medium text-muted-foreground">Sort by</label>
          <select
            id="task-sort"
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(0) }}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {SORT_OPTIONS.map((o) => <option key={o.value || 'default'} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Task list */}
      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            {search || filter ? <Search className="h-6 w-6 text-muted-foreground/60" /> : <ListChecks className="h-6 w-6 text-muted-foreground/60" />}
          </div>
          <p className="mt-4 text-base font-medium">{search || filter ? 'No tasks match your filters' : 'No tasks yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{search || filter ? 'Try adjusting your search' : 'Tasks will appear here as they are created or automated'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => {
            const due = daysUntilDue(task.dueDate)
            const statusBadge = STATUS_BADGE[task.status] ?? STATUS_BADGE.OPEN
            const isComplete = task.status === 'COMPLETED' || task.status === 'CANCELLED'
            const categoryLabel = CATEGORY_LABEL[task.category ?? ''] ?? ''

            return (
              <div
                key={task.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/tasks/${task.id}`)}
                onKeyDown={(e) => {
                  // Make rows keyboard-actionable. Enter/Space are the standard activate keys.
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(`/tasks/${task.id}`)
                  }
                }}
                aria-label={`Open task: ${task.title}`}
                className={cn(
                  'group flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isComplete && 'opacity-60'
                )}
              >
                {/* Quick complete — gated on `tasks:Mark Complete`. Completed/cancelled rows
                    show a non-interactive checkmark so the row still reads as "done" without
                    inviting a re-click. */}
                {(canMarkComplete || isComplete) ? (
                  <button
                    onClick={(e) => !isComplete ? handleQuickComplete(task.id, e) : e.stopPropagation()}
                    aria-label={isComplete ? `${task.title} completed` : `Mark ${task.title} complete`}
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                      isComplete
                        ? 'border-green-500 bg-green-500 text-white'
                        : 'border-border text-transparent hover:border-green-500 hover:text-green-500'
                    )}
                    title={isComplete ? 'Completed' : 'Mark complete'}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                  </button>
                ) : (
                  // Spacer keeps row alignment consistent across users with/without the perm.
                  <div className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}

                {/* Priority dot */}
                <div className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_DOT[task.priority])} title={PRIORITY_LABEL[task.priority]} />

                {/* Main info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {/* Truncate-with-tooltip so long titles don't make rows variable-height. */}
                    <p
                      className={cn('text-sm font-medium truncate', isComplete && 'line-through')}
                      title={task.title}
                    >
                      {task.title}
                    </p>
                    {task.automationRuleName && (
                      <span className="shrink-0 flex items-center gap-0.5 rounded bg-violet-100 dark:bg-violet-900/30 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:text-violet-400">
                        <Zap className="h-2.5 w-2.5" /> Auto
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    {categoryLabel && <span>{categoryLabel}</span>}
                    {task.loanCode && <span className="font-mono">{task.loanCode}</span>}
                    {task.assignedToName && <span>· {task.assignedToName}</span>}
                    {task.subTaskCount > 0 && (
                      <span>· {task.completedSubTaskCount}/{task.subTaskCount} sub-tasks</span>
                    )}
                  </div>
                </div>

                {/* Right side: due date + status */}
                <div className="hidden shrink-0 items-center gap-3 sm:flex">
                  {due && !isComplete && (
                    <span className={cn('text-xs font-medium', due.color)}>{due.text}</span>
                  )}
                  {task.dueDate && isComplete && (
                    <span className="text-xs text-muted-foreground">{formatDate(task.dueDate)}</span>
                  )}
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', statusBadge.cls)}>
                    {statusBadge.label}
                  </span>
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

      {/* Create Task Modal — shared with the loan-detail Tasks tab */}
      {showCreateForm && <CreateTaskModal onClose={() => setShowCreateForm(false)} />}
    </div>
  )
}

