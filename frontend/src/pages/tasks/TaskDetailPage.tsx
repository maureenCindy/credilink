import { Link, useParams, useNavigate } from 'react-router-dom'
import { useTask, useSubTasks, useUpdateTaskStatus, useDeleteTask, useClaimTask } from '@/hooks/useTasks'
import { useAuthStore } from '@/stores/auth.store'
import { TaskCommentThread } from '@/components/tasks/TaskCommentThread'
import { TaskAttachments } from '@/components/tasks/TaskAttachments'
import { PaymentInstructions } from '@/components/tasks/PaymentInstructions'
import { cn } from '@/lib/utils'
import {
  ChevronLeft, Play, CheckCircle2, XCircle, Trash2, Hand,
  User, Calendar, Flag, ListTree, MessageSquare, Link as LinkIcon, Paperclip, Banknote,
} from 'lucide-react'
import type { Task } from '@/types/task.types'

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  OPEN: { bg: 'bg-blue-100 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', label: 'Open' },
  IN_PROGRESS: { bg: 'bg-amber-100 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', label: 'Completed' },
  CANCELLED: { bg: 'bg-muted', text: 'text-muted-foreground', label: 'Cancelled' },
}

const PRIORITY_STYLES: Record<string, { dot: string; label: string }> = {
  LOW: { dot: 'bg-slate-400', label: 'Low' },
  MEDIUM: { dot: 'bg-blue-500', label: 'Medium' },
  HIGH: { dot: 'bg-amber-500', label: 'High' },
  URGENT: { dot: 'bg-red-500', label: 'Urgent' },
}

function fmtDate(dateStr: string | undefined | null) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtDateTime(dateStr: string | undefined | null) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function isOverdue(task: Task): boolean {
  if (!task.dueDate) return false
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false
  return new Date(task.dueDate) < new Date(new Date().toDateString())
}

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canDelete = user?.role === 'OWNER'

  const { data: taskData, isLoading } = useTask(id!)
  const task = taskData?.data
  const { data: subTasksData } = useSubTasks(task?.subTaskCount ? id! : '')
  const subTasks = subTasksData?.data ?? []

  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()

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
  const canStart = task.status === 'OPEN'
  const canComplete = task.status === 'IN_PROGRESS'
  const canClaim = task.assignedGroupId && !task.claimedBy && task.status === 'OPEN'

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
              <h1 className="text-xl font-bold tracking-tight">{task.title}</h1>
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', style.bg, style.text)}>
                {style.label}
              </span>
              {task.category && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">
                  {task.category}
                </span>
              )}
            </div>
            {task.description && (
              <p className="mt-2 text-sm text-muted-foreground">{task.description}</p>
            )}
          </div>

          {/* Status actions */}
          <div className="flex shrink-0 items-center gap-2">
            {canClaim && (
              <button
                onClick={() => claimTask.mutate(task.id)}
                disabled={claimTask.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              >
                <Hand className="h-4 w-4" /> Claim
              </button>
            )}
            {canStart && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Play className="h-4 w-4" /> Start
              </button>
            )}
            {canComplete && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Complete
              </button>
            )}
            {!isDone && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'CANCELLED' })}
                disabled={updateStatus.isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              >
                <XCircle className="h-4 w-4" /> Cancel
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
          <DetailItem
            icon={<User className="h-4 w-4" />}
            label="Assigned By"
            value={task.assignedByName ?? '—'}
          />
          <DetailItem
            icon={<Calendar className="h-4 w-4" />}
            label="Due Date"
            value={fmtDate(task.dueDate)}
            valueClassName={isOverdue(task) ? 'font-medium text-red-600' : undefined}
          />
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
              value={`${task.claimedByName} (${fmtDateTime(task.claimedAt)})`}
            />
          )}
          {task.completedAt && (
            <DetailItem
              icon={<CheckCircle2 className="h-4 w-4" />}
              label="Completed At"
              value={fmtDateTime(task.completedAt)}
            />
          )}
          <DetailItem
            icon={<Calendar className="h-4 w-4" />}
            label="Created"
            value={fmtDateTime(task.createdAt)}
          />
        </div>
      </div>

      {/* Sub-tasks */}
      {task.subTaskCount > 0 && (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ListTree className="h-4 w-4" />
            Sub-tasks ({task.subTaskCount})
          </h2>
          <div className="mt-4 space-y-2">
            {subTasks.map((sub) => (
              <SubTaskRow key={sub.id} task={sub} updateStatus={updateStatus} />
            ))}
          </div>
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

function SubTaskRow({ task, updateStatus }: { task: Task; updateStatus: any }) {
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
          {task.assignedToName && <span>{task.assignedToName}</span>}
          {task.dueDate && (
            <span className={cn(isOverdue(task) && 'font-medium text-red-600')}>
              Due {fmtDate(task.dueDate)}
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
        {task.status === 'OPEN' && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Start"
          >
            <Play className="h-3.5 w-3.5" />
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

