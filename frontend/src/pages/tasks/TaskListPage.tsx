import { useState, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTasks, useMyTasks, useTaskSummary, useCreateTask, useUpdateTask, useUpdateTaskStatus, useDeleteTask, useClaimTask, useReassignTask, useBulkReassign } from '@/hooks/useTasks'
import { usePermissions } from '@/providers/PermissionProvider'
import { StatusFilter } from '@/components/common/StatusFilter'
import { SearchInput } from '@/components/common/SearchInput'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import { StatCard, STAT_COLORS } from '@/components/common/StatCard'
import { EmptyState } from '@/components/common/EmptyState'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import {
  Plus, Pencil, Trash2, Play, CheckCircle, XCircle, RotateCcw,
  CircleDot, Clock, AlertTriangle, ListChecks, Hand, Hourglass,
  Filter, ArrowUpDown, Printer, Download, X,
  ListTree, MessageSquare, Eye, Paperclip, Search, UserRoundCog,
} from 'lucide-react'
import type { Task, CreateTaskRequest, UpdateTaskRequest, ReassignTaskRequest } from '@/types/task.types'
import { useQuery } from '@tanstack/react-query'
import { tasksApi } from '@/api/tasks.api'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { queryKeys } from '@/lib/query-keys'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Open', value: 'OPEN' },
  { label: 'In Progress', value: 'IN_PROGRESS' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' },
] as const

const PRIORITY_FILTER_OPTIONS = [
  { label: 'All Priorities', value: '' },
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' },
  { label: 'Urgent', value: 'URGENT' },
] as const

const CATEGORY_FILTER_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Document', value: 'DOCUMENT' },
  { label: 'Repayment', value: 'REPAYMENT' },
  { label: 'Custom', value: 'CUSTOM' },
] as const

const CATEGORY_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Document', value: 'DOCUMENT' },
  { label: 'Repayment', value: 'REPAYMENT' },
  { label: 'Custom', value: 'CUSTOM' },
]

const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' },
  { label: 'Urgent', value: 'URGENT' },
]

const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'bg-muted text-muted-foreground',
  MEDIUM: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  HIGH: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  URGENT: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-400',
  OPEN: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  CANCELLED: 'bg-muted text-muted-foreground',
}

const STATUS_CARD_CONFIG: { key: string; myKey?: string; label: string; icon: typeof CircleDot; color: string; bg: string }[] = [
  { key: 'totalPending', label: 'Pending', icon: Hourglass, ...STAT_COLORS.slate },
  { key: 'totalOpen', myKey: 'myOpen', label: 'Open', icon: CircleDot, ...STAT_COLORS.blue },
  { key: 'totalInProgress', myKey: 'myInProgress', label: 'In Progress', icon: Clock, ...STAT_COLORS.yellow },
  { key: 'totalCompleted', label: 'Completed', icon: CheckCircle, ...STAT_COLORS.emerald },
  { key: 'totalOverdue', myKey: 'myOverdue', label: 'Overdue', icon: AlertTriangle, ...STAT_COLORS.red },
]

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest First' },
  { value: 'createdAt,asc', label: 'Oldest First' },
  { value: 'dueDate,asc', label: 'Due Date (Soonest)' },
  { value: 'dueDate,desc', label: 'Due Date (Latest)' },
  { value: 'priority,desc', label: 'Highest Priority' },
  { value: 'priority,asc', label: 'Lowest Priority' },
]

const FILTER_SECTIONS = [
  {
    key: 'sort',
    label: 'Sort',
    icon: <ArrowUpDown className="h-4 w-4" />,
    type: 'single-select' as const,
    options: SORT_OPTIONS,
  },
]

const DEFAULT_FILTERS: FilterValues = {
  sort: '',
}

type AssignmentType = 'individual' | 'group'

interface TaskFormData {
  title: string
  description: string
  assignmentType: AssignmentType
  assignedTo: string
  assignedGroupId: string
  loanId: string
  dueDate: string
  priority: string
  category: string
  parentTaskId: string
}

const EMPTY_FORM: TaskFormData = {
  title: '', description: '', assignmentType: 'individual', assignedTo: '', assignedGroupId: '', loanId: '', dueDate: '', priority: 'MEDIUM', category: '', parentTaskId: '',
}

function formatDueDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function isOverdue(task: Task): boolean {
  if (!task.dueDate) return false
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false
  return new Date(task.dueDate) < new Date(new Date().toDateString())
}

