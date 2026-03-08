export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface Task {
  id: string
  title: string
  description?: string
  assignedTo: string
  assignedBy: string
  loanId?: string
  dueDate?: string
  priority: TaskPriority
  status: TaskStatus
  completedAt?: string
  createdAt: string
}
