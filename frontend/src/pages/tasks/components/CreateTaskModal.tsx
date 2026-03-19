import { X } from 'lucide-react'
import type { Task } from '@/types/task.types'
import type { User } from '@/types/auth.types'
import type { StaffGroup } from '@/types/staff-group.types'
import { PRIORITY_OPTIONS, CATEGORY_OPTIONS } from './task-constants'
import type { TaskFormData } from './task-constants'

interface CreateTaskModalProps {
  editingTask: Task | null
  form: TaskFormData
  onFormChange: (form: TaskFormData) => void
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
  onClose: () => void
  users: User[]
  staffGroups: StaffGroup[]
  parentTasks: Task[]
  isSubmitting: boolean
}

export function CreateTaskModal({
  editingTask,
  form,
  onFormChange,
  onSubmit,
  onClose,
  users,
  staffGroups,
  parentTasks,
  isSubmitting,
}: CreateTaskModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="relative w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-lg border bg-card p-6 shadow-lg">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-semibold">{editingTask ? 'Edit Task' : 'Create Task'}</h2>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div>
            <label className="text-sm font-medium">Title</label>
            <input
              value={form.title}
              onChange={(e) => onFormChange({ ...form, title: e.target.value })}
              required
              className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Task title"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => onFormChange({ ...form, description: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Optional description..."
            />
          </div>
          <div>
            <label className="text-sm font-medium">Assign To</label>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => onFormChange({ ...form, assignmentType: 'individual', assignedGroupId: '' })}
                className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                Individual
              </button>
              <button
                type="button"
                onClick={() => onFormChange({ ...form, assignmentType: 'group', assignedTo: '' })}
                className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'group' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                Group
              </button>
            </div>
            {form.assignmentType === 'individual' ? (
              <select
                value={form.assignedTo}
                onChange={(e) => onFormChange({ ...form, assignedTo: e.target.value })}
                required
                className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select user...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                ))}
              </select>
            ) : (
              <select
                value={form.assignedGroupId}
                onChange={(e) => onFormChange({ ...form, assignedGroupId: e.target.value })}
                required
                className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select group...</option>
                {staffGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => onFormChange({ ...form, priority: e.target.value })}
                required
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                {PRIORITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => onFormChange({ ...form, dueDate: e.target.value })}
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => onFormChange({ ...form, category: e.target.value })}
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                {CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          {!editingTask && (
            <div>
              <label className="text-sm font-medium">Parent Task</label>
              <select
                value={form.parentTaskId}
                onChange={(e) => onFormChange({ ...form, parentTaskId: e.target.value })}
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">None (top-level task)</option>
                {parentTasks.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                Optionally nest this task under an existing parent task
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {editingTask ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
