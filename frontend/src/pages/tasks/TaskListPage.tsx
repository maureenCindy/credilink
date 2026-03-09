import { useState } from 'react'
import { useTasks, useTaskSummary, useCreateTask, useUpdateTask, useUpdateTaskStatus, useDeleteTask, useClaimTask } from '@/hooks/useTasks'
import { useAuthStore } from '@/stores/auth.store'
import { StatusFilter } from '@/components/common/StatusFilter'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import {
  Plus, Pencil, Trash2, Play, CheckCircle, XCircle,
  CircleDot, Clock, AlertTriangle, ListChecks, Hand,
} from 'lucide-react'
import type { Task, CreateTaskRequest, UpdateTaskRequest } from '@/types/task.types'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Open', value: 'OPEN' },
  { label: 'In Progress', value: 'IN_PROGRESS' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' },
] as const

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
  OPEN: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  CANCELLED: 'bg-muted text-muted-foreground',
}

interface TaskFormData {
  title: string
  description: string
  assignedTo: string
  loanId: string
  dueDate: string
  priority: string
}

const EMPTY_FORM: TaskFormData = {
  title: '', description: '', assignedTo: '', loanId: '', dueDate: '', priority: 'MEDIUM',
}

export default function TaskListPage() {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskFormData>(EMPTY_FORM)

  const user = useAuthStore((s) => s.user)
  const canCreate = user?.role === 'OWNER' || user?.role === 'ADMIN' || user?.role === 'LOAN_OFFICER'
  const canDelete = user?.role === 'OWNER' || user?.role === 'ADMIN'

  const { data, isLoading } = useTasks({ page, size: 20, status: status || undefined })
  const { data: summaryData } = useTaskSummary()
  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((res) => res.data),
  })

  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()

  const tasks = data?.data ?? []
  const pagination = data?.pagination
  const summary = summaryData?.data
  const users = usersData?.data ?? []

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
      assignedTo: task.assignedTo,
      loanId: task.loanId ?? '',
      dueDate: task.dueDate ?? '',
      priority: task.priority,
    })
    setShowForm(true)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = {
      title: form.title,
      description: form.description || undefined,
      assignedTo: form.assignedTo,
      loanId: form.loanId || undefined,
      dueDate: form.dueDate || undefined,
      priority: form.priority,
    }
    if (editingTask) {
      updateTask.mutate({ id: editingTask.id, data: payload as UpdateTaskRequest }, {
        onSuccess: () => setShowForm(false),
      })
    } else {
      createTask.mutate(payload as CreateTaskRequest, {
        onSuccess: () => setShowForm(false),
      })
    }
  }

  function getRowActions(task: Task) {
    const actions: Array<{ label: string; icon: typeof Pencil; onClick: () => void; destructive?: boolean }> = []

    if (canCreate) {
      actions.push({ label: 'Edit', icon: Pencil, onClick: () => openEdit(task) })
    }

    // Claim action for group tasks that are OPEN and not yet claimed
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
    if (canDelete) {
      actions.push({ label: 'Delete', icon: Trash2, onClick: () => deleteTask.mutate(task.id), destructive: true })
    }

    return actions
  }

  const summaryCards = summary ? [
    { label: 'Open', value: summary.totalOpen, icon: CircleDot, color: 'text-blue-600' },
    { label: 'In Progress', value: summary.totalInProgress, icon: Clock, color: 'text-yellow-600' },
    { label: 'Completed', value: summary.totalCompleted, icon: CheckCircle, color: 'text-green-600' },
    { label: 'Overdue', value: summary.totalOverdue, icon: AlertTriangle, color: 'text-red-600' },
    { label: 'My Open', value: summary.myOpen, icon: ListChecks, color: 'text-primary' },
  ] : []

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      {summary && (
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {summaryCards.map((card) => (
            <div key={card.label} className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <card.icon className={`h-5 w-5 ${card.color}`} />
                <span className="text-sm text-muted-foreground">{card.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
              <p className="text-muted-foreground">Manage and track team tasks</p>
            </div>
            {canCreate && (
              <button
                onClick={openCreate}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" />
                Create Task
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <StatusFilter
              value={status}
              onChange={(v) => { setStatus(v); setPage(0) }}
              options={STATUS_OPTIONS}
              className="sm:w-44"
            />
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Loading tasks...</p>
            </div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
              <p className="text-lg font-medium">No tasks found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {status ? 'Try adjusting your filter' : 'Create your first task to get started'}
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-md border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Title</th>
                      <th className="px-4 py-3 text-left font-medium">Assigned To</th>
                      <th className="px-4 py-3 text-left font-medium">Group</th>
                      <th className="px-4 py-3 text-left font-medium">Loan</th>
                      <th className="px-4 py-3 text-left font-medium">Priority</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Due Date</th>
                      <th className="w-12 px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <p className="font-medium">{task.title}</p>
                          {task.description && (
                            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {task.assignedToName ?? '—'}
                          {task.claimedByName && (
                            <span className="ml-1 text-xs text-muted-foreground">(claimed by {task.claimedByName})</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">{task.assignedGroupName ?? '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs">{task.loanCode ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_COLORS[task.priority]}`}>
                            {task.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[task.status]}`}>
                            {task.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {task.dueDate ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <RowActionMenu actions={getRowActions(task)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} total)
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

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg border bg-card p-6 shadow-lg">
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Assign To</label>
                  <select
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    required
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                    ))}
                  </select>
                </div>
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
              <div>
                <label className="text-sm font-medium">Due Date</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
              </div>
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
    </div>
  )
}
