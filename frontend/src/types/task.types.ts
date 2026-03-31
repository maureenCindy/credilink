export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'PENDING' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type TaskCategory = 'DOCUMENT' | 'REPAYMENT' | 'WORKFLOW' | 'CUSTOM'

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
  parentTaskId?: string
  category?: TaskCategory
  subTaskCount: number
  completedSubTaskCount: number
  commentCount: number
  attachmentCount: number
  paymentInstructions?: PaymentInstructions
  completedBy?: string
  completedByName?: string
  automationRuleId?: string
  automationRuleName?: string
}

export interface InvestorPaymentMethod {
  id: string
  investorId: string
  method: 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CASH' | 'OTHER'
  label: string
  accountName?: string
  accountNumber?: string
  bankName?: string
  branchCode?: string
  mobileProvider?: string
  currency: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface PaymentInstructions {
  lenderName: string
  lenderEmail?: string
  lenderPhone?: string
  paymentMethods: InvestorPaymentMethod[]
}

export interface CreateTaskRequest {
  title: string
  description?: string
  assignedTo?: string
  assignedGroupId?: string
  loanId?: string
  dueDate?: string
  priority: string
  parentTaskId?: string
  category?: string
}

export interface UpdateTaskRequest {
  title: string
  description?: string
  assignedTo?: string
  assignedGroupId?: string
  loanId?: string
  dueDate?: string
  priority: string
  category?: string
}

export interface ReassignTaskRequest {
  assignedTo?: string
  assignedGroupId?: string
}

export interface TaskSummary {
  totalPending: number
  totalOpen: number
  totalInProgress: number
  totalCompleted: number
  totalOverdue: number
  myOpen: number
  myInProgress: number
  myOverdue: number
}

export interface TaskComment {
  id: string
  taskId: string
  authorId: string
  authorName?: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface TaskAttachment {
  id: string
  taskId: string
  fileName: string
  fileSize: number
  mimeType?: string
  uploadedAt: string
  uploadedBy: string
  uploadedByName?: string
}

export interface TaskReminder {
  id: string
  taskId: string
  scheduledAt: string
  sentAt: string | null
  channel: string
  createdAt: string
}

export interface TaskActivityEntry {
  id: string
  userId: string | null
  action: string
  entityType: string
  entityId: string | null
  description: string | null
  createdAt: string
}

export interface BulkReassignRequest {
  taskIds: string[]
  assignedTo?: string
  assignedGroupId?: string
}
