import type { TaskStatus, TaskPriority } from '@/types/task.types'

export const STATUS_STYLES: Record<TaskStatus, { bg: string; text: string; label: string }> = {
  PENDING: { bg: 'bg-slate-100 dark:bg-slate-950/40', text: 'text-slate-600 dark:text-slate-400', label: 'Pending' },
  OPEN: { bg: 'bg-blue-100 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', label: 'Open' },
  IN_PROGRESS: { bg: 'bg-amber-100 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', label: 'Completed' },
  CANCELLED: { bg: 'bg-muted', text: 'text-muted-foreground', label: 'Cancelled' },
}

export const PRIORITY_STYLES: Record<TaskPriority, { dot: string; label: string }> = {
  LOW: { dot: 'bg-slate-400', label: 'Low' },
  MEDIUM: { dot: 'bg-blue-500', label: 'Medium' },
  HIGH: { dot: 'bg-amber-500', label: 'High' },
  URGENT: { dot: 'bg-red-500', label: 'Urgent' },
}
