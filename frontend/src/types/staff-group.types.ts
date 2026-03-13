export interface StaffGroupMember {
  id: string
  userId: string
  userName?: string
  role?: string
  joinedAt?: string
}

export interface EntityAccess {
  enabled: boolean
  actions: string[]
}

export interface StaffGroup {
  id: string
  name: string
  description?: string
  colour: string
  isSystem: boolean
  featureAccess: Record<string, EntityAccess>
  fieldVisibility: Record<string, string>
  members: StaffGroupMember[]
  assignedStaffCount: number
  createdAt: string
  /** @deprecated Legacy field — kept for StaffGroupListPage until migrated */
  permissions?: string[]
}

export interface CreateStaffGroupRequest {
  name: string
  description?: string
  colour?: string
  isSystem?: boolean
  featureAccess?: Record<string, EntityAccess>
  fieldVisibility?: Record<string, string>
  memberIds: string[]
  /** @deprecated Legacy field */
  permissions?: string[]
}

export interface UpdateStaffGroupRequest {
  name: string
  description?: string
  colour?: string
  featureAccess?: Record<string, EntityAccess>
  fieldVisibility?: Record<string, string>
  memberIds: string[]
  /** @deprecated Legacy field */
  permissions?: string[]
}

/** @deprecated Legacy permissions — StaffGroupListPage still uses this until migrated to entity-based model */
export const AVAILABLE_PERMISSIONS = [
  { value: 'READ_LOAN', label: 'Read Loans', category: 'Loans' },
  { value: 'CREATE_LOAN', label: 'Create Loans', category: 'Loans' },
  { value: 'UPDATE_LOAN', label: 'Update Loans', category: 'Loans' },
  { value: 'DELETE_LOAN', label: 'Delete Loans', category: 'Loans' },
  { value: 'INITIATE_REPAYMENT', label: 'Initiate Repayment', category: 'Loans' },
  { value: 'APPROVE_REPAYMENT', label: 'Approve Repayment', category: 'Loans' },
  { value: 'READ_INVESTOR', label: 'Read Investors', category: 'Investors' },
  { value: 'CREATE_INVESTOR', label: 'Create Investors', category: 'Investors' },
  { value: 'UPDATE_INVESTOR', label: 'Update Investors', category: 'Investors' },
  { value: 'DELETE_INVESTOR', label: 'Delete Investors', category: 'Investors' },
  { value: 'READ_PAYMENT', label: 'Read Payments', category: 'Payments' },
  { value: 'CREATE_PAYMENT', label: 'Create Payments', category: 'Payments' },
  { value: 'APPROVE_PAYMENT', label: 'Approve Payments', category: 'Payments' },
  { value: 'MANAGE_DOCUMENTS', label: 'Manage Documents', category: 'Documents' },
  { value: 'VIEW_REPORTS', label: 'View Reports', category: 'Reports' },
  { value: 'EXPORT_DATA', label: 'Export Data', category: 'Reports' },
]
