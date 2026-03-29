import { useState, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useTasks, useMyTasks, useTaskSummary, useCreateTask, useUpdateTaskStatus } from '@/hooks/useTasks'
import { usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date'
import {
  Plus, CheckCircle2, Search, ListChecks, Circle, Clock, AlertTriangle, Zap,
} from 'lucide-react'
import type { Task, TaskStatus, TaskPriority } from '@/types/task.types'

const STATUS_OPTIONS = [
  { label: 'All', value: '', icon: ListChecks },
  { label: 'My Tasks', value: 'MY' },
  { label: 'Open', value: 'OPEN', icon: Circle },
  { label: 'In Progress', value: 'IN_PROGRESS', icon: Clock },
  { label: 'Overdue', value: 'OVERDUE', icon: AlertTriangle },
  { label: 'Completed', value: 'COMPLETED', icon: CheckCircle2 },
]

const SORT_OPTIONS = [
  { value: 'dueDate,asc', label: 'Due soonest' },
  { value: 'dueDate,desc', label: 'Due latest' },
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'priority,desc', label: 'Highest priority' },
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

export default function TaskListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('dueDate,asc')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const deferredSearch = useDeferredValue(search)

  const { can } = usePermissions()
  const canCreate = can('tasks', 'Create')

  const isMyTasks = filter === 'MY'
  const isOverdue = filter === 'OVERDUE'
  const statusFilter = !filter || isMyTasks || isOverdue ? undefined : filter

  const allQuery = useTasks({
    page, size: 20,
    search: deferredSearch || undefined,
    status: statusFilter,
    parentOnly: true,
    sort,
  })
  const myQuery = useMyTasks({ page, size: 20 })
  const { data: summaryData } = useTaskSummary()

  const query = isMyTasks ? myQuery : allQuery
  const tasks = query.data?.data ?? []
  const pagination = query.data?.pagination
  const summary = summaryData?.data

  const updateStatus = useUpdateTaskStatus()
  const createTask = useCreateTask()

  const handleQuickComplete = (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    updateStatus.mutate({ id: taskId, status: 'COMPLETED' }, {
      onSuccess: () => toast.success('Task completed'),
    })
  }

  const totalCount = summary
    ? summary.totalOpen + summary.totalInProgress + summary.totalPending
    : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            {totalCount} active {totalCount === 1 ? 'task' : 'tasks'}
            {summary?.totalOverdue ? <span className="text-red-600"> · {summary.totalOverdue} overdue</span> : ''}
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
        {STATUS_OPTIONS.map((opt) => {
          const count = opt.value === '' ? totalCount
            : opt.value === 'MY' ? (summary?.myOpen ?? 0) + (summary?.myInProgress ?? 0)
            : opt.value === 'OPEN' ? summary?.totalOpen
            : opt.value === 'IN_PROGRESS' ? summary?.totalInProgress
            : opt.value === 'OVERDUE' ? summary?.totalOverdue
            : opt.value === 'COMPLETED' ? summary?.totalCompleted
            : 0
          return (
            <button
              key={opt.value}
              onClick={() => { setFilter(opt.value); setPage(0) }}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                filter === opt.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label} ({count ?? 0})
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
            placeholder="Search tasks..."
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
                onClick={() => navigate(`/tasks/${task.id}`)}
                className={cn(
                  'group flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30',
                  isComplete && 'opacity-60'
                )}
              >
                {/* Quick complete button */}
                <button
                  onClick={(e) => !isComplete ? handleQuickComplete(task.id, e) : e.stopPropagation()}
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

                {/* Priority dot */}
                <div className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_DOT[task.priority])} title={PRIORITY_LABEL[task.priority]} />

                {/* Main info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className={cn('text-sm font-medium truncate', isComplete && 'line-through')}>{task.title}</p>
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

      {/* Quick Create Modal */}
      {showCreateForm && <QuickCreateTaskModal onClose={() => setShowCreateForm(false)} onCreate={createTask} />}
    </div>
  )
}

function QuickCreateTaskModal({ onClose, onCreate }: { onClose: () => void; onCreate: ReturnType<typeof useCreateTask> }) {
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState('MEDIUM')
  const [category, setCategory] = useState('CUSTOM')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onCreate.mutate(
      { title: title.trim(), dueDate: dueDate || undefined, priority, category },
      { onSuccess: () => { toast.success('Task created'); onClose() } }
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="relative my-16 w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg">
        <h2 className="text-lg font-semibold">New Task</h2>
        <p className="mt-1 text-sm text-muted-foreground">Create a task for your team.</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" autoFocus className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Due date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="CUSTOM">General</option>
              <option value="REPAYMENT">Repayment</option>
              <option value="DOCUMENT">Document</option>
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={!title.trim() || onCreate.isPending} className="flex-1 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {onCreate.isPending ? 'Creating...' : 'Create task'}
            </button>
            <button type="button" onClick={onClose} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}