function isDueSoon(task: Task): boolean {
  if (!task.dueDate) return false
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false
  if (isOverdue(task)) return false
  const dueDate = new Date(task.dueDate)
  const now = new Date(new Date().toDateString())
  const diffMs = dueDate.getTime() - now.getTime()
  const diffDays = diffMs / (1000 * 60 * 60 * 24)
  return diffDays <= 3
}

export default function TaskListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [category, setCategory] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<FilterValues>(DEFAULT_FILTERS)
  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskFormData>(EMPTY_FORM)
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null)
  const [reassigningTask, setReassigningTask] = useState<Task | null>(null)
  const [reassignForm, setReassignForm] = useState<{ assignmentType: AssignmentType; assignedTo: string; assignedGroupId: string }>({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
  const [myTasksOnly, setMyTasksOnly] = useState(false)
  const [showBulkReassign, setShowBulkReassign] = useState(false)
  const [bulkReassignForm, setBulkReassignForm] = useState<{ assignmentType: AssignmentType; assignedTo: string; assignedGroupId: string }>({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
  const deferredSearch = useDeferredValue(search)

  const { can, isOwner, isFieldVisible } = usePermissions()
  const canCreate = can('tasks', 'Create')
  const canDelete = isOwner

  const advancedFilterCount = advancedFilters.sort ? 1 : 0

  const allTasksQuery = useTasks({
    page,
    size: pageSize,
    search: deferredSearch || undefined,
    status: status || undefined,
    priority: priority || undefined,
    category: category || undefined,
    parentOnly: true,
    sort: (advancedFilters.sort as string) || undefined,
  })
  const myTasksQuery = useMyTasks({ page, size: pageSize })

  const data = myTasksOnly ? myTasksQuery.data : allTasksQuery.data
  const isLoading = myTasksOnly ? myTasksQuery.isLoading : allTasksQuery.isLoading
  const isFetching = myTasksOnly ? myTasksQuery.isFetching : allTasksQuery.isFetching

  const { data: summaryData } = useTaskSummary()

  // Lazy-load: only fetch users/groups when a modal is open
  const needsUsers = showForm || !!reassigningTask || showBulkReassign
  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((res) => res.data),
    enabled: needsUsers,
  })
  const { data: parentTasksData } = useQuery({
    queryKey: [...queryKeys.tasks.all, 'parents'],
    queryFn: () => tasksApi.getAll({ parentOnly: true, size: 100 }).then((res) => res.data),
    enabled: showForm && !editingTask,
  })
  const { data: staffGroupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((res) => res.data),
    enabled: needsUsers,
  })

  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()
  const reassignTask = useReassignTask()
  const bulkReassign = useBulkReassign()

  const tasks = data?.data ?? []
  const pagination = data?.pagination
  const summary = summaryData?.data
  const users = usersData?.data ?? []
  const parentTasks = parentTasksData?.data ?? []
  const staffGroups = staffGroupsData?.data ?? []

  const allSelected = tasks.length > 0 && tasks.every((t) => selectedIds.has(t.id))

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(tasks.map((t) => t.id)))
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

  function openCreate() {
    setEditingTask(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(task: Task) {
    setEditingTask(task)
    setForm({
      title: task.title,
      description: task.description ?? '',
      assignmentType: task.assignedGroupId ? 'group' : 'individual',
      assignedTo: task.assignedTo ?? '',
      assignedGroupId: task.assignedGroupId ?? '',
      loanId: task.loanId ?? '',
      dueDate: task.dueDate ?? '',
      priority: task.priority,
      category: task.category ?? '',
      parentTaskId: task.parentTaskId ?? '',
    })
    setShowForm(true)
  }

  function openReassign(task: Task) {
    setReassigningTask(task)
    setReassignForm({
      assignmentType: task.assignedGroupId ? 'group' : 'individual',
      assignedTo: task.assignedTo ?? '',
      assignedGroupId: task.assignedGroupId ?? '',
    })
  }

  function handleReassign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!reassigningTask) return
    const payload: ReassignTaskRequest = {
      assignedTo: reassignForm.assignmentType === 'individual' ? reassignForm.assignedTo || undefined : undefined,
      assignedGroupId: reassignForm.assignmentType === 'group' ? reassignForm.assignedGroupId || undefined : undefined,
    }
    reassignTask.mutate({ id: reassigningTask.id, data: payload }, {
      onSuccess: () => setReassigningTask(null),
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const payload = {
      title: form.title,
      description: form.description || undefined,
      assignedTo: form.assignmentType === 'individual' ? form.assignedTo || undefined : undefined,
      assignedGroupId: form.assignmentType === 'group' ? form.assignedGroupId || undefined : undefined,
      loanId: form.loanId || undefined,
      dueDate: form.dueDate || undefined,
      priority: form.priority,
    }
    if (editingTask) {
      const updatePayload = { ...payload, category: form.category || undefined }
      updateTask.mutate({ id: editingTask.id, data: updatePayload as UpdateTaskRequest }, {
        onSuccess: () => setShowForm(false),
      })
    } else {
      const createPayload = {
        ...payload,
        category: form.category || undefined,
        parentTaskId: form.parentTaskId || undefined,
      }
      createTask.mutate(createPayload as CreateTaskRequest, {
        onSuccess: () => setShowForm(false),
      })
    }
  }

  function getRowActions(task: Task) {
    const actions: Array<{ label: string; icon: typeof Pencil; onClick: () => void; destructive?: boolean }> = []

    actions.push({ label: 'View', icon: Eye, onClick: () => navigate(`/tasks/${task.id}`) })

    if (canCreate) {
      actions.push({ label: 'Edit', icon: Pencil, onClick: () => openEdit(task) })
    }

    if (canCreate && task.status !== 'COMPLETED' && task.status !== 'CANCELLED') {
      actions.push({ label: 'Reassign', icon: UserRoundCog, onClick: () => openReassign(task) })
    }

    if (task.assignedGroupId && task.status === 'OPEN' && !task.claimedBy) {
      actions.push({ label: 'Claim', icon: Hand, onClick: () => claimTask.mutate(task.id) })
    }

    if (task.status === 'OPEN') {
      actions.push({ label: 'Start', icon: Play, onClick: () => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' }) })
    }
    if (task.status === 'IN_PROGRESS') {
      actions.push({ label: 'Complete', icon: CheckCircle, onClick: () => updateStatus.mutate({ id: task.id, status: 'COMPLETED' }) })
    }
    if (task.status !== 'CANCELLED' && task.status !== 'COMPLETED') {
      actions.push({ label: 'Cancel', icon: XCircle, onClick: () => updateStatus.mutate({ id: task.id, status: 'CANCELLED' }), destructive: true })
    }
    if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
      actions.push({ label: 'Reopen', icon: RotateCcw, onClick: () => updateStatus.mutate({ id: task.id, status: 'OPEN' }) })
    }
    if (canDelete) {
      actions.push({ label: 'Delete', icon: Trash2, onClick: () => deleteTask.mutate(task.id), destructive: true })
    }

    return actions
  }

  function handleBulkComplete() {
    selectedIds.forEach((id) => updateStatus.mutate({ id, status: 'COMPLETED' }))
    setSelectedIds(new Set())
  }

  function handleBulkCancel() {
    selectedIds.forEach((id) => updateStatus.mutate({ id, status: 'CANCELLED' }))
    setSelectedIds(new Set())
  }

  function handleBulkReassignSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    bulkReassign.mutate({
      taskIds: [...selectedIds],
      assignedTo: bulkReassignForm.assignmentType === 'individual' ? bulkReassignForm.assignedTo || undefined : undefined,
      assignedGroupId: bulkReassignForm.assignmentType === 'group' ? bulkReassignForm.assignedGroupId || undefined : undefined,
    }, {
      onSuccess: () => {
        setShowBulkReassign(false)
        setSelectedIds(new Set())
        setBulkReassignForm({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
      },
    })
  }

  async function handleExportCsv() {
    try {
      const res = await tasksApi.exportCsv({
        status: status || undefined,
        priority: priority || undefined,
        category: category || undefined,
        search: deferredSearch || undefined,
      })
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.setAttribute('download', 'tasks-export.csv')
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch { /* silently fail */ }
  }

  const bulkActions = [
    { icon: CheckCircle, label: 'Complete', onClick: handleBulkComplete },
    { icon: XCircle, label: 'Cancel', onClick: handleBulkCancel },
    { icon: UserRoundCog, label: 'Reassign', onClick: () => setShowBulkReassign(true) },
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    { icon: Download, label: 'Export CSV', onClick: handleExportCsv },
  ]

  const hasFilters = !!(search || status || priority || category)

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

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground">Manage and track team tasks</p>
        </div>
        {canCreate && (
          <button
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create Task
          </button>
        )}
      </div>

      {/* Status Count Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {STATUS_CARD_CONFIG.map(({ key, myKey, label, icon, color, bg }) => {
            const s = summary as unknown as Record<string, number>
            const myCount = myKey ? s[myKey] ?? 0 : undefined
            return (
              <StatCard
                key={key}
                label={label}
                icon={icon}
                color={color}
                bg={bg}
                value={s[key] ?? 0}
                subtitle={myCount !== undefined ? `${myCount} assigned to you` : undefined}
              />
            )
          })}
        </div>
      )}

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
            <StatusFilter
              value={priority}
              onChange={(v) => { setPriority(v); setPage(0) }}
              options={PRIORITY_FILTER_OPTIONS}
              className="sm:w-40"
            />
            <StatusFilter
              value={category}
              onChange={(v) => { setCategory(v); setPage(0) }}
              options={CATEGORY_FILTER_OPTIONS}
              className="sm:w-40"
            />
            <SearchInput
              value={search}
              onChange={(v) => { setSearch(v); setPage(0) }}
              placeholder="Search by title..."
              className="sm:max-w-sm"
            />
            <button
              onClick={() => { setMyTasksOnly(!myTasksOnly); setPage(0) }}
              className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium whitespace-nowrap ${myTasksOnly ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
            >
              {myTasksOnly ? 'My Tasks' : 'All Tasks'}
            </button>
            <button
              onClick={() => setShowAdvancedFilter(true)}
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
            <TableSkeleton columns={7} rows={8} standalone />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={hasFilters ? Search : ListChecks}
              title={hasFilters ? 'No tasks match your filters' : 'No tasks yet'}
              description={hasFilters
                ? 'Try adjusting your search or filter criteria'
                : 'Create your first task to get started'}
              action={!hasFilters && canCreate ? (
                <button
                  onClick={openCreate}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4" />
                  Create Task
                </button>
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
                      <th className="px-4 py-3 text-left font-medium">Title</th>
                      <th className="px-4 py-3 text-left font-medium">Assigned To</th>
                      {isFieldVisible('tasks', 'priority') && <th className="px-4 py-3 text-left font-medium">Priority</th>}
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Due Date</th>
                      <th className="w-12 px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <>
                        <tr
                          key={task.id}
                          className={`border-b last:border-0 hover:bg-muted/30 cursor-pointer ${
                            selectedIds.has(task.id) ? 'bg-muted/20' : ''
                          }`}
                          onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                        >
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(task.id)}
                              onChange={() => toggleOne(task.id)}
                              className="h-4 w-4 rounded border-input"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div>
                                <p className="font-medium">{task.title}</p>
                                {isFieldVisible('tasks', 'description') && task.description && (
                                  <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                                )}
                              </div>
                              {task.subTaskCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  <ListTree className="h-3 w-3" />
                                  {task.completedSubTaskCount}/{task.subTaskCount}
                                </span>
                              )}
                              {task.commentCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  <MessageSquare className="h-3 w-3" />
                                  {task.commentCount}
                                </span>
                              )}
                              {task.attachmentCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  <Paperclip className="h-3 w-3" />
                                  {task.attachmentCount}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {task.assignedGroupName ? (
                              <div>
                                <span className="text-xs text-muted-foreground">Group:</span>{' '}
                                <span>{task.assignedGroupName}</span>
                                {task.claimedByName && (
                                  <span className="ml-1 text-xs text-muted-foreground">(claimed by {task.claimedByName})</span>
                                )}
                              </div>
                            ) : (
                              <span>{task.assignedToName ?? '—'}</span>
                            )}
                          </td>
                          {isFieldVisible('tasks', 'priority') && (
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_COLORS[task.priority]}`}>
                                {task.priority}
                              </span>
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[task.status]}`}>
                              {task.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className={`px-4 py-3 tabular-nums ${isOverdue(task) ? 'font-medium text-red-600 dark:text-red-400' : isDueSoon(task) ? 'font-medium text-amber-600 dark:text-amber-400' : ''}`}>
                            <span className="inline-flex items-center gap-1">
                              {isOverdue(task) && <AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
                              {isDueSoon(task) && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                              {formatDueDate(task.dueDate)}
                            </span>
                          </td>
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <RowActionMenu actions={getRowActions(task)} />
                          </td>
                        </tr>
                        {expandedTaskId === task.id && (
                          <tr key={`${task.id}-detail`}>
                            <td colSpan={7}>
                              <TaskDetailPanel task={task} />
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && (
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-3">
                    <p className="text-sm text-muted-foreground">
                      Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} total)
                    </p>
                    {isFetching && (
                      <span className="text-xs text-muted-foreground animate-pulse">Loading...</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label className="text-sm text-muted-foreground">Rows</label>
                      <select
                        value={pageSize}
                        onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
                        className="h-9 rounded-md border bg-background px-2 text-sm"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </div>
                    {pagination.totalPages > 1 && (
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
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false) }}
        >
          <div className="relative w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-lg border bg-card p-6 shadow-lg">
            <button
              onClick={() => setShowForm(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">{editingTask ? 'Edit Task' : 'Create Task'}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium">Title</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Task title"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Optional description..."
                />
              </div>
              <div>
                <label className="text-sm font-medium">Assign To</label>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, assignmentType: 'individual', assignedGroupId: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, assignmentType: 'group', assignedTo: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Group
                  </button>
                </div>
                {form.assignmentType === 'individual' ? (
                  <select
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={form.assignedGroupId}
                    onChange={(e) => setForm({ ...form, assignedGroupId: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select group...</option>
                    {staffGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    required
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    {PRIORITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Due Date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    {CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              {!editingTask && (
                <div>
                  <label className="text-sm font-medium">Parent Task</label>
                  <select
                    value={form.parentTaskId}
                    onChange={(e) => setForm({ ...form, parentTaskId: e.target.value })}
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">None (top-level task)</option>
                    {parentTasks.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Optionally nest this task under an existing parent task
                  </p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTask.isPending || updateTask.isPending}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {editingTask ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Reassign Modal */}
      {showBulkReassign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setShowBulkReassign(false) }}
        >
          <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-lg border bg-card p-6 shadow-lg">
            <button
              onClick={() => setShowBulkReassign(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">Bulk Reassign</h2>
            <p className="mt-1 text-sm text-muted-foreground">Reassign {selectedIds.size} task(s)</p>
            <form onSubmit={handleBulkReassignSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium">Assign To</label>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkReassignForm({ ...bulkReassignForm, assignmentType: 'individual', assignedGroupId: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${bulkReassignForm.assignmentType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkReassignForm({ ...bulkReassignForm, assignmentType: 'group', assignedTo: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${bulkReassignForm.assignmentType === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Group
                  </button>
                </div>
                {bulkReassignForm.assignmentType === 'individual' ? (
                  <select
                    value={bulkReassignForm.assignedTo}
                    onChange={(e) => setBulkReassignForm({ ...bulkReassignForm, assignedTo: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={bulkReassignForm.assignedGroupId}
                    onChange={(e) => setBulkReassignForm({ ...bulkReassignForm, assignedGroupId: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select group...</option>
                    {staffGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkReassign(false)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkReassign.isPending}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Reassign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reassign Modal */}
      {reassigningTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setReassigningTask(null) }}
        >
          <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-lg border bg-card p-6 shadow-lg">
            <button
              onClick={() => setReassigningTask(null)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">Reassign Task</h2>
            <p className="mt-1 text-sm text-muted-foreground">Reassign "{reassigningTask.title}"</p>
            <form onSubmit={handleReassign} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium">Assign To</label>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReassignForm({ ...reassignForm, assignmentType: 'individual', assignedGroupId: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${reassignForm.assignmentType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setReassignForm({ ...reassignForm, assignmentType: 'group', assignedTo: '' })}
                    className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${reassignForm.assignmentType === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    Group
                  </button>
                </div>
                {reassignForm.assignmentType === 'individual' ? (
                  <select
                    value={reassignForm.assignedTo}
                    onChange={(e) => setReassignForm({ ...reassignForm, assignedTo: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={reassignForm.assignedGroupId}
                    onChange={(e) => setReassignForm({ ...reassignForm, assignedGroupId: e.target.value })}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select group...</option>
                    {staffGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                )}
                {reassignForm.assignmentType === 'group' && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Any member of this group can claim the task
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReassigningTask(null)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reassignTask.isPending}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Reassign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
