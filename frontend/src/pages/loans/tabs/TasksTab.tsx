import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { tasksApi } from '@/api/tasks.api'
import { queryKeys } from '@/lib/query-keys'
import { usePermissions } from '@/providers/PermissionProvider'
import type { Task, TaskCategory } from '@/types/task.types'
import { cn } from '@/lib/utils'
import { PRIORITY_STYLES } from '@/lib/task-constants'
import { Plus, ClipboardList, ChevronDown, ChevronRight, Search } from 'lucide-react'
import {
  displayState, STATE_STYLES, CATEGORY_LABELS, closureReasonLabel,
  fmtDate, relativeDay,
} from '@/components/tasks/task-display'
import { CreateTaskModal } from '@/components/tasks/CreateTaskModal'

// Filter chip set. State filter mirrors the count pills (overdue / in_progress / open /
// scheduled); category filter (Document / Repayment / Workflow / Custom) gives users the
// "show only operational, hide auto-generated repayment tasks" workflow that's most asked.
type StateFilter = 'all' | 'overdue' | 'in_progress' | 'open' | 'scheduled'
type CategoryFilter = 'all' | TaskCategory

// Hard cap on a single page. Loans with very long terms can have many auto-generated
// repayment tasks; if the total exceeds this we surface a hint rather than silently truncate.
const PAGE_SIZE = 100

interface TasksTabProps {
  loanId: string
}

