import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { tasksApi } from '@/api/tasks.api'
import { queryKeys } from '@/lib/query-keys'
import { usePermissions } from '@/providers/PermissionProvider'
import type { Task } from '@/types/task.types'
import { cn } from '@/lib/utils'
import { PRIORITY_STYLES } from '@/lib/task-constants'
import { Plus, ClipboardList, ChevronDown, ChevronRight } from 'lucide-react'
import {
  displayState, STATE_STYLES, CATEGORY_LABELS, closureReasonLabel,
  fmtDate, relativeDay,
} from '@/components/tasks/task-display'
import { CreateTaskModal } from '@/components/tasks/CreateTaskModal'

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
        {canCreateTask && (
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-3 w-3" /> Add task
          </button>
        )}
      </div>

      {showCreate && (
        <CreateTaskModal
          defaultLoanId={loanId}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list({ loanId, parentOnly: true }) })
          }}
        />
      )}

      {visibleTasks.length === 0 && completedTasks.length === 0 ? (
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

function TaskRow({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const state = displayState(task)
  const style = STATE_STYLES[state]
  const StateIcon = style.icon
  const isDone = state === 'COMPLETED' || state === 'CANCELLED'
  const dueLabel = relativeDay(task.dueDate)

  return (
    <tr
      onClick={onOpen}
      className={cn(
        'cursor-pointer transition-colors hover:bg-muted/30',
        isDone && 'opacity-70',
      )}
    >
      <td className="px-3 py-2.5 align-top">
        <span
          className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_STYLES[task.priority]?.dot)}
          title={`${task.priority.toLowerCase()} priority`}
        />
      </td>
      <td className="px-2 py-2.5 align-top">
        <span className={cn('font-medium', isDone && 'line-through')}>{task.title}</span>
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

