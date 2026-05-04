import { useState } from 'react'
import type { CreateTaskRequest } from '@/types/task.types'

type AssignableUser = { id: string; firstName: string; lastName: string }

type Props = {
  parentTaskId: string
  fallbackAssigneeId: string | undefined
  users: AssignableUser[]
  isSubmitting: boolean
  onSubmit: (payload: CreateTaskRequest, onDone: () => void) => void
  onCancel: () => void
}

const INITIAL = { title: '', assignedTo: '', dueDate: '', priority: 'MEDIUM' }

export function SubTaskForm({ parentTaskId, fallbackAssigneeId, users, isSubmitting, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState(INITIAL)

  return (
    <form
      className="mb-4 space-y-3 rounded-lg border bg-muted/30 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!form.title.trim()) return
        const payload: CreateTaskRequest = {
          title: form.title,
          assignedTo: form.assignedTo || fallbackAssigneeId || undefined,
          dueDate: form.dueDate || undefined,
          priority: form.priority,
          parentTaskId,
        }
        onSubmit(payload, () => setForm(INITIAL))
      }}
    >
      <input
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        placeholder="Sub-task title"
        required
        className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        autoFocus
      />
      <div className="grid grid-cols-3 gap-2">
        <select
          value={form.assignedTo}
          onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
          className="rounded-md border bg-background px-2 py-1.5 text-xs"
        >
          <option value="">Same assignee</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
          ))}
        </select>
        <input
          type="date"
          value={form.dueDate}
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          className="rounded-md border bg-background px-2 py-1.5 text-xs"
        />
        <select
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
          className="rounded-md border bg-background px-2 py-1.5 text-xs"
        >
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-8 rounded-md border px-3 text-xs font-medium hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {isSubmitting ? 'Creating...' : 'Create'}
        </button>
      </div>
    </form>
  )
}
