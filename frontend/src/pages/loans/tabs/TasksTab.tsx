import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { tasksApi } from '@/api/tasks.api'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import { useCreateTask, useUpdateTaskStatus, useClaimTask, useSubTasks, useSendReminder, useReassignTask } from '@/hooks/useTasks'
import { TaskCommentThread } from '@/components/tasks/TaskCommentThread'
import { PaymentInstructions } from '@/components/tasks/PaymentInstructions'
import { RecordRepaymentModal } from './RecordRepaymentModal'
import type { Task, TaskPriority } from '@/types/task.types'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { cn } from '@/lib/utils'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { Plus, CheckCircle2, Play, ClipboardList, User, Users, UserPlus, MessageSquare, ChevronDown, ChevronRight, Banknote, Bell, CreditCard, AlertTriangle } from 'lucide-react'

const PRIORITY_DOT: Record<TaskPriority, string> = {
  LOW: 'bg-slate-400',
  MEDIUM: 'bg-blue-500',
  HIGH: 'bg-amber-500',
  URGENT: 'bg-red-500',
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  OPEN: { bg: 'bg-blue-100 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', label: 'Open' },
  IN_PROGRESS: { bg: 'bg-amber-100 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', label: 'Completed' },
  CANCELLED: { bg: 'bg-muted', text: 'text-muted-foreground', label: 'Cancelled' },
}

function isDueSoon(t: Task): boolean {
  if (!t.dueDate) return false
  if (t.status === 'COMPLETED' || t.status === 'CANCELLED') return false
  const dueDate = new Date(t.dueDate)
  const now = new Date()
  if (dueDate < now) return false // overdue, not due soon
  const diffMs = dueDate.getTime() - new Date(now.toDateString()).getTime()
  return diffMs / (1000 * 60 * 60 * 24) <= 3
}

interface TasksTabProps {
  loanId: string
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
}

