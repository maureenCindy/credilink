import { useState, useMemo, Fragment } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { tasksApi } from '@/api/tasks.api'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { queryKeys } from '@/lib/query-keys'
import { useCreateTask, useSubTasks } from '@/hooks/useTasks'
import type { Task } from '@/types/task.types'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { cn } from '@/lib/utils'
import { PRIORITY_STYLES } from '@/lib/task-constants'
import { Plus, ClipboardList, ChevronDown, ChevronRight } from 'lucide-react'
import {
  displayState, STATE_STYLES, CATEGORY_LABELS, closureReasonLabel,
  fmtDate, relativeDay, TaskDetailBody,
} from '@/components/tasks/task-display'

interface TasksTabProps {
  loanId: string
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
}

export function TasksTab({ loanId, loanCurrency, repaymentSchedule }: TasksTabProps) {
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [showCompleted, setShowCompleted] = useState(false)
  const [, setSearchParams] = useSearchParams()
  const goToScheduleTab = () => setSearchParams({}, { replace: false })

  const { data: tasksData, isLoading } = useQuery({
    queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }),
    queryFn: () => tasksApi.getAll({ loanId, parentOnly: true, size: 100 }).then((r) => r.data),
  })
  const tasks = tasksData?.data ?? []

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

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-muted/40" />
        ))}
      </div>
    )
  }

  const visibleTasks = showCompleted ? [...activeTasks, ...completedTasks] : activeTasks

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {counts.overdue > 0 && (
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {counts.overdue} overdue
          </span>
        )}
        {counts.inProgress > 0 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            {counts.inProgress} in progress
          </span>
        )}
        {counts.open > 0 && (
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
            {counts.open} open
          </span>
        )}
        {counts.scheduled > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
            {counts.scheduled} scheduled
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

      {visibleTasks.length === 0 && completedTasks.length === 0 ? (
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
                  <TaskRows
                    key={task.id}
                    task={task}
                    expandedId={expandedId}
                    setExpandedId={setExpandedId}
                    loanCurrency={loanCurrency}
                    repaymentSchedule={repaymentSchedule}
                    onGoToSchedule={goToScheduleTab}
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

// ── A task row plus (optionally) its sub-task rows and its expanded detail panel ──

function TaskRows({
  task, expandedId, setExpandedId, loanCurrency, repaymentSchedule, onGoToSchedule,
}: {
  task: Task
  expandedId: string | null
  setExpandedId: (id: string | null) => void
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
  onGoToSchedule: () => void
}) {
  const isExpanded = expandedId === task.id
  const hasSubtasks = task.subTaskCount > 0
  const [subsOpen, setSubsOpen] = useState(true)
  const { data: subTasksData } = useSubTasks(hasSubtasks ? task.id : '')
  const subTasks = subTasksData?.data ?? []

  return (
    <>
      <TaskRow
        task={task}
        depth={0}
        isExpanded={isExpanded}
        onToggleExpand={() => setExpandedId(isExpanded ? null : task.id)}
        hasChildren={hasSubtasks}
        childrenOpen={subsOpen}
        onToggleChildren={() => setSubsOpen((v) => !v)}
      />
      {isExpanded && (
        <tr className="bg-muted/15">
          <td colSpan={6} className="px-5 py-4">
            <TaskDetailBody
              task={task}
              loanCurrency={loanCurrency}
              repaymentSchedule={repaymentSchedule}
              onGoToSchedule={onGoToSchedule}
            />
          </td>
        </tr>
      )}
      {hasSubtasks && subsOpen && subTasks.map((sub) => {
        const subExpanded = expandedId === sub.id
        return (
          <Fragment key={sub.id}>
            <TaskRow
              task={sub}
              depth={1}
              isExpanded={subExpanded}
              onToggleExpand={() => setExpandedId(subExpanded ? null : sub.id)}
              hasChildren={false}
              childrenOpen={false}
              onToggleChildren={() => {}}
            />
            {subExpanded && (
              <tr className="bg-muted/15">
                <td colSpan={6} className="px-5 py-4">
                  <TaskDetailBody
                    task={sub}
                    loanCurrency={loanCurrency}
                    repaymentSchedule={repaymentSchedule}
                    onGoToSchedule={onGoToSchedule}
                  />
                </td>
              </tr>
            )}
          </Fragment>
        )
      })}
    </>
  )
}

// ── A single row ──

function TaskRow({
  task, depth, isExpanded, onToggleExpand, hasChildren, childrenOpen, onToggleChildren,
}: {
  task: Task
  depth: number
  isExpanded: boolean
  onToggleExpand: () => void
  hasChildren: boolean
  childrenOpen: boolean
  onToggleChildren: () => void
}) {
  const state = displayState(task)
  const style = STATE_STYLES[state]
  const StateIcon = style.icon
  const isDone = state === 'COMPLETED' || state === 'CANCELLED'
  const dueLabel = relativeDay(task.dueDate)

  return (
    <tr
      className={cn(
        'cursor-pointer transition-colors hover:bg-muted/30',
        isExpanded && 'bg-muted/30',
        isDone && 'opacity-70',
      )}
      onClick={onToggleExpand}
    >
      <td className="px-3 py-2.5 align-top">
        <div className="flex items-center gap-1.5">
          {isExpanded ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
          <span className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_STYLES[task.priority]?.dot)} title={`${task.priority.toLowerCase()} priority`} />
        </div>
      </td>
      <td className="px-2 py-2.5 align-top" style={{ paddingLeft: depth ? `${depth * 1.25 + 0.5}rem` : undefined }}>
        <div className="flex items-center gap-1.5">
          {hasChildren && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onToggleChildren() }}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              title={childrenOpen ? 'Collapse sub-tasks' : 'Expand sub-tasks'}
            >
              {childrenOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          )}
          <span className={cn('font-medium', isDone && 'line-through')}>{task.title}</span>
        </div>
        {hasChildren && (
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
        {task.assignedToName ?? (task.assignedRole ? `Role: ${task.assignedRole}` : <span className="text-muted-foreground">—</span>)}
      </td>
    </tr>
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
  const [assignType, setAssignType] = useState<'individual' | 'role'>('individual')
  const [assignedTo, setAssignedTo] = useState('')
  const [assignedRole, setAssignedRole] = useState('')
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

  const hasAssignment = assignType === 'individual' ? !!assignedTo : !!assignedRole

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !hasAssignment) return
    createTask.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        assignedTo: assignType === 'individual' ? assignedTo : undefined,
        assignedRole: assignType === 'role' ? assignedRole : undefined,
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
        <div className="mb-2 flex gap-1">
          <button
            type="button"
            onClick={() => { setAssignType('individual'); setAssignedRole('') }}
            className={cn('h-7 rounded-md border px-2 text-[11px] font-medium', assignType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
          >
            Individual
          </button>
          <button
            type="button"
            onClick={() => { setAssignType('role'); setAssignedTo('') }}
            className={cn('h-7 rounded-md border px-2 text-[11px] font-medium', assignType === 'role' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
          >
            Role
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
              value={assignedRole}
              onChange={(e) => setAssignedRole(e.target.value)}
              className="h-9 rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary"
            >
              <option value="">Assign to role...</option>
              {groups.map((g: any) => (
                <option key={g.id} value={g.name}>{g.name}</option>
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
