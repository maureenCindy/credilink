import { ArrowUpDown, CircleDot, Clock, CheckCircle, AlertTriangle, Hourglass } from 'lucide-react'
import { STAT_COLORS } from '@/components/common/StatCard'
import type { Task } from '@/types/task.types'

export const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Open', value: 'OPEN' },
  { label: 'In Progress', value: 'IN_PROGRESS' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' },
] as const

export const PRIORITY_FILTER_OPTIONS = [
  { label: 'All Priorities', value: '' },
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' },
  { label: 'Urgent', value: 'URGENT' },
] as const

export const CATEGORY_FILTER_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Document', value: 'DOCUMENT' },
  { label: 'Repayment', value: 'REPAYMENT' },
  { label: 'Custom', value: 'CUSTOM' },
] as const

export const CATEGORY_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Document', value: 'DOCUMENT' },
  { label: 'Repayment', value: 'REPAYMENT' },
  { label: 'Custom', value: 'CUSTOM' },
]

export const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' },
  { label: 'Urgent', value: 'URGENT' },
]

export const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'bg-muted text-muted-foreground',
  MEDIUM: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  HIGH: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  URGENT: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
}

export const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-400',
  OPEN: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  CANCELLED: 'bg-muted text-muted-foreground',
}

export const STATUS_CARD_CONFIG: { key: string; myKey?: string; label: string; icon: typeof CircleDot; color: string; bg: string }[] = [
  { key: 'totalPending', label: 'Pending', icon: Hourglass, ...STAT_COLORS.slate },
  { key: 'totalOpen', myKey: 'myOpen', label: 'Open', icon: CircleDot, ...STAT_COLORS.blue },
  { key: 'totalInProgress', myKey: 'myInProgress', label: 'In Progress', icon: Clock, ...STAT_COLORS.yellow },
  { key: 'totalCompleted', label: 'Completed', icon: CheckCircle, ...STAT_COLORS.emerald },
  { key: 'totalOverdue', myKey: 'myOverdue', label: 'Overdue', icon: AlertTriangle, ...STAT_COLORS.red },
]

export const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest First' },
  { value: 'createdAt,asc', label: 'Oldest First' },
  { value: 'dueDate,asc', label: 'Due Date (Soonest)' },
  { value: 'dueDate,desc', label: 'Due Date (Latest)' },
  { value: 'priority,desc', label: 'Highest Priority' },
  { value: 'priority,asc', label: 'Lowest Priority' },
]

export const FILTER_SECTIONS = [
  {
    key: 'sort',
    label: 'Sort',
    icon: <ArrowUpDown className="h-4 w-4" />,
    type: 'single-select' as const,
    options: SORT_OPTIONS,
  },
]

export type AssignmentType = 'individual' | 'group'

export interface TaskFormData {
  title: string
  description: string
  assignmentType: AssignmentType
  assignedTo: string
  assignedGroupId: string
  loanId: string
  dueDate: string
  priority: string
  category: string
  parentTaskId: string
}

export const EMPTY_FORM: TaskFormData = {
  title: '', description: '', assignmentType: 'individual', assignedTo: '', assignedGroupId: '', loanId: '', dueDate: '', priority: 'MEDIUM', category: '', parentTaskId: '',
}

export type { StaffGroup } from '@/types/staff-group.types'
export type { User } from '@/types/auth.types'

export function formatDueDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function isOverdue(task: Task): boolean {
  if (!task.dueDate) return false
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false
  return new Date(task.dueDate) < new Date(new Date().toDateString())
}

export function isDueSoon(task: Task): boolean {
  if (!task.dueDate) return false
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false
  if (isOverdue(task)) return false
  const dueDate = new Date(task.dueDate)
  const now = new Date(new Date().toDateString())
  const diffMs = dueDate.getTime() - now.getTime()
  const diffDays = diffMs / (1000 * 60 * 60 * 24)
  return diffDays <= 3
}