export function TasksTab({ loanId, loanCurrency, repaymentSchedule }: TasksTabProps) {
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [commentTaskId, setCommentTaskId] = useState<string | null>(null)
  const [paymentTaskId, setPaymentTaskId] = useState<string | null>(null)
  const [recordPaymentTask, setRecordPaymentTask] = useState<Task | null>(null)

  const { data: tasksData, isLoading } = useQuery({
    queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }),
    queryFn: () => tasksApi.getAll({ loanId, parentOnly: true, size: 50 }).then((r) => r.data),
  })
  const tasks = tasksData?.data ?? []

  const updateStatus = useUpdateTaskStatus()
  const claimTask = useClaimTask()
  const reassignTask = useReassignTask()
  const [reassignTaskId, setReassignTaskId] = useState<string | null>(null)
  const [reassignTab, setReassignTab] = useState<'individual' | 'group'>('individual')

  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
    enabled: reassignTaskId !== null,
  })
  const { data: staffGroupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((r) => r.data),
    enabled: reassignTaskId !== null,
  })

  // Find the parent task (the one with subTaskCount > 0 and no parentTaskId)
  const parentTask = tasks.find((t) => t.subTaskCount > 0 && !t.parentTaskId)
  const standaloneTasks = tasks.filter((t) => t.subTaskCount === 0 || t.parentTaskId)

  const allTasks = tasksData?.data ?? []
  const openCount = allTasks.filter((t) => t.status === 'OPEN').length
  const inProgressCount = allTasks.filter((t) => t.status === 'IN_PROGRESS').length
  const overdueCount = allTasks.filter(
    (t) => t.dueDate && (t.status === 'OPEN' || t.status === 'IN_PROGRESS') && new Date(t.dueDate) < new Date(),
  ).length

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  const isOverdue = (t: Task) =>
    t.dueDate && (t.status === 'OPEN' || t.status === 'IN_PROGRESS') && new Date(t.dueDate) < new Date()

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    )
  }

  return (
    <div>
      {/* Summary strip */}
      <div className="mb-4 flex items-center gap-2">
        {openCount > 0 && (
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
            {openCount} open
          </span>
        )}
        {inProgressCount > 0 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            {inProgressCount} in progress
          </span>
        )}
        {overdueCount > 0 && (
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {overdueCount} overdue
          </span>
        )}
        <div className="flex-1" />
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-3 w-3" /> Add task
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <CreateTaskForm
          loanId={loanId}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }) })
          }}
        />
      )}

      {/* Record repayment modal */}
      {recordPaymentTask && loanCurrency && repaymentSchedule && (() => {
        const entry = repaymentSchedule.find(
          (e) => e.dueDate?.slice(0, 10) === recordPaymentTask.dueDate?.slice(0, 10),
        )
        if (!entry) return null
        return (
          <RecordRepaymentModal
            task={recordPaymentTask}
            entry={entry}
            loanId={loanId}
            currency={loanCurrency}
            onClose={() => setRecordPaymentTask(null)}
          />
        )
      })()}

      {/* Parent task with sub-tasks */}
      {parentTask && (
        <ParentTaskCard
          task={parentTask}
          isOverdue={isOverdue}
          fmtDate={fmtDate}
          updateStatus={updateStatus}
          claimTask={claimTask}
          reassignTask={reassignTask}
          reassignTaskId={reassignTaskId}
          setReassignTaskId={setReassignTaskId}
          reassignTab={reassignTab}
          setReassignTab={setReassignTab}
          usersData={usersData}
          staffGroupsData={staffGroupsData}
          commentTaskId={commentTaskId}
          setCommentTaskId={setCommentTaskId}
          paymentTaskId={paymentTaskId}
          setPaymentTaskId={setPaymentTaskId}
setRecordPaymentTask={setRecordPaymentTask}
          loanCurrency={loanCurrency}
          repaymentSchedule={repaymentSchedule}
        />
      )}

      {/* Standalone tasks */}
      {standaloneTasks.length === 0 && !parentTask ? (
        <div className="rounded-xl border border-dashed py-12 text-center">
          <ClipboardList className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No tasks for this loan</p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-2 text-xs font-medium text-primary hover:underline"
          >
            Create one
          </button>
        </div>
      ) : standaloneTasks.length > 0 && (
        <div className="space-y-2">
          {standaloneTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isOverdue={isOverdue}
              fmtDate={fmtDate}
              updateStatus={updateStatus}
              claimTask={claimTask}
              reassignTask={reassignTask}
              reassignTaskId={reassignTaskId}
              setReassignTaskId={setReassignTaskId}
              reassignTab={reassignTab}
              setReassignTab={setReassignTab}
              usersData={usersData}
              staffGroupsData={staffGroupsData}
              commentTaskId={commentTaskId}
              setCommentTaskId={setCommentTaskId}
              paymentTaskId={paymentTaskId}
              setPaymentTaskId={setPaymentTaskId}
setRecordPaymentTask={setRecordPaymentTask}
              loanCurrency={loanCurrency}
              repaymentSchedule={repaymentSchedule}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Parent task card with nested sub-tasks ──

function ParentTaskCard({
  task, isOverdue, fmtDate, updateStatus, claimTask, reassignTask,
  reassignTaskId, setReassignTaskId, reassignTab, setReassignTab, usersData, staffGroupsData,
  commentTaskId, setCommentTaskId,
  paymentTaskId, setPaymentTaskId,
  setRecordPaymentTask, loanCurrency, repaymentSchedule,
}: {
  task: Task
  isOverdue: (t: Task) => boolean | undefined | string
  fmtDate: (dateStr: string) => string
  updateStatus: any
  claimTask: any
  reassignTask: any
  reassignTaskId: string | null
  setReassignTaskId: (id: string | null) => void
  reassignTab: 'individual' | 'group'
  setReassignTab: (tab: 'individual' | 'group') => void
  usersData: any
  staffGroupsData: any
  commentTaskId: string | null
  setCommentTaskId: (id: string | null) => void
  paymentTaskId: string | null
  setPaymentTaskId: (id: string | null) => void
  setRecordPaymentTask: (task: Task | null) => void
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
}) {
  const [expanded, setExpanded] = useState(true)
  const { data: subTasksData } = useSubTasks(task.id)
  const subTasks = subTasksData?.data ?? []
  const style = STATUS_STYLES[task.status] ?? STATUS_STYLES.OPEN

  return (
    <div className="mb-4 rounded-xl border">
      {/* Parent header */}
      <div
        className="flex cursor-pointer items-center gap-3 rounded-t-xl border-b bg-muted/30 p-3.5"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">{task.title}</p>
            <span className={cn('rounded-full px-2 py-px text-[10px] font-medium', style.bg, style.text)}>
              {style.label}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {task.completedSubTaskCount}/{task.subTaskCount} sub-task{task.subTaskCount !== 1 ? 's' : ''} completed
            </span>
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); setCommentTaskId(commentTaskId === task.id ? null : task.id) }}
          className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted"
        >
          <MessageSquare className="h-3 w-3" />
          {task.commentCount > 0 && task.commentCount}
        </button>
      </div>

      {/* Comments for parent */}
      {commentTaskId === task.id && (
        <div className="border-b px-4 py-3">
          <TaskCommentThread taskId={task.id} />
        </div>
      )}

      {/* Sub-tasks */}
      {expanded && (
        <div className="space-y-0 divide-y">
          {subTasks.map((sub) => (
            <TaskCard
              key={sub.id}
              task={sub}
              isOverdue={isOverdue}
              fmtDate={fmtDate}
              updateStatus={updateStatus}
              claimTask={claimTask}
              reassignTask={reassignTask}
              reassignTaskId={reassignTaskId}
              setReassignTaskId={setReassignTaskId}
              reassignTab={reassignTab}
              setReassignTab={setReassignTab}
              usersData={usersData}
              staffGroupsData={staffGroupsData}
              commentTaskId={commentTaskId}
              setCommentTaskId={setCommentTaskId}
              paymentTaskId={paymentTaskId}
              setPaymentTaskId={setPaymentTaskId}
setRecordPaymentTask={setRecordPaymentTask}
              loanCurrency={loanCurrency}
              repaymentSchedule={repaymentSchedule}
              nested
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Single task card ──

function TaskCard({
  task, isOverdue, fmtDate, updateStatus, claimTask, reassignTask,
  reassignTaskId, setReassignTaskId, reassignTab, setReassignTab, usersData, staffGroupsData,
  commentTaskId, setCommentTaskId,
  paymentTaskId, setPaymentTaskId,
  setRecordPaymentTask, loanCurrency, repaymentSchedule, nested,
}: {
  task: Task
  isOverdue: (t: Task) => boolean | undefined | string
  fmtDate: (dateStr: string) => string
  updateStatus: any
  claimTask: any
  reassignTask: any
  reassignTaskId: string | null
  setReassignTaskId: (id: string | null) => void
  reassignTab: 'individual' | 'group'
  setReassignTab: (tab: 'individual' | 'group') => void
  usersData: any
  staffGroupsData: any
  commentTaskId: string | null
  setCommentTaskId: (id: string | null) => void
  paymentTaskId: string | null
  setPaymentTaskId: (id: string | null) => void
  setRecordPaymentTask: (task: Task | null) => void
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
  nested?: boolean
}) {
  const sendReminder = useSendReminder()
  const style = STATUS_STYLES[task.status] ?? STATUS_STYLES.OPEN
  const canStart = task.status === 'OPEN'
  const canComplete = task.status === 'IN_PROGRESS'
  const canClaim = task.assignedGroupId && !task.claimedBy && task.status === 'OPEN'
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'
  const isRepayment = task.category === 'REPAYMENT'
  const hasMatchingEntry = isRepayment && repaymentSchedule?.some(
    (e) => e.dueDate?.slice(0, 10) === task.dueDate?.slice(0, 10),
  )

  return (
    <div>
      <div className={cn('p-3.5 transition-colors', isDone && 'opacity-60', !nested && 'rounded-xl border')}>
        <div className="flex items-start gap-3">
          {/* Priority dot */}
          <div className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', PRIORITY_DOT[task.priority])} />

          {/* Content */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className={cn('text-sm font-medium', isDone && 'line-through')}>{task.title}</p>
              <span className={cn('rounded-full px-2 py-px text-[10px] font-medium', style.bg, style.text)}>
                {style.label}
              </span>
              {task.category && (
                <span className="rounded-full bg-muted px-1.5 py-px text-[9px] font-medium text-muted-foreground">
                  {task.category}
                </span>
              )}
            </div>
            {task.description && (
              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{task.description}</p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              {task.assignedToName && (
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {task.assignedToName}
                </span>
              )}
              {task.assignedGroupName && (
                <span>{task.assignedGroupName}{task.claimedByName ? ` (claimed by ${task.claimedByName})` : ''}</span>
              )}
              {task.dueDate && (
                <span className={cn(
                  isOverdue(task) && 'font-medium text-red-600 dark:text-red-400',
                  isDueSoon(task) && 'font-medium text-amber-600 dark:text-amber-400',
                )}>
                  {(isOverdue(task) || isDueSoon(task)) && <AlertTriangle className="mr-0.5 inline h-3 w-3" />}
                  Due {fmtDate(task.dueDate)}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1">
            {/* Record Payment (repayment tasks that are in progress) */}
            {isRepayment && canComplete && hasMatchingEntry && loanCurrency && (
              <button
                onClick={() => setRecordPaymentTask(task)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                title="Record Payment"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Record Payment</span>
              </button>
            )}
            {/* Send Reminder (repayment tasks that are not done) */}
            {isRepayment && !isDone && (
              <button
                onClick={() => sendReminder.mutate(task.id)}
                disabled={sendReminder.isPending}
                className="inline-flex items-center gap-1 rounded p-1.5 text-muted-foreground hover:bg-amber-100 hover:text-amber-700 dark:hover:bg-amber-950/40 dark:hover:text-amber-400 disabled:opacity-50"
                title="Send Reminder"
              >
                <Bell className="h-3.5 w-3.5" />
              </button>
            )}
            {/* Payment info toggle (repayment tasks only) */}
            {task.paymentInstructions && (
              <button
                onClick={() => setPaymentTaskId(paymentTaskId === task.id ? null : task.id)}
                className={cn(
                  'rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground',
                  paymentTaskId === task.id && 'bg-muted text-foreground',
                )}
                title="Payment Instructions"
              >
                <Banknote className="h-3.5 w-3.5" />
              </button>
            )}
            {/* Comment toggle */}
            <button
              onClick={() => setCommentTaskId(commentTaskId === task.id ? null : task.id)}
              className={cn(
                'flex items-center gap-0.5 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground',
                commentTaskId === task.id && 'bg-muted text-foreground',
              )}
              title="Comments"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {task.commentCount > 0 && (
                <span className="text-[10px]">{task.commentCount}</span>
              )}
            </button>
            {/* Assign / Reassign */}
            {!isDone && (
              <div className="relative">
                <button
                  onClick={() => setReassignTaskId(reassignTaskId === task.id ? null : task.id)}
                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title={task.assignedToName ? 'Reassign' : 'Assign'}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                </button>
                {reassignTaskId === task.id && (
                  <div className="absolute right-0 top-full z-10 mt-1 w-56 rounded-lg border bg-card shadow-lg">
                    {/* Tab toggle */}
                    <div className="flex border-b">
                      <button
                        onClick={() => setReassignTab('individual')}
                        className={cn(
                          'flex-1 px-3 py-1.5 text-[11px] font-medium',
                          reassignTab === 'individual' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <User className="mr-1 inline h-3 w-3" />Individual
                      </button>
                      <button
                        onClick={() => setReassignTab('group')}
                        className={cn(
                          'flex-1 px-3 py-1.5 text-[11px] font-medium',
                          reassignTab === 'group' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <Users className="mr-1 inline h-3 w-3" />Group
                      </button>
                    </div>
                    <div className="max-h-48 overflow-y-auto py-1">
                      {reassignTab === 'individual' ? (
                        (usersData?.data ?? []).map((u: any) => (
                          <button
                            key={u.id}
                            onClick={() => {
                              reassignTask.mutate({ id: task.id, data: { assignedTo: u.id } })
                              setReassignTaskId(null)
                            }}
                            className={cn(
                              'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted',
                              task.assignedTo === u.id && 'font-medium text-primary',
                            )}
                          >
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
                              {u.firstName?.[0]}{u.lastName?.[0]}
                            </div>
                            {u.firstName} {u.lastName}
                            {task.assignedTo === u.id && <span className="ml-auto text-[10px] text-muted-foreground">current</span>}
                          </button>
                        ))
                      ) : (
                        (staffGroupsData?.data ?? []).map((g: any) => (
                          <button
                            key={g.id}
                            onClick={() => {
                              reassignTask.mutate({ id: task.id, data: { assignedGroupId: g.id } })
                              setReassignTaskId(null)
                            }}
                            className={cn(
                              'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted',
                              task.assignedGroupId === g.id && 'font-medium text-primary',
                            )}
                          >
                            <div
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
                              style={{ backgroundColor: g.colour || '#6366f1' }}
                            >
                              {g.name?.[0]}
                            </div>
                            {g.name}
                            {task.assignedGroupId === g.id && <span className="ml-auto text-[10px] text-muted-foreground">current</span>}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {canClaim && (
              <button
                onClick={() => claimTask.mutate(task.id)}
                disabled={claimTask.isPending}
                className="rounded px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
                title="Claim"
              >
                Claim
              </button>
            )}
            {canStart && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
                disabled={updateStatus.isPending}
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                title="Start"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
            )}
            {/* Mark Repayment Completed — prominent button for repayment tasks */}
            {isRepayment && canComplete && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
                disabled={updateStatus.isPending}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                title="Mark Repayment Completed"
              >
                <CheckCircle2 className="h-3 w-3" />
                Mark Paid
              </button>
            )}
            {/* Generic complete for non-repayment tasks */}
            {!isRepayment && canComplete && (
              <button
                onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
                disabled={updateStatus.isPending}
                className="rounded p-1.5 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
                title="Complete"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline payment instructions */}
      {paymentTaskId === task.id && task.paymentInstructions && (
        <div className={cn('px-4 pb-3', nested ? 'border-b' : 'rounded-b-xl border border-t-0 bg-card')}>
          <PaymentInstructions data={task.paymentInstructions} />
        </div>
      )}

      {/* Inline comment thread */}
      {commentTaskId === task.id && (
        <div className={cn('px-4 pb-3', nested ? 'border-b' : 'rounded-b-xl border border-t-0 bg-card')}>
          <TaskCommentThread taskId={task.id} />
        </div>
      )}
    </div>
  )
}

// ── Inline create form ──

function CreateTaskForm({ loanId, onClose, onCreated }: {
  loanId: string
  onClose: () => void
  onCreated: () => void
}) {
  const createTask = useCreateTask()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assignType, setAssignType] = useState<'individual' | 'group'>('individual')
  const [assignedTo, setAssignedTo] = useState('')
  const [assignedGroupId, setAssignedGroupId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState('MEDIUM')
  const [taskCategory, setTaskCategory] = useState('')

  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
  })
  const users = usersData?.data ?? []
  const { data: groupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((r) => r.data),
  })
  const groups = groupsData?.data ?? []

  const hasAssignment = assignType === 'individual' ? !!assignedTo : !!assignedGroupId

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !hasAssignment) return
    createTask.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        assignedTo: assignType === 'individual' ? assignedTo : undefined,
        assignedGroupId: assignType === 'group' ? assignedGroupId : undefined,
        loanId,
        dueDate: dueDate || undefined,
        priority,
        category: taskCategory || undefined,
      },
      { onSuccess: onCreated },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4 rounded-xl border bg-card p-4">
      <p className="mb-3 text-sm font-medium">New task</p>
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
          autoFocus
        />
        <textarea
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <div className="flex gap-1 mb-2">
          <button
            type="button"
            onClick={() => { setAssignType('individual'); setAssignedGroupId('') }}
            className={cn('h-7 rounded-md border px-2 text-[11px] font-medium', assignType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
          >
            Individual
          </button>
          <button
            type="button"
            onClick={() => { setAssignType('group'); setAssignedTo('') }}
            className={cn('h-7 rounded-md border px-2 text-[11px] font-medium', assignType === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
          >
            Group
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {assignType === 'individual' ? (
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
            >
              <option value="">Assign to...</option>
              {users.map((u: any) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={assignedGroupId}
              onChange={(e) => setAssignedGroupId(e.target.value)}
              className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
            >
              <option value="">Assign to group...</option>
              {groups.map((g: any) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          )}
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
          />
          <select
            value={taskCategory}
            onChange={(e) => setTaskCategory(e.target.value)}
            className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
          >
            <option value="">Category...</option>
            <option value="DOCUMENT">Document</option>
            <option value="REPAYMENT">Repayment</option>
            <option value="CUSTOM">Custom</option>
          </select>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-8 rounded-md px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || !hasAssignment || createTask.isPending}
          className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {createTask.isPending ? 'Creating...' : 'Create'}
        </button>
      </div>
    </form>
  )
}
