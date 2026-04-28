export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'PENDING' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type TaskCategory = 'DOCUMENT' | 'REPAYMENT' | 'WORKFLOW' | 'CUSTOM'

export interface Task {
  id: string
  title: string
  description?: string
  assignedTo: string
  assignedToName?: string
  loanId?: string
  loanCode?: string
  paymentId?: string
  lenderId?: string
  lenderName?: string
  dueDate?: string
  priority: TaskPriority
  status: TaskStatus
  completedAt?: string
  createdAt: string
  assignedRoles: string[]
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
  reminderTotalCount: number
  reminderSentCount: number
  nextReminderAt?: string
  closureReason?: TaskClosureReason
}

export type TaskClosureReason =
  | 'REPAYMENT_RECORDED'
  | 'MANUALLY_COMPLETED'
  | 'PAID_OFFLINE'
  | 'RECORDED_ELSEWHERE'
  | 'AUTO_LOAN_CLOSED'
  | 'CANCELLED'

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
  reference?: string
  notes?: string
}

export interface CreateTaskRequest {
  title: string
  description?: string
  assignedTo?: string
  assignedRoles?: string[]
  loanId?: string
  paymentId?: string
  lenderId?: string
  dueDate?: string
  priority: string
  parentTaskId?: string
  category?: string
}

export interface UpdateTaskRequest {
  title: string
  description?: string
  assignedTo?: string
  assignedRoles?: string[]
  loanId?: string
  paymentId?: string
  lenderId?: string
  dueDate?: string
  priority: string
  category?: string
}

export interface ReassignTaskRequest {
  assignedTo?: string
  assignedRoles?: string[]
}

export interface TaskSummary {
  totalPending: number
  totalOpen: number
  totalInProgress: number
  totalCompleted: number
  totalOverdue: number
  /** All leaf tasks regardless of status — drives the "All" pill so it agrees with the unfiltered list. */
  totalAll: number
  /** Active leaf tasks with no individual assignee — the claimable work pool. */
  totalUnassigned: number
  myOpen: number
  myInProgress: number
  myOverdue: number
  /** Tasks the caller has personally completed since the start of the current calendar month. */
  myCompletedThisMonth: number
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
  assignedRoles?: string[]
}
