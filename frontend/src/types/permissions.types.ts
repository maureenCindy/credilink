export interface EntityAccess {
  enabled: boolean
  actions: string[]
}

export type FieldTier = 'none' | 'reference' | 'basic' | 'standard' | 'full'

export interface UserPermissions {
  role: string
  isFullAccess: boolean
  staffGroupId: string | null
  staffGroupName: string | null
  featureAccess: Record<string, EntityAccess>
  fieldVisibility: Record<string, FieldTier>
}

/** Entity keys that map to nav items and route access */
export type PermissionEntity =
  | 'investors'
  | 'loans'
  | 'repayments'
  | 'payments'
  | 'tasks'
  | 'reports'
  | 'agreements'
  | 'auditlogs'
