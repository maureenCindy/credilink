import { X } from 'lucide-react'
import type { Task } from '@/types/task.types'
import type { User } from '@/types/auth.types'
import type { StaffGroup } from '@/types/staff-group.types'
import type { AssignmentType } from './task-constants'

interface ReassignForm {
  assignmentType: AssignmentType
  assignedTo: string
  assignedRole: string
}

interface ReassignTaskModalProps {
  task: Task
  form: ReassignForm
  onFormChange: (form: ReassignForm) => void
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
  onClose: () => void
  users: User[]
  staffGroups: StaffGroup[]
  isSubmitting: boolean
}

export function ReassignTaskModal({
  task,
  form,
  onFormChange,
  onSubmit,
  onClose,
  users,
  staffGroups,
  isSubmitting,
}: ReassignTaskModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-lg border bg-card p-6 shadow-lg">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-semibold">Reassign Task</h2>
        <p className="mt-1 text-sm text-muted-foreground">Reassign "{task.title}"</p>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div>
            <label className="text-sm font-medium">Assign To</label>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => onFormChange({ ...form, assignmentType: 'individual', assignedRole: '' })}
                className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'individual' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                Individual
              </button>
              <button
                type="button"
                onClick={() => onFormChange({ ...form, assignmentType: 'role', assignedTo: '' })}
                className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${form.assignmentType === 'role' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                Role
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
                value={form.assignedRole}
                onChange={(e) => onFormChange({ ...form, assignedRole: e.target.value })}
                required
                className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select role...</option>
                {staffGroups.map((g) => (
                  <option key={g.id} value={g.name}>{g.name}</option>
                ))}
              </select>
            )}
            {form.assignmentType === 'role' && (
              <p className="mt-1 text-xs text-muted-foreground">
                Any member with this role can claim the task
              </p>
            )}
          </div>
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
              {isSubmitting ? 'Reassigning...' : 'Reassign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
