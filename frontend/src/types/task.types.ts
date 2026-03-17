export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type TaskCategory = 'DOCUMENT' | 'REPAYMENT' | 'CUSTOM'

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
  commentCount: number
  attachmentCount: number
  paymentInstructions?: PaymentInstructions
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
  investorName: string
  investorEmail?: string
  investorPhone?: string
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
}

export interface ReassignTaskRequest {
  assignedTo?: string
  assignedGroupId?: string
}

export interface TaskSummary {
  totalOpen: number
  totalInProgress: number
  totalCompleted: number
  totalOverdue: number
  myOpen: number
  myInProgress: number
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
