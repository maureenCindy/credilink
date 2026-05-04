import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTask, useSubTasks, useCreateTask, useUpdateTask, useUpdateTaskStatus, useDeleteTask, useClaimTask, useTaskActivity } from '@/hooks/useTasks'
import { useRepayments } from '@/hooks/useLoans'
import { loansApi } from '@/api/loans.api'
import { usersApi } from '@/api/users.api'
import { portfoliosApi } from '@/api/portfolios.api'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { useUser } from '@/stores/auth.store'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { usePermissions } from '@/providers/PermissionProvider'
import { queryKeys } from '@/lib/query-keys'
import { TaskCommentThread } from '@/components/tasks/TaskCommentThread'
import { TaskAttachments } from '@/components/tasks/TaskAttachments'
import { PaymentInstructions } from '@/components/tasks/PaymentInstructions'
import { RepaymentTaskInstructions } from '@/components/tasks/task-display'
import { SubTaskForm } from '@/components/tasks/SubTaskForm'
import { ForceCloseModal } from '@/components/tasks/ForceCloseModal'
import { RecordPaymentModal } from '@/components/payments/RecordPaymentModal'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime } from '@/lib/date'
import {
  ChevronLeft, ChevronDown, ChevronRight, Play, CheckCircle2, XCircle, Trash2, Hand, RotateCcw, Pencil,
  User, Calendar, Flag, ListTree, MessageSquare, Link as LinkIcon, Paperclip, Banknote, CreditCard,
  AlertTriangle, Activity, FileText, Shield,
} from 'lucide-react'
import type { Task, TaskStatus } from '@/types/task.types'
import { STATUS_STYLES, PRIORITY_STYLES } from '@/lib/task-constants'

