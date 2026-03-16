import { useState } from 'react'
import { useSubTasks, useUpdateTaskStatus } from '@/hooks/useTasks'
import { TaskCommentThread } from './TaskCommentThread'
import type { Task } from '@/types/task.types'
import { cn } from '@/lib/utils'
import { ChevronDown, ChevronRight, MessageSquare, CheckCircle2, Play, ListTree } from 'lucide-react'

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  OPEN: { bg: 'bg-blue-100 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', label: 'Open' },
  IN_PROGRESS: { bg: 'bg-amber-100 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', label: 'Completed' },
  CANCELLED: { bg: 'bg-muted', text: 'text-muted-foreground', label: 'Cancelled' },
}

const PRIORITY_DOT: Record<string, string> = {
  LOW: 'bg-slate-400',
  MEDIUM: 'bg-blue-500',
  HIGH: 'bg-amber-500',
  URGENT: 'bg-red-500',
}

interface TaskDetailPanelProps {
  task: Task
}

export function TaskDetailPanel({ task }: TaskDetailPanelProps) {
  const [showComments, setShowComments] = useState(false)
  const [showSubTasks, setShowSubTasks] = useState(task.subTaskCount > 0)
  const { data: subTasksData } = useSubTasks(showSubTasks ? task.id : '')
  const updateStatus = useUpdateTaskStatus()

  const subTasks = subTasksData?.data ?? []

  return (
    <div className="border-t bg-muted/20 px-4 py-4">
      <div className="space-y-4">
        {/* Task details */}
        {task.description && (
          <p className="text-xs text-muted-foreground">{task.description}</p>
        )}

        {/* Sub-tasks section */}
        {task.subTaskCount > 0 && (
          <div>
            <button
              onClick={() => setShowSubTasks(!showSubTasks)}
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {showSubTasks ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              <ListTree className="h-3.5 w-3.5" />
              {task.subTaskCount} sub-task{task.subTaskCount !== 1 ? 's' : ''}
            </button>
            {showSubTasks && subTasks.length > 0 && (
              <div className="mt-2 space-y-1.5 pl-5">
                {subTasks.map((sub) => {
                  const style = STATUS_STYLES[sub.status] ?? STATUS_STYLES.OPEN
                  const isDone = sub.status === 'COMPLETED' || sub.status === 'CANCELLED'
                  return (
                    <div key={sub.id} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                      <div className={cn('h-1.5 w-1.5 shrink-0 rounded-full', PRIORITY_DOT[sub.priority])} />
                      <span className={cn('flex-1 text-xs', isDone && 'line-through text-muted-foreground')}>
                        {sub.title}
                      </span>
                      <span className={cn('rounded-full px-1.5 py-px text-[9px] font-medium', style.bg, style.text)}>
                        {style.label}
                      </span>
                      {sub.dueDate && (
                        <span className="text-[10px] text-muted-foreground">{sub.dueDate}</span>
                      )}
                      {sub.status === 'OPEN' && (
                        <button
                          onClick={() => updateStatus.mutate({ id: sub.id, status: 'IN_PROGRESS' })}
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="Start"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                      )}
                      {sub.status === 'IN_PROGRESS' && (
                        <button
                          onClick={() => updateStatus.mutate({ id: sub.id, status: 'COMPLETED' })}
                          className="rounded p-1 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
                          title="Complete"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Comments section */}
        <div>
          <button
            onClick={() => setShowComments(!showComments)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {showComments ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <MessageSquare className="h-3.5 w-3.5" />
            {task.commentCount} comment{task.commentCount !== 1 ? 's' : ''}
          </button>
          {showComments && (
            <div className="mt-2 pl-5">
              <TaskCommentThread taskId={task.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
