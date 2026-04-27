import { Fragment } from 'react'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Task } from '@/types/task.types'
import type { Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PRIORITY_STYLES } from '@/lib/task-constants'
import {
  displayState, STATE_STYLES, CATEGORY_LABELS, closureReasonLabel,
  fmtDate, relativeDay,
} from '@/components/tasks/task-display'

interface Pagination {
  page: number
  totalPages: number
  totalElements: number
  isFirst: boolean
  isLast: boolean
}

interface TaskTableProps {
  tasks: Task[]
  selectedIds: Set<string>
  allSelected: boolean
  onToggleAll: () => void
  onToggleOne: (id: string) => void
  expandedTaskId: string | null
  onToggleExpand: (id: string) => void
  getRowActions: (task: Task) => Array<{ label: string; icon: typeof Pencil; onClick: () => void; destructive?: boolean }>
  isFieldVisible: (entity: string, field: string) => boolean
  pagination: Pagination | undefined
  isFetching: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export function TaskTable({
  tasks,
  selectedIds,
  allSelected,
  onToggleAll,
  onToggleOne,
  expandedTaskId,
  onToggleExpand,
  getRowActions,
  isFieldVisible: _isFieldVisible,
  pagination,
  isFetching,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: TaskTableProps) {
  return (
    <>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-[13px]">
          <thead className="border-b bg-muted/40 text-left text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-2">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  className="h-4 w-4 rounded border-input"
                />
              </th>
              <th className="w-6 px-2 py-2"></th>
              <th className="px-2 py-2">Task</th>
              <th className="px-2 py-2">Category</th>
              <th className="px-2 py-2">Status</th>
              <th className="px-2 py-2">Due</th>
              <th className="px-2 py-2">Assignee</th>
              <th className="w-12 px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {tasks.map((task) => {
              const state = displayState(task)
              const style = STATE_STYLES[state]
              const StateIcon = style.icon
              const isDone = state === 'COMPLETED' || state === 'CANCELLED'
              const isExpanded = expandedTaskId === task.id
              const dueLabel = relativeDay(task.dueDate)

              return (
                <Fragment key={task.id}>
                  <tr
                    className={cn(
                      'cursor-pointer transition-colors hover:bg-muted/30',
                      isExpanded && 'bg-muted/30',
                      selectedIds.has(task.id) && 'bg-muted/20',
                      isDone && 'opacity-70',
                    )}
                    onClick={() => onToggleExpand(task.id)}
                  >
                    <td className="px-3 py-2.5 align-top" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(task.id)}
                        onChange={() => onToggleOne(task.id)}
                        className="h-4 w-4 rounded border-input"
                      />
                    </td>
                    <td className="px-2 py-2.5 align-top">
                      <div className="flex items-center gap-1.5">
                        {isExpanded ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_STYLES[task.priority]?.dot)} title={`${task.priority.toLowerCase()} priority`} />
                      </div>
                    </td>
                    <td className="px-2 py-2.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className={cn('font-medium', isDone && 'line-through')}>{task.title}</span>
                      </div>
                      {task.subTaskCount > 0 && (
                        <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                          {task.completedSubTaskCount}/{task.subTaskCount} sub-task{task.subTaskCount !== 1 ? 's' : ''} done
                        </p>
                      )}
                      {task.loanCode && (
                        <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                          {task.loanCode}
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
                    <td className="px-2 py-2.5 align-top" onClick={(e) => e.stopPropagation()}>
                      <RowActionMenu actions={getRowActions(task)} />
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="bg-muted/15">
                      <td colSpan={8} className="px-5 py-4">
                        <TaskDetailPanel task={task} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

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
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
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
                  onClick={() => onPageChange(Math.max(0, page - 1))}
                  className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={pagination.isLast}
                  onClick={() => onPageChange(page + 1)}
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
  )
}
