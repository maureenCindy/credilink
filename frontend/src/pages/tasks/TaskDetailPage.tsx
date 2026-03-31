import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { useTask, useSubTasks, useCreateTask, useUpdateTask, useUpdateTaskStatus, useDeleteTask, useClaimTask, useReassignTask, useTaskReminders, useAddReminder, useDeleteReminder, useTaskActivity } from '@/hooks/useTasks'
import { useRepayments } from '@/hooks/useLoans'
import { loansApi } from '@/api/loans.api'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { usePermissions } from '@/providers/PermissionProvider'
import { queryKeys } from '@/lib/query-keys'
import { TaskCommentThread } from '@/components/tasks/TaskCommentThread'
import { TaskAttachments } from '@/components/tasks/TaskAttachments'
import { PaymentInstructions } from '@/components/tasks/PaymentInstructions'
import { RecordRepaymentModal } from '@/pages/loans/tabs/RecordRepaymentModal'
import { cn } from '@/lib/utils'
import { paymentsApi } from '@/api/payments.api'
import { formatCurrency } from '@/lib/format'
import { formatDate, formatDateTime } from '@/lib/date'
import {
  ChevronLeft, Play, CheckCircle2, XCircle, Trash2, Hand, RotateCcw, Pencil,
  User, Users, Calendar, Flag, ListTree, MessageSquare, Link as LinkIcon, Paperclip, Banknote, CreditCard,
  Receipt, FileText, Download, UserRoundCog, Plus, Bell, AlertTriangle, Activity,
} from 'lucide-react'
import type { Task, ReassignTaskRequest, CreateTaskRequest } from '@/types/task.types'
import { STATUS_STYLES, PRIORITY_STYLES } from '@/lib/task-constants'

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

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { can, isFieldVisible } = usePermissions()
  const canCreate = can('tasks', 'Create')
  const canEdit = can('tasks', 'Edit')
  const canStart = can('tasks', 'Start')
  const canClaim = can('tasks', 'Claim')
  const canComplete = can('tasks', 'Complete')
  const canCancel = can('tasks', 'Cancel')
  const canReassign = can('tasks', 'Reassign')
  const canDelete = can('tasks', 'Delete')

  const { data: taskData, isLoading } = useTask(id!)
  const task = taskData?.data
  const { data: subTasksData } = useSubTasks(task?.subTaskCount ? id! : '')
  const subTasks = subTasksData?.data ?? []

  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()
  const reassignTask = useReassignTask()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const [editingTask, setEditingTask] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [recordPaymentTask, setRecordPaymentTask] = useState<Task | null>(null)
  const [reassigningTask, setReassigningTask] = useState<Task | null>(null)
  const [reassignTab, setReassignTab] = useState<'individual' | 'group'>('individual')
  const [reassignValue, setReassignValue] = useState('')

  // Sub-task creation
  const [showSubTaskForm, setShowSubTaskForm] = useState(false)
  const [subTaskForm, setSubTaskForm] = useState({ title: '', assignedTo: '', dueDate: '', priority: 'MEDIUM' })

  // Reminders
  const { data: remindersData } = useTaskReminders(id!)
  const reminders = remindersData?.data ?? []
  const addReminder = useAddReminder()
  const deleteReminder = useDeleteReminder()
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [reminderForm, setReminderForm] = useState({ scheduledAt: '', channel: 'IN_APP' })

  // Activity
  const [activityPage, setActivityPage] = useState(0)
  const { data: activityData } = useTaskActivity(id!, { page: activityPage, size: 10 })

  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
    enabled: !!reassigningTask,
  })
  const { data: staffGroupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((r) => r.data),
    enabled: !!reassigningTask,
  })
  const allUsers = usersData?.data ?? []
  const allGroups = staffGroupsData?.data ?? []

  function openReassign(t: Task) {
    setReassigningTask(t)
    setReassignTab(t.assignedGroupId ? 'group' : 'individual')
    setReassignValue(t.assignedGroupId ?? t.assignedTo ?? '')
  }

  function handleReassignSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!reassigningTask || !reassignValue) return
    const payload: ReassignTaskRequest = {
      assignedTo: reassignTab === 'individual' ? reassignValue : undefined,
      assignedGroupId: reassignTab === 'group' ? reassignValue : undefined,
    }
    reassignTask.mutate({ id: reassigningTask.id, data: payload }, {
      onSuccess: () => setReassigningTask(null),
    })
  }

  // Fetch loan data for repayment tasks/sub-tasks
  const isRepaymentTask = task?.category === 'REPAYMENT'
  const hasRepaymentSubs = subTasks.some((s) => s.category === 'REPAYMENT')
  const needsLoanData = isRepaymentTask || hasRepaymentSubs
  const loanId = task?.loanId ?? subTasks.find((s) => s.loanId)?.loanId
  const { data: loanData } = useQuery({
    queryKey: queryKeys.loans.detail(loanId!),
    queryFn: () => loansApi.getById(loanId!).then((r) => r.data),
    enabled: !!loanId && needsLoanData,
  })
  const { data: repaymentsData } = useRepayments(needsLoanData && loanId ? loanId : '')
  const loan = loanData?.data
  const repaymentSchedule = repaymentsData?.data ?? []

  // Fetch payments for this repayment task
  const matchingEntry = isRepaymentTask && task?.dueDate
    ? repaymentSchedule.find((e) => e.dueDate?.slice(0, 10) === task.dueDate?.slice(0, 10))
    : null
  const { data: loanPaymentsData } = useQuery({
    queryKey: [...queryKeys.payments.all, 'loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId!).then((r) => r.data),
    enabled: !!loanId && isRepaymentTask,
  })
  const taskPayments = (loanPaymentsData?.data ?? []).filter(
    (p) => matchingEntry && p.repaymentScheduleId === matchingEntry.id,
  )

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    )
  }

  if (!task) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-lg font-medium">Task not found</p>
        <Link to="/tasks" className="mt-2 text-sm text-primary hover:underline">Back to tasks</Link>
      </div>
    )
  }

  const style = STATUS_STYLES[task.status] ?? STATUS_STYLES.OPEN
  const priority = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.MEDIUM
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'
  const showStart = canStart && task.status === 'OPEN'
  const showComplete = canComplete && task.status === 'IN_PROGRESS'
  const showClaim = canClaim && (!task.assignedTo || task.assignedTo === '') && (task.status === 'OPEN' || task.status === 'PENDING')

  return (
    <div className="space-y-6">
      {/* Back link */}
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Back
      </button>

      {/* Header */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {editingTask ? (
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-xl font-bold tracking-tight bg-transparent border-b border-primary outline-none w-full"
                  autoFocus
                />
              ) : (
                <h1 className="text-xl font-bold tracking-tight">{task.title}</h1>
              )}
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', style.bg, style.text)}>
                {style.label}
              </span>
              {task.category && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">
                  {task.category}
                </span>
              )}
              {task.automationRuleName && (
                <Link
                  to="/portfolio-settings"
                  className="flex items-center gap-1 rounded-full bg-violet-100 dark:bg-violet-900/30 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:text-violet-400 hover:bg-violet-200 dark:hover:bg-violet-900/50 transition-colors"
                  title="Created by automation rule — click to view Task Rules settings"
                  onClick={(e) => e.stopPropagation()}
                >
                  <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 24 24"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                  {task.automationRuleName}
                </Link>
              )}
            </div>
            {isFieldVisible('tasks', 'description') && (editingTask || task.description) && (
              editingTask ? (
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Task description (optional)"
                />
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">{task.description}</p>
              )
            )}
          </div>

          {/* Status actions — each gated by permission + status */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Edit toggle */}
            {canEdit && !isDone && !editingTask && (
              <button
                onClick={() => { setEditTitle(task.title); setEditDescription(task.description ?? ''); setEditingTask(true) }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              >
                <Pencil className="h-4 w-4" /> Edit
              </button>
            )}
            {editingTask && (
              <>
                <button
                  onClick={() => {
                    updateTask.mutate({ id: task.id, data: { title: editTitle, description: editDescription || undefined } as any })
                    setEditingTask(false)
                  }}
                  disabled={!editTitle.trim() || updateTask.isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {updateTask.isPending ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => setEditingTask(false)}
                  className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
              </>
            )}
            {showClaim && (
              <button
                onClick={() => claimTask.mutate(task.id)}
                disabled={claimTask.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              >
                <Hand className="h-4 w-4" /> Claim
              </button>
            )}
            {showStart && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Play className="h-4 w-4" /> Start
              </button>
            )}
            {showComplete && isRepaymentTask && loan && can('repayments', 'Record Payment') && (
              <button
                onClick={() => setRecordPaymentTask(task)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-emerald-200 px-3 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
              >
                <CreditCard className="h-4 w-4" /> Record Payment
              </button>
            )}
            {showComplete && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Complete
              </button>
            )}
            {!isDone && canReassign && (
              <button
                onClick={() => openReassign(task)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              >
                <UserRoundCog className="h-4 w-4" /> Reassign
              </button>
            )}
            {!isDone && canCancel && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'CANCELLED' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              >
                <XCircle className="h-4 w-4" /> Cancel
              </button>
            )}
            {isDone && canStart && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'OPEN' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              >
                <RotateCcw className="h-4 w-4" /> Reopen
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => {
                  deleteTask.mutate(task.id, { onSuccess: () => navigate('/tasks') })
                }}
                disabled={deleteTask.isPending}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                title="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Details grid */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailItem
            icon={<User className="h-4 w-4" />}
            label="Assigned To"
            value={task.assignedToName ?? '—'}
          />
          {isFieldVisible('tasks', 'assignedByName') && (
            <DetailItem
              icon={<User className="h-4 w-4" />}
              label="Assigned By"
              value={task.assignedByName ?? '—'}
            />
          )}
          <DetailItem
            icon={<Calendar className="h-4 w-4" />}
            label="Due Date"
            value={
              <span className="inline-flex items-center gap-1">
                {isOverdue(task) && <AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
                {isDueSoon(task) && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                {formatDate(task.dueDate)}
              </span>
            }
            valueClassName={isOverdue(task) ? 'font-medium text-red-600' : isDueSoon(task) ? 'font-medium text-amber-600' : undefined}
          />
          {isFieldVisible('tasks', 'priority') && (
            <DetailItem
              icon={<Flag className="h-4 w-4" />}
              label="Priority"
              value={
                <span className="flex items-center gap-1.5">
                  <span className={cn('h-2 w-2 rounded-full', priority.dot)} />
                  {priority.label}
                </span>
              }
            />
          )}
          {task.loanCode && (
            <DetailItem
              icon={<LinkIcon className="h-4 w-4" />}
              label="Loan"
              value={
                <Link to={`/loans/${task.loanId}`} className="text-primary hover:underline">
                  {task.loanCode}
                </Link>
              }
            />
          )}
          {task.assignedGroupName && (
            <DetailItem
              icon={<User className="h-4 w-4" />}
              label="Group"
              value={task.assignedGroupName}
            />
          )}
          {task.claimedByName && (
            <DetailItem
              icon={<Hand className="h-4 w-4" />}
              label="Claimed By"
              value={`${task.claimedByName} (${formatDateTime(task.claimedAt)})`}
            />
          )}
          {task.completedAt && (
            <DetailItem
              icon={<CheckCircle2 className="h-4 w-4" />}
              label="Completed At"
              value={formatDateTime(task.completedAt)}
            />
          )}
          <DetailItem
            icon={<Calendar className="h-4 w-4" />}
            label="Created"
            value={formatDateTime(task.createdAt)}
          />
        </div>
      </div>

      {/* Sub-tasks */}
      {!task.parentTaskId && (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ListTree className="h-4 w-4" />
              Sub-tasks ({task.subTaskCount})
            </h2>
            {canCreate && (
              <button
                onClick={() => setShowSubTaskForm(!showSubTaskForm)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Sub-task
              </button>
            )}
          </div>
          {task.subTaskCount > 0 && (
            <div className="mt-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{task.completedSubTaskCount}/{task.subTaskCount} completed</span>
                <span className="text-muted-foreground">
                  ({Math.round((task.completedSubTaskCount / task.subTaskCount) * 100)}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.round((task.completedSubTaskCount / task.subTaskCount) * 100)}%` }}
                />
              </div>
            </div>
          )}
          {showSubTaskForm && (
            <form
              className="mt-4 space-y-3 rounded-lg border bg-muted/30 p-4"
              onSubmit={(e) => {
                e.preventDefault()
                if (!subTaskForm.title.trim()) return
                const payload: CreateTaskRequest = {
                  title: subTaskForm.title,
                  assignedTo: subTaskForm.assignedTo || task.assignedTo || undefined,
                  dueDate: subTaskForm.dueDate || undefined,
                  priority: subTaskForm.priority,
                  parentTaskId: task.id,
                }
                createTask.mutate(payload, {
                  onSuccess: () => {
                    setShowSubTaskForm(false)
                    setSubTaskForm({ title: '', assignedTo: '', dueDate: '', priority: 'MEDIUM' })
                  },
                })
              }}
            >
              <input
                value={subTaskForm.title}
                onChange={(e) => setSubTaskForm({ ...subTaskForm, title: e.target.value })}
                placeholder="Sub-task title"
                required
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                autoFocus
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={subTaskForm.assignedTo}
                  onChange={(e) => setSubTaskForm({ ...subTaskForm, assignedTo: e.target.value })}
                  className="rounded-md border bg-background px-2 py-1.5 text-xs"
                >
                  <option value="">Same assignee</option>
                  {allUsers.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={subTaskForm.dueDate}
                  onChange={(e) => setSubTaskForm({ ...subTaskForm, dueDate: e.target.value })}
                  className="rounded-md border bg-background px-2 py-1.5 text-xs"
                />
                <select
                  value={subTaskForm.priority}
                  onChange={(e) => setSubTaskForm({ ...subTaskForm, priority: e.target.value })}
                  className="rounded-md border bg-background px-2 py-1.5 text-xs"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowSubTaskForm(false)} className="h-8 rounded-md border px-3 text-xs font-medium hover:bg-muted">Cancel</button>
                <button type="submit" disabled={createTask.isPending} className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {createTask.isPending ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          )}
          {task.subTaskCount > 0 && (
            <div className="mt-4 space-y-2">
              {subTasks.map((sub) => (
                <SubTaskRow
                  key={sub.id}
                  task={sub}
                  updateStatus={updateStatus}
                  hasLoan={!!loan}
                  onRecordPayment={() => setRecordPaymentTask(sub)}
                  canReassign={canCreate}
                  onReassign={() => openReassign(sub)}
                />
              ))}
            </div>
          )}
          {task.subTaskCount === 0 && !showSubTaskForm && (
            <div className="mt-4 rounded-lg border border-dashed py-8 text-center">
              <ListTree className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No sub-tasks yet</p>
            </div>
          )}
        </div>
      )}

      {/* Payment Instructions (repayment tasks only) */}
      {task.paymentInstructions && (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Banknote className="h-4 w-4" />
            Payment Instructions
          </h2>
          <div className="mt-4">
            <PaymentInstructions data={task.paymentInstructions} />
          </div>
        </div>
      )}

      {/* Payment History (repayment tasks) */}
      {isRepaymentTask && loanId && loan && (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Receipt className="h-4 w-4" />
            Payment History ({taskPayments.length})
          </h2>
          {taskPayments.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed py-10 text-center">
              <Receipt className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
            </div>
          ) : (
            <>
              <div className="mt-4 mb-4 grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-card px-4 py-3">
                  <p className="text-[11px] text-muted-foreground">Total recorded</p>
                  <p className="mt-0.5 text-[14px] font-semibold tabular-nums">
                    {formatCurrency(taskPayments.reduce((s, p) => s + Number(p.amount), 0), loan.currency)}
                  </p>
                </div>
                <div className="rounded-lg border bg-card px-4 py-3">
                  <p className="text-[11px] text-muted-foreground">Approved</p>
                  <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(
                      taskPayments.filter((p) => p.status === 'VERIFIED').reduce((s, p) => s + Number(p.amount), 0),
                      loan.currency,
                    )}
                  </p>
                </div>
                <div className="rounded-lg border bg-card px-4 py-3">
                  <p className="text-[11px] text-muted-foreground">Pending</p>
                  <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {taskPayments.filter((p) => p.status === 'PENDING_VERIFICATION').length}
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b bg-muted">
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Payment date</th>
                      <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Method</th>
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Txn reference</th>
                      <th className="px-3.5 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Proof</th>
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Recorded by</th>
                      <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Date recorded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {taskPayments.map((payment) => (
                      <tr key={payment.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-3.5 py-2.5">{formatDate(payment.paymentDate)}</td>
                        <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                          {formatCurrency(Number(payment.amount), loan.currency)}
                        </td>
                        <td className="px-3.5 py-2.5 text-muted-foreground">
                          {payment.paymentMethod
                            ? ({ BANK_TRANSFER: 'Bank Transfer', MOBILE_MONEY: 'Mobile Money', CASH: 'Cash', OTHER: 'Other' }[payment.paymentMethod] ?? payment.paymentMethod)
                            : '—'}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {payment.paymentReference
                            ? <span className="font-mono text-[11.5px]">{payment.paymentReference}</span>
                            : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          {payment.proofOfPaymentPath ? (
                            <button
                              onClick={async () => {
                                try {
                                  const res = await paymentsApi.downloadProof(payment.id)
                                  const cd = res.headers['content-disposition']
                                  const fn = cd ? cd.split('filename=')[1]?.replace(/"/g, '') ?? 'proof' : 'proof'
                                  const url = window.URL.createObjectURL(new Blob([res.data]))
                                  const a = document.createElement('a')
                                  a.href = url
                                  a.setAttribute('download', fn)
                                  document.body.appendChild(a)
                                  a.click()
                                  a.remove()
                                  window.URL.revokeObjectURL(url)
                                } catch {
                                  toast.error('Failed to download proof')
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                              title="Download proof"
                            >
                              <FileText className="h-3 w-3" />
                              <Download className="h-3 w-3" />
                            </button>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={cn(
                              'inline-block rounded-full px-2 py-px text-[10px] font-medium',
                              payment.status === 'VERIFIED' && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
                              payment.status === 'PENDING_VERIFICATION' && 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
                              payment.status === 'DISPUTED' && 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
                            )}
                          >
                            {payment.status === 'PENDING_VERIFICATION' ? 'Pending' : payment.status === 'VERIFIED' ? 'Approved' : 'Rejected'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-muted-foreground">{payment.recordedByName ?? '—'}</td>
                        <td className="px-3.5 py-2.5 text-muted-foreground">{formatDateTime(payment.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Attachments */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Paperclip className="h-4 w-4" />
          Attachments ({task.attachmentCount})
        </h2>
        <div className="mt-4">
          <TaskAttachments taskId={task.id} />
        </div>
      </div>

      {/* Comments */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <MessageSquare className="h-4 w-4" />
          Comments ({task.commentCount})
        </h2>
        <div className="mt-4">
          <TaskCommentThread taskId={task.id} />
        </div>
      </div>

      {/* Reminders */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="h-4 w-4" />
            Reminders ({reminders.length})
          </h2>
          {canCreate && (
            <button
              onClick={() => setShowReminderForm(!showReminderForm)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Reminder
            </button>
          )}
        </div>
        {showReminderForm && (
          <form
            className="mt-4 flex items-end gap-2 rounded-lg border bg-muted/30 p-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!reminderForm.scheduledAt) return
              const scheduledInstant = new Date(reminderForm.scheduledAt).toISOString()
              addReminder.mutate({ taskId: task.id, data: { scheduledAt: scheduledInstant, channel: reminderForm.channel } }, {
                onSuccess: () => {
                  setShowReminderForm(false)
                  setReminderForm({ scheduledAt: '', channel: 'IN_APP' })
                },
              })
            }}
          >
            <div className="flex-1">
              <label className="text-xs font-medium">Date & Time</label>
              <input
                type="datetime-local"
                value={reminderForm.scheduledAt}
                onChange={(e) => setReminderForm({ ...reminderForm, scheduledAt: e.target.value })}
                required
                className="mt-1 w-full rounded-md border bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Channel</label>
              <select
                value={reminderForm.channel}
                onChange={(e) => setReminderForm({ ...reminderForm, channel: e.target.value })}
                className="mt-1 w-full rounded-md border bg-background px-3 py-1.5 text-sm"
              >
                <option value="IN_APP">In-App</option>
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={addReminder.isPending}
              className="h-9 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowReminderForm(false)}
              className="h-9 rounded-md border px-3 text-xs font-medium hover:bg-muted"
            >
              Cancel
            </button>
          </form>
        )}
        <div className="mt-4 space-y-2">
          {reminders.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center">
              <Bell className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No reminders scheduled</p>
            </div>
          ) : (
            reminders.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <div className={cn('h-2 w-2 rounded-full', r.sentAt ? 'bg-emerald-500' : 'bg-amber-500')} />
                  <div>
                    <p className="text-sm">
                      {new Date(r.scheduledAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      {' '}
                      {new Date(r.scheduledAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.channel} · {r.sentAt ? 'Sent' : 'Pending'}
                    </p>
                  </div>
                </div>
                {!r.sentAt && canCreate && (
                  <button
                    onClick={() => deleteReminder.mutate({ taskId: task.id, reminderId: r.id })}
                    disabled={deleteReminder.isPending}
                    className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                    title="Delete reminder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Activity Log */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Activity className="h-4 w-4" />
          Activity
        </h2>
        <div className="mt-4 space-y-3">
          {(activityData?.data ?? []).length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center">
              <Activity className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No activity recorded</p>
            </div>
          ) : (
            <>
              {(activityData?.data ?? []).map((entry) => (
                <div key={entry.id} className="flex items-start gap-3 border-l-2 border-muted pl-4 py-1">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">{entry.description}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {entry.action.replace(/_/g, ' ')} · {formatDateTime(entry.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
              {activityData?.pagination && !activityData.pagination.isLast && (
                <button
                  onClick={() => setActivityPage((p) => p + 1)}
                  className="w-full rounded-md border py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Load more
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {recordPaymentTask && loanId && (() => {
        // Find matching schedule entry if available (optional — for pre-filling amount)
        const entry = repaymentSchedule.find(
          (e) => e.dueDate?.slice(0, 10) === recordPaymentTask.dueDate?.slice(0, 10),
        )
        return (
          <RecordRepaymentModal
            loanId={loanId}
            currency={loan?.currency ?? 'USD'}
            expectedAmount={entry?.expectedAmount}
            periodNumber={entry?.periodNumber}
            scheduleEntryId={entry?.id}
            onClose={() => setRecordPaymentTask(null)}
          />
        )
      })()}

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
              <XCircle className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">Reassign Task</h2>
            <p className="mt-1 text-sm text-muted-foreground line-clamp-1">"{reassigningTask.title}"</p>
            <form onSubmit={handleReassignSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium">Assign To</label>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setReassignTab('individual'); setReassignValue('') }}
                    className={cn('inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium', reassignTab === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReassignTab('group'); setReassignValue('') }}
                    className={cn('inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium', reassignTab === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
                  >
                    Group
                  </button>
                </div>
                {reassignTab === 'individual' ? (
                  <select
                    value={reassignValue}
                    onChange={(e) => setReassignValue(e.target.value)}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select user...</option>
                    {allUsers.map((u: any) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={reassignValue}
                    onChange={(e) => setReassignValue(e.target.value)}
                    required
                    className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select group...</option>
                    {allGroups.map((g: any) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                )}
                {reassignTab === 'group' && (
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
                  disabled={reassignTask.isPending || !reassignValue}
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

function DetailItem({ icon, label, value, valueClassName }: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  valueClassName?: string
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className={cn('text-sm font-medium', valueClassName)}>{value}</div>
    </div>
  )
}

function SubTaskRow({ task, updateStatus, hasLoan, onRecordPayment, canReassign, onReassign }: { task: Task; updateStatus: any; hasLoan?: boolean; onRecordPayment?: () => void; canReassign?: boolean; onReassign?: () => void }) {
  const navigate = useNavigate()
  const style = STATUS_STYLES[task.status] ?? STATUS_STYLES.OPEN
  const priority = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.MEDIUM
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-muted/30 cursor-pointer',
        isDone && 'opacity-60',
      )}
      onClick={() => navigate(`/tasks/${task.id}`)}
    >
      <div className={cn('h-2 w-2 shrink-0 rounded-full', priority.dot)} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', isDone && 'line-through')}>{task.title}</p>
        <div className="mt-0.5 flex items-center gap-3 text-[11px] text-muted-foreground">
          {task.assignedGroupName ? (
            <span>
              <Users className="mr-0.5 inline h-3 w-3" />
              {task.assignedGroupName}
              {task.claimedByName && ` (claimed by ${task.claimedByName})`}
            </span>
          ) : task.assignedToName ? (
            <span>{task.assignedToName}</span>
          ) : null}
          {task.dueDate && (
            <span className={cn(
              isOverdue(task) && 'font-medium text-red-600',
              isDueSoon(task) && 'font-medium text-amber-600',
            )}>
              {(isOverdue(task) || isDueSoon(task)) && <AlertTriangle className="mr-0.5 inline h-3 w-3" />}
              Due {formatDate(task.dueDate)}
            </span>
          )}
        </div>
      </div>
      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', style.bg, style.text)}>
        {style.label}
      </span>
      {task.commentCount > 0 && (
        <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
          <MessageSquare className="h-3 w-3" /> {task.commentCount}
        </span>
      )}
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {isDone && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'OPEN' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Reopen"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
        {!isDone && canReassign && onReassign && (
          <button
            onClick={onReassign}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Reassign"
          >
            <UserRoundCog className="h-3.5 w-3.5" />
          </button>
        )}
        {task.status === 'OPEN' && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Start"
          >
            <Play className="h-3.5 w-3.5" />
          </button>
        )}
        {task.status === 'IN_PROGRESS' && task.category === 'REPAYMENT' && hasLoan && onRecordPayment && (
          <button
            onClick={onRecordPayment}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            title="Record Payment"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Record Payment
          </button>
        )}
        {task.status === 'IN_PROGRESS' && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
            title="Complete"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}