export function TasksTab({ loanId }: TasksTabProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canCreateTask = can('tasks', 'Create')
  const [showCreate, setShowCreate] = useState(false)
  const [showCompleted, setShowCompleted] = useState(false)
  const [stateFilter, setStateFilter] = useState<StateFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const { data: tasksData, isLoading } = useQuery({
    queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }),
    queryFn: () => tasksApi.getAll({ loanId, parentOnly: true, size: PAGE_SIZE }).then((r) => r.data),
  })
  const tasks = tasksData?.data ?? []
  // Backend pagination metadata — used to warn when a long-running loan has more tasks than
  // we render in a single page. Without this hint, users wouldn't know they're looking at a
  // truncated set.
  const totalElements = tasksData?.pagination?.totalElements ?? tasks.length
  const isTruncated = totalElements > PAGE_SIZE

  const { activeTasks, completedTasks } = useMemo(() => {
    const active: Task[] = []
    const done: Task[] = []
    for (const t of tasks) {
      if (t.status === 'COMPLETED' || t.status === 'CANCELLED') done.push(t)
      else active.push(t)
    }
    return { activeTasks: active, completedTasks: done }
  }, [tasks])

  const counts = useMemo(() => {
    let open = 0, inProgress = 0, scheduled = 0, overdue = 0
    for (const t of activeTasks) {
      const s = displayState(t)
      if (s === 'OVERDUE') overdue++
      else if (s === 'IN_PROGRESS') inProgress++
      else if (s === 'SCHEDULED') scheduled++
      else if (s === 'OPEN') open++
    }
    return { open, inProgress, scheduled, overdue }
  }, [activeTasks])

  // Categories present in the loaded set — driven from data so we don't render a "Workflow"
  // chip for a loan that has none. The chip count stays stable across state-filter changes.
  const categoryCounts = useMemo(() => {
    const c: Record<TaskCategory, number> = { DOCUMENT: 0, REPAYMENT: 0, WORKFLOW: 0, CUSTOM: 0 }
    for (const t of activeTasks) if (t.category) c[t.category] = (c[t.category] ?? 0) + 1
    return c
  }, [activeTasks])

  // Apply state + category + search filters in order. Lower-cased search keeps the input
  // case-insensitive without normalizing on every character. Filters compose: clicking
  // "Overdue" then typing "kyc" narrows to overdue tasks with "kyc" in the title.
  const filteredActive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return activeTasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false
      if (stateFilter !== 'all') {
        const s = displayState(t)
        if (stateFilter === 'overdue' && s !== 'OVERDUE') return false
        if (stateFilter === 'in_progress' && s !== 'IN_PROGRESS') return false
        if (stateFilter === 'open' && s !== 'OPEN') return false
        if (stateFilter === 'scheduled' && s !== 'SCHEDULED') return false
      }
      if (q && !t.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [activeTasks, stateFilter, categoryFilter, searchQuery])

  const hasActiveFilters = stateFilter !== 'all' || categoryFilter !== 'all' || searchQuery.trim() !== ''

  // Visible set: filtered active tasks, plus completed ones when the user has expanded that
  // section. Completed tasks bypass the state filter (the user expanded "completed" because
  // they wanted to see them), but still respect category + search.
  //
  // MUST stay above the `isLoading` early return — otherwise a refetch (e.g. after recording a
  // payment) flips the loading flag, the hook count between renders changes, and React fails
  // with "Rendered more hooks than during the previous render."
  const visibleCompleted = useMemo(() => {
    if (!showCompleted) return []
    const q = searchQuery.trim().toLowerCase()
    return completedTasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false
      if (q && !t.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [showCompleted, completedTasks, categoryFilter, searchQuery])

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-muted/40" />
        ))}
      </div>
    )
  }

  const visibleTasks = [...filteredActive, ...visibleCompleted]
  const matchedCount = filteredActive.length + (showCompleted ? visibleCompleted.length : 0)

  return (
    <div>
      {/* Toolbar row 1 — count pills (now clickable as state filters) on the left, search +
          Add task on the right. Counts read against the unfiltered active set so the pills
          stay stable as the user filters. */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {/* "Active" not "All" — the count excludes completed/cancelled tasks. The other
            chips (overdue/in-progress/open/scheduled) all filter within the active set, so
            this chip's label needs to communicate "all active" to keep the relationship
            consistent. The completed bucket has its own affordance (the "Show completed"
            button or the empty-state reveal). */}
        <CountChip
          label="active"
          count={activeTasks.length}
          active={stateFilter === 'all'}
          onClick={() => setStateFilter('all')}
        />
        {counts.overdue > 0 && (
          <CountChip
            label="overdue"
            count={counts.overdue}
            active={stateFilter === 'overdue'}
            tone="red"
            onClick={() => setStateFilter(stateFilter === 'overdue' ? 'all' : 'overdue')}
          />
        )}
        {counts.inProgress > 0 && (
          <CountChip
            label="in progress"
            count={counts.inProgress}
            active={stateFilter === 'in_progress'}
            tone="amber"
            onClick={() => setStateFilter(stateFilter === 'in_progress' ? 'all' : 'in_progress')}
          />
        )}
        {counts.open > 0 && (
          <CountChip
            label="open"
            count={counts.open}
            active={stateFilter === 'open'}
            tone="blue"
            onClick={() => setStateFilter(stateFilter === 'open' ? 'all' : 'open')}
          />
        )}
        {counts.scheduled > 0 && (
          <CountChip
            label="scheduled"
            count={counts.scheduled}
            active={stateFilter === 'scheduled'}
            tone="slate"
            onClick={() => setStateFilter(stateFilter === 'scheduled' ? 'all' : 'scheduled')}
          />
        )}
        <div className="flex-1" />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks…"
            className="h-8 w-44 rounded-md border bg-background pl-7 pr-3 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        {canCreateTask && (
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-3 w-3" /> Add task
          </button>
        )}
      </div>

      {/* Toolbar row 2 — category filter chips. Only renders categories with at least one
          task so we don't dangle empty "Workflow" chips on loans without that bucket. The
          most-asked workflow this enables: hiding auto-generated REPAYMENT tasks to focus
          on operational work. */}
      {(categoryCounts.DOCUMENT + categoryCounts.REPAYMENT + categoryCounts.WORKFLOW + categoryCounts.CUSTOM) > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Category</span>
          <CategoryChip label="All" active={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')} />
          {(['DOCUMENT', 'REPAYMENT', 'WORKFLOW', 'CUSTOM'] as TaskCategory[]).map((cat) =>
            categoryCounts[cat] > 0 ? (
              <CategoryChip
                key={cat}
                label={`${CATEGORY_LABELS[cat]} · ${categoryCounts[cat]}`}
                active={categoryFilter === cat}
                onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
              />
            ) : null,
          )}
        </div>
      )}

      {showCreate && (
        <CreateTaskModal
          defaultLoanId={loanId}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }) })
          }}
        />
      )}

      {/* Truncation hint — long-running loans (e.g. 5-year terms) can produce more tasks
          than fit in a single page. Surface it so the user knows there's more. Pagination
          control is a v2 add — for now the user can use search/category to narrow the set. */}
      {isTruncated && (
        <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          Showing {tasks.length} of {totalElements} tasks. Use search or category filters to narrow the list.
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed py-12 text-center">
          <ClipboardList className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No tasks for this loan</p>
          {canCreateTask && (
            <button
              onClick={() => setShowCreate(true)}
              className="mt-2 text-xs font-medium text-primary hover:underline"
            >
              Create one
            </button>
          )}
        </div>
      ) : matchedCount === 0 ? (
        // Distinguish "no active tasks but completed ones exist" from "filters matched nothing".
        // The first case happens after recording a payment auto-completes the repayment task —
        // without this branch the user sees "No tasks match the current filters" with no
        // affordance to reveal the completed one (the tab badge says 1 but the list looks empty).
        !hasActiveFilters && filteredActive.length === 0 && completedTasks.length > 0 ? (
          <div className="rounded-xl border border-dashed py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No active tasks. {completedTasks.length} completed task{completedTasks.length !== 1 ? 's' : ''} hidden.
            </p>
            <button
              onClick={() => setShowCompleted(true)}
              className="mt-2 text-xs font-medium text-primary hover:underline"
            >
              Show completed
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed py-10 text-center">
            <p className="text-sm text-muted-foreground">No tasks match the current filters.</p>
            {hasActiveFilters && (
              <button
                onClick={() => { setStateFilter('all'); setCategoryFilter('all'); setSearchQuery('') }}
                className="mt-2 text-xs font-medium text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="border-b bg-muted/40 text-left text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-6 px-3 py-2"></th>
                  <th className="px-2 py-2">Task</th>
                  <th className="px-2 py-2">Category</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Due</th>
                  <th className="px-2 py-2">Assignee</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onOpen={() => navigate(`/tasks/${task.id}`)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {completedTasks.length > 0 && (
            <button
              onClick={() => setShowCompleted((v) => !v)}
              className="flex w-full items-center justify-center gap-1.5 border-t bg-muted/20 px-4 py-2 text-[11.5px] font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
            >
              {showCompleted ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              {showCompleted ? 'Hide' : 'Show'} completed ({completedTasks.length})
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// Clickable count pill used in the Tasks toolbar. Behaves as a toggle on the state filter:
// click to apply, click again to clear. Tone styles the inactive variant; active wins.
function CountChip({
  label, count, active, tone, onClick,
}: {
  label: string
  count: number
  active: boolean
  tone?: 'red' | 'amber' | 'blue' | 'slate'
  onClick: () => void
}) {
  const toneClass =
    tone === 'red' ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' :
    tone === 'amber' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' :
    tone === 'blue' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' :
    tone === 'slate' ? 'bg-slate-100 text-slate-600 dark:bg-slate-900/60 dark:text-slate-400' :
    'bg-muted text-muted-foreground'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors',
        active ? 'ring-2 ring-primary ring-offset-1 ring-offset-background' : '',
        toneClass,
      )}
    >
      {count} {label}
    </button>
  )
}

// Category filter chip. Lighter visual weight than CountChip because it's secondary filter UI.
function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-6 items-center rounded-full border px-2 text-[10.5px] font-medium transition-colors',
        active ? 'border-primary bg-primary/10 text-primary' : 'bg-background hover:bg-muted',
      )}
    >
      {label}
    </button>
  )
}

function TaskRow({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const state = displayState(task)
  const style = STATE_STYLES[state]
  const StateIcon = style.icon
  const isDone = state === 'COMPLETED' || state === 'CANCELLED'
  const dueLabel = relativeDay(task.dueDate)

  return (
    <tr
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        // Make rows keyboard-actionable. Enter and Space are the standard activate keys; the
        // mouse-only `onClick` left this dead for keyboard users before.
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
      aria-label={`Open task: ${task.title}`}
      className={cn(
        'cursor-pointer transition-colors hover:bg-muted/30 focus:outline-none focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        isDone && 'opacity-70',
      )}
    >
      <td className="px-3 py-2.5 align-top">
        <span
          className={cn('inline-block h-2 w-2 shrink-0 rounded-full', PRIORITY_STYLES[task.priority]?.dot)}
          title={`${task.priority.toLowerCase()} priority`}
          aria-label={`${task.priority.toLowerCase()} priority`}
        />
      </td>
      <td className="px-2 py-2.5 align-top max-w-70">
        {/* Truncate long titles with the full text as the tooltip — wrapping unbounded would
            make rows variable-height and the table read as ragged. */}
        <span
          className={cn('block truncate font-medium', isDone && 'line-through')}
          title={task.title}
        >
          {task.title}
        </span>
        {task.subTaskCount > 0 && (
          <p className="mt-0.5 text-[10.5px] text-muted-foreground">
            {task.completedSubTaskCount}/{task.subTaskCount} sub-task{task.subTaskCount !== 1 ? 's' : ''} done
          </p>
        )}
      </td>
      <td className="px-2 py-2.5 align-top">
        {task.category && (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
            {CATEGORY_LABELS[task.category] ?? task.category}
          </span>
        )}
      </td>
      <td className="px-2 py-2.5 align-top">
        <div className="flex flex-col gap-0.5 leading-tight">
          <span className={cn('inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium', style.bg, style.text)}>
            <StateIcon className="h-3 w-3" />
            {style.label}
          </span>
          {isDone && task.closureReason && (
            <span className="text-[10px] text-muted-foreground">
              {closureReasonLabel(task.closureReason)}
            </span>
          )}
        </div>
      </td>
      <td className="px-2 py-2.5 align-top text-[12px]">
        {task.dueDate ? (
          <div className="flex flex-col leading-tight">
            <span>{fmtDate(task.dueDate)}</span>
            {dueLabel && (
              <span className={cn(
                'text-[10.5px] text-muted-foreground',
                state === 'OVERDUE' && 'text-red-600 dark:text-red-400',
              )}>
                {dueLabel}
              </span>
            )}
          </div>
        ) : <span className="text-muted-foreground">—</span>}
      </td>
      <td className="px-2 py-2.5 align-top text-[12px]">
        {task.assignedToName ?? (
          (task.assignedRoles?.length ?? 0) > 0
            ? <span title={task.assignedRoles?.join(', ')}>Role: {task.assignedRoles![0]}{task.assignedRoles!.length > 1 ? ` +${task.assignedRoles!.length - 1}` : ''}</span>
            : <span className="text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  )
}