// Local type for the status-update mutation surface SubTaskRow needs. Avoids importing the
// hook return type and keeps the row decoupled from react-query internals.
type StatusMutation = { mutate: (vars: { id: string; status: TaskStatus }) => void }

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
  const { can, canAccess, isFieldVisible, isLoaded: permsLoaded } = usePermissions()
  const canCreate = can('tasks', 'Create')
  const canEdit = can('tasks', 'Edit')
  const canStart = can('tasks', 'Start')
  const canClaim = can('tasks', 'Claim')
  const canComplete = can('tasks', 'Complete')
  const canMarkComplete = can('tasks', 'Mark Complete')
  const canCancel = can('tasks', 'Cancel')
  const canReassign = can('tasks', 'Reassign')
  const canDelete = can('tasks', 'Delete')
  // Page-level gate. Backend gates `tasks:read` on the GET endpoints; mirror so users
  // without entity access see a deny screen instead of "Task not found" (which the silent
  // 403 produces).
  const isAllowed = !permsLoaded ? null : canAccess('tasks')
  const currentUser = useUser()
  const currentUserId = currentUser?.id

  const { data: taskData, isLoading } = useTask(id!)
  const task = taskData?.data
  const { data: subTasksData } = useSubTasks(task?.subTaskCount ? id! : '')
  const subTasks = subTasksData?.data ?? []

  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  // Edit state collapsed to a single object — null means "not editing", a populated object
  // means we have a draft. Replaces the previous five separate useStates that always moved
  // together. `isEditing`, `editDraft.title`, `editDraft.description`, etc. are derived inline.
  type EditDraft = { title: string; description: string; assignedTo: string; assignedRoles: string[] }
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null)
  const isEditing = editDraft !== null
  const updateDraft = <K extends keyof EditDraft>(key: K, value: EditDraft[K]) =>
    setEditDraft((d) => (d ? { ...d, [key]: value } : d))
  const [recordPaymentTask, setRecordPaymentTask] = useState<Task | null>(null)

  // Sub-task creation
  const [showSubTaskForm, setShowSubTaskForm] = useState(false)
  const [subTasksExpanded, setSubTasksExpanded] = useState(true)


  // Activity
  const [activityPage, setActivityPage] = useState(0)
  const { data: activityData } = useTaskActivity(id!, { page: activityPage, size: 10 })

  // Related-card tab
  const [relatedTab, setRelatedTab] = useState<'comments' | 'attachments' | 'activity'>('comments')

  // Force-close modal (admin path for repayment tasks)
  const [showForceClose, setShowForceClose] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
    enabled: isEditing || showSubTaskForm,
  })
  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)
  const { data: portfolioRolesData } = useQuery({
    queryKey: ['portfolios', activePortfolioId, 'roles'],
    queryFn: () => portfoliosApi.listRoles(activePortfolioId!).then((r) => r.data),
    enabled: isEditing && !!activePortfolioId,
  })
  const allUsers = usersData?.data ?? []
  const allGroups = portfolioRolesData?.data ?? []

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

  const matchingEntry = isRepaymentTask && task?.dueDate
    ? repaymentSchedule.find((e) => e.dueDate?.slice(0, 10) === task.dueDate?.slice(0, 10))
    : null

  // Loading shell while permissions resolve OR task data fetches. Combined so we don't flash
  // the deny screen between mount and IAM resolve.
  if (isAllowed === null || isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    )
  }

  if (!isAllowed) {
    return (
      <div className="space-y-4">
        <Link to="/tasks" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          ← Back to tasks
        </Link>
        <div className="rounded-lg border border-dashed p-8 text-center">
          <Shield className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 text-base font-medium">You don't have access to tasks</p>
          <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Tasks permission on your role.</p>
        </div>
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
  // Start = pure status transition; only the assignee can start their own task.
  const showStart = canStart && task.status === 'OPEN' && !!task.assignedTo && task.assignedTo === currentUserId
  const showComplete = canComplete && task.status === 'IN_PROGRESS'
  // Claim = self-assign. Frontend shows the button when the task is unassigned and open/pending.
  // The backend is authoritative on role-membership: if the task has assigned roles and the
  // current user doesn't hold one, claim() rejects with a toast. OWNER bypasses everything.
  const isUnassigned = !task.assignedTo || task.assignedTo === ''
  const showClaim = canClaim && isUnassigned && (task.status === 'OPEN' || task.status === 'PENDING')
  const hasLabelledAction = !!(
    isEditing ||
    (!task.parentTaskId && canCreate && !isDone && task.category !== 'REPAYMENT') ||
    showClaim ||
    showStart ||
    (showComplete && !isRepaymentTask) ||
    (isDone && canStart)
  )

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
        {/* Action row — labelled actions + icon-only group, both pushed to the far right */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
            {/* Labelled actions group, pushed to the right */}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {isEditing && (
                <>
                  <button
                    onClick={() => {
                      updateTask.mutate({
                        id: task.id,
                        data: {
                          title: editDraft.title,
                          description: editDraft.description || undefined,
                          assignedTo: editDraft.assignedTo,  // explicit '' means "clear" (backend converts blank → null)
                          assignedRoles: editDraft.assignedRoles,
                          priority: task.priority,
                        } as any,
                      })
                      setEditDraft(null)
                    }}
                    disabled={!editDraft.title.trim() || updateTask.isPending}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {updateTask.isPending ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={() => setEditDraft(null)}
                    className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
                  >
                    Cancel
                  </button>
                </>
              )}
              {!task.parentTaskId && canCreate && !isDone && !isEditing && task.category !== 'REPAYMENT' && (
                <button
                  onClick={() => setShowSubTaskForm(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
                >
                  <ListTree className="h-4 w-4" /> Add Sub-task
                </button>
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
              {showComplete && !isRepaymentTask && (
                <button
                  onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
                  disabled={updateStatus.isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" /> Complete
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
            </div>

            {/* Icon-only group, sits at the very end of the row */}
            {(canEdit || canReassign || canCancel || canDelete) && !isEditing && (
              <div className={cn('flex items-center gap-2', hasLabelledAction && 'border-l pl-2')}>
                {canEdit && !isDone && (
                  <button
                    onClick={() => setEditDraft({
                      title: task.title,
                      description: task.description ?? '',
                      assignedTo: task.assignedTo ?? '',
                      assignedRoles: task.assignedRoles ?? [],
                    })}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Edit"
                    aria-label="Edit task"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {!isDone && canComplete && isRepaymentTask && (
                  <button
                    onClick={() => setShowForceClose(true)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/20"
                    title="Force close (admin)"
                    aria-label="Force close (admin)"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
                {!isDone && canCancel && (
                  <button
                    onClick={() => updateStatus.mutate({ id: task.id, status: 'CANCELLED' })}
                    disabled={updateStatus.isPending}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-amber-200 text-amber-600 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-900 dark:hover:bg-amber-950/20"
                    title="Cancel task"
                    aria-label="Cancel task"
                  >
                    <XCircle className="h-4 w-4" />
                  </button>
                )}
                {canDelete && (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={deleteTask.isPending}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 dark:bg-red-700 dark:hover:bg-red-600"
                    title="Delete"
                    aria-label="Delete task"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
        </div>

        {/* Title row */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isEditing ? (
              <input
                type="text"
                value={editDraft.title}
                onChange={(e) => updateDraft("title", e.target.value)}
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
        </div>

        {/* Details grid */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailItem
            icon={<User className="h-4 w-4" />}
            label="Assigned To"
            value={task.assignedToName ?? '—'}
          />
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
          {task.lenderId && task.lenderName && (
            <DetailItem
              icon={<LinkIcon className="h-4 w-4" />}
              label="Lender"
              value={
                <Link to={`/lenders/${task.lenderId}`} className="text-primary hover:underline">
                  {task.lenderName}
                </Link>
              }
            />
          )}
          {(task.assignedRoles?.length ?? 0) > 0 && (
            <DetailItem
              icon={<User className="h-4 w-4" />}
              label={task.assignedRoles!.length === 1 ? 'Assigned Role' : 'Assigned Roles'}
              value={task.assignedRoles!.join(', ')}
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

      {/* Sub-tasks — only rendered when there are sub-tasks or the inline create form is open */}
      {!task.parentTaskId && (task.subTaskCount > 0 || showSubTaskForm) && (
        <div className="rounded-xl border bg-card shadow-sm">
          <button
            type="button"
            onClick={() => setSubTasksExpanded((v) => !v)}
            className="flex w-full items-center justify-between px-6 py-4 hover:bg-muted/30"
            aria-expanded={subTasksExpanded}
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {subTasksExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              <ListTree className="h-4 w-4" />
              Sub-tasks ({task.subTaskCount})
            </h2>
            {task.subTaskCount > 0 && (
              <span className="text-xs text-muted-foreground">
                {task.completedSubTaskCount}/{task.subTaskCount} completed
                {' · '}
                {Math.round((task.completedSubTaskCount / task.subTaskCount) * 100)}%
              </span>
            )}
          </button>
          {subTasksExpanded && (
            <div className="border-t px-6 pb-6 pt-4">
              {task.subTaskCount > 0 && (
                <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.round((task.completedSubTaskCount / task.subTaskCount) * 100)}%` }}
                  />
                </div>
              )}
              {showSubTaskForm && (
                <SubTaskForm
                  parentTaskId={task.id}
                  fallbackAssigneeId={task.assignedTo}
                  users={allUsers}
                  isSubmitting={createTask.isPending}
                  onSubmit={(payload, reset) => {
                    createTask.mutate(payload, {
                      onSuccess: () => {
                        setShowSubTaskForm(false)
                        reset()
                      },
                    })
                  }}
                  onCancel={() => setShowSubTaskForm(false)}
                />
              )}
              {task.subTaskCount > 0 && (
                <div className="space-y-2">
                  {subTasks.map((sub) => (
                    <SubTaskRow
                      key={sub.id}
                      task={sub}
                      updateStatus={updateStatus}
                      hasLoan={!!loan}
                      onRecordPayment={() => setRecordPaymentTask(sub)}
                      canStart={canStart}
                      canComplete={canComplete}
                      canMarkComplete={canMarkComplete}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Task description — combines free-text description, repayment instructions, and payment slip */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="h-4 w-4" />
          Task description
        </h2>
        <div className="mt-4 space-y-4">
          {isFieldVisible('tasks', 'description') && (
            isEditing ? (
              <textarea
                value={editDraft.description}
                onChange={(e) => updateDraft("description", e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="Task description (optional)"
              />
            ) : task.description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">{task.description}</p>
            ) : (
              <p className="rounded-md border border-dashed border-border bg-muted/20 px-3 py-2 text-[12.5px] italic text-muted-foreground/70">
                No description yet — click <span className="font-medium not-italic text-muted-foreground">Edit</span> to add one.
              </p>
            )
          )}

            {isEditing && (
              <div className="grid grid-cols-1 gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Assigned to</label>
                  <select
                    value={editDraft.assignedTo}
                    onChange={(e) => updateDraft("assignedTo", e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">— Unassigned —</option>
                    {allUsers.map((u: any) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Roles <span className="text-muted-foreground/60">(any member can claim)</span></label>
                  <div className="flex flex-wrap gap-1.5 rounded-md border border-input bg-background p-1.5 min-h-9">
                    {editDraft.assignedRoles.map((role) => (
                      <span key={role} className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                        {role}
                        <button
                          type="button"
                          onClick={() => updateDraft('assignedRoles', editDraft.assignedRoles.filter((r) => r !== role))}
                          className="rounded-full text-primary/70 hover:bg-primary/20 hover:text-primary"
                          title="Remove role"
                        >
                          <XCircle className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <select
                      value=""
                      onChange={(e) => {
                        const v = e.target.value
                        if (v && !editDraft.assignedRoles.includes(v)) {
                          updateDraft('assignedRoles', [...editDraft.assignedRoles, v])
                        }
                      }}
                      className="h-6 flex-1 min-w-[120px] rounded border-none bg-transparent text-[12px] text-muted-foreground outline-none focus:ring-0"
                    >
                      <option value="">+ Add role…</option>
                      {allGroups
                        .filter((g: any) => !editDraft.assignedRoles.includes(g.name))
                        .map((g: any) => (
                          <option key={g.id} value={g.name}>{g.name}</option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {isRepaymentTask && !isDone && (
              <RepaymentTaskInstructions
                task={task}
                matchedEntry={matchingEntry ?? undefined}
                hasMatchedEntry={!!matchingEntry}
                defaultCurrency={loan?.currency}
                onGoToSchedule={loanId ? () => navigate(`/loans/${loanId}`) : undefined}
              />
            )}

            {task.paymentInstructions && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
                  <Banknote className="h-3 w-3" /> Payment details
                </p>
                <div className="rounded-lg border bg-card p-3">
                  <PaymentInstructions
                    data={task.paymentInstructions}
                    amount={
                      isRepaymentTask && matchingEntry && loan?.currency
                        ? {
                            expected: Number(matchingEntry.expectedAmount) || 0,
                            paid: Number(matchingEntry.actualAmountPaid ?? 0) || 0,
                            currency: loan.currency,
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            )}
        </div>
      </div>

      {/* Related — comments / attachments / activity behind a tab bar. The Reminders tab
          was removed when per-task reminders were collapsed into the notification
          subscription system (single source of truth for TASK_DUE_SOON / TASK_OVERDUE). */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-0 overflow-x-auto border-b px-4 sm:px-5">
          {([
            { id: 'comments',    label: 'Comments',    icon: MessageSquare, badge: task.commentCount },
            { id: 'attachments', label: 'Attachments', icon: Paperclip,     badge: task.attachmentCount },
            { id: 'activity',    label: 'Activity',    icon: Activity,      badge: undefined },
          ] as const).map((tab) => {
            const Icon = tab.icon
            const isActive = relatedTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setRelatedTab(tab.id)}
                className={cn(
                  '-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-[13.5px] transition-colors',
                  isActive
                    ? 'border-primary font-medium text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.badge != null && tab.badge > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-px text-[10.5px] font-medium',
                      isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="p-5 sm:p-6">
          {relatedTab === 'comments' && (
            <TaskCommentThread taskId={task.id} />
          )}

{relatedTab === 'attachments' && (
            <TaskAttachments taskId={task.id} />
          )}

          {relatedTab === 'activity' && (
            <div className="space-y-3">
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
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {recordPaymentTask && loan && repaymentSchedule.length > 0 && (() => {
        // Pre-select the schedule entry whose due date matches the task's due date. The
        // canonical modal handles allocation across multiple periods, so the task-driven
        // case is just "open with this period checked" — falls back to the first
        // selectable entry if no match (e.g. task period was already paid).
        const entry = repaymentSchedule.find(
          (e) => e.dueDate?.slice(0, 10) === recordPaymentTask.dueDate?.slice(0, 10),
        )
        return (
          <RecordPaymentModal
            loan={loan}
            schedule={repaymentSchedule}
            defaultEntryId={entry?.id}
            onClose={() => setRecordPaymentTask(null)}
          />
        )
      })()}

      {/* Delete-task confirmation */}
      {showDeleteConfirm && (
        <ConfirmDeleteModal
          title="Delete Task"
          items={[{ id: task.id, label: task.title }]}
          onClose={() => setShowDeleteConfirm(false)}
          onConfirm={() => {
            deleteTask.mutate(task.id, {
              onSuccess: () => {
                setShowDeleteConfirm(false)
                navigate('/tasks')
              },
            })
          }}
          isPending={deleteTask.isPending}
        />
      )}

      {/* Force-close modal — admin path for repayment tasks when system auto-close didn't fire */}
      {showForceClose && (
        <ForceCloseModal
          isSubmitting={updateStatus.isPending}
          onCancel={() => setShowForceClose(false)}
          onSubmit={({ status, closureReason, note }) =>
            updateStatus.mutate(
              { id: task.id, status, closureReason, note },
              { onSuccess: () => setShowForceClose(false) },
            )
          }
        />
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

function SubTaskRow({
  task, updateStatus, hasLoan, onRecordPayment, canStart, canComplete, canMarkComplete,
}: {
  task: Task
  updateStatus: StatusMutation
  hasLoan?: boolean
  onRecordPayment?: () => void
  canStart: boolean
  canComplete: boolean
  canMarkComplete: boolean
}) {
  const navigate = useNavigate()
  const style = STATUS_STYLES[task.status] ?? STATUS_STYLES.OPEN
  const priority = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.MEDIUM
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'
  const open = () => navigate(`/tasks/${task.id}`)

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        // Keyboard activate: Enter/Space open the sub-task. The action buttons live inside
        // a stop-propagation wrapper so they don't double-fire.
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      aria-label={`Open sub-task: ${task.title}`}
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-muted/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isDone && 'opacity-60',
      )}
    >
      <div className={cn('h-2 w-2 shrink-0 rounded-full', priority.dot)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium truncate', isDone && 'line-through')} title={task.title}>{task.title}</p>
        <div className="mt-0.5 flex items-center gap-3 text-[11px] text-muted-foreground">
          {task.assignedToName ? (
            <span>{task.assignedToName}</span>
          ) : null}
          {task.dueDate && (
            <span className={cn(
              isOverdue(task) && 'font-medium text-red-600',
              isDueSoon(task) && 'font-medium text-amber-600',
            )}>
              {(isOverdue(task) || isDueSoon(task)) && <AlertTriangle className="mr-0.5 inline h-3 w-3" aria-hidden="true" />}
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
          <MessageSquare className="h-3 w-3" aria-hidden="true" /> {task.commentCount}
        </span>
      )}
      {/* Status mutations gated per-action so users without permission don't get a 403 toast
          from clicking a button they shouldn't see. Stop-propagation prevents the row's
          navigate from firing when an action button is clicked or keyboard-activated. */}
      <div
        className="flex items-center gap-1"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {isDone && canStart && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'OPEN' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Reopen"
            aria-label={`Reopen ${task.title}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
        {task.status === 'OPEN' && canStart && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Start"
            aria-label={`Start ${task.title}`}
          >
            <Play className="h-3.5 w-3.5" />
          </button>
        )}
        {task.status === 'IN_PROGRESS' && task.category === 'REPAYMENT' && hasLoan && onRecordPayment && (
          <button
            onClick={onRecordPayment}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            title="Record Payment"
            aria-label={`Record payment for ${task.title}`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Record Payment
          </button>
        )}
        {task.status === 'IN_PROGRESS' && (canComplete || canMarkComplete) && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
            title="Complete"
            aria-label={`Complete ${task.title}`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}

