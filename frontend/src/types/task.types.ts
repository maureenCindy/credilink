export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface Task {
  id: string
  title: string
  description?: string
  assignedTo: string
  assignedToName?: string
  assignedBy: string
  assignedByName?: string
  loanId?: string
  loanCode?: string
  dueDate?: string
  priority: TaskPriority
  status: TaskStatus
  completedAt?: string
  createdAt: string
  assignedGroupId?: string
  assignedGroupName?: string
  claimedBy?: string
  claimedByName?: string
  claimedAt?: string
}

export interface CreateTaskRequest {
  title: string
  description?: string
  assignedTo: string
  loanId?: string
  dueDate?: string
  priority: string
}

export interface UpdateTaskRequest {
  title: string
  description?: string
  assignedTo: string
  loanId?: string
  dueDate?: string
  priority: string
}

export interface TaskSummary {
  totalOpen: number
  totalInProgress: number
  totalCompleted: number
  totalOverdue: number
  myOpen: number
  myInProgress: number
}
