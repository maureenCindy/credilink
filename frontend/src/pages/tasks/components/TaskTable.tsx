import { RowActionMenu } from '@/components/common/RowActionMenu'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import {
  AlertTriangle,
  ListTree, MessageSquare, Paperclip,
} from 'lucide-react'
import type { Task } from '@/types/task.types'
import type { Pencil } from 'lucide-react'
import { PRIORITY_COLORS, STATUS_COLORS, formatDueDate, isOverdue, isDueSoon } from './task-constants'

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
  isFieldVisible,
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
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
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
                  onClick={() => onToggleExpand(task.id)}
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(task.id)}
                      onChange={() => onToggleOne(task.id)}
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
