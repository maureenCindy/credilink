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
  | 'lenders'
  | 'loans'
  | 'repayments'
  | 'payments'
  | 'tasks'
  | 'analytics'
  | 'reports'
  | 'auditlogs'
  | 'settings'

// ── Metadata types (from GET /api/v1/permissions/metadata) ──

export interface FieldMeta {
  key: string
  label: string
  minTier: string
}

export interface ActionMeta {
  key: string
  label: string
  requires: string[]
}

export interface EntityMeta {
  label: string
  actions: ActionMeta[]
  fields: FieldMeta[]
  tiers: string[]
}

export interface PermissionMetadata {
  version: string
  tiers: string[]
  entities: Record<string, EntityMeta>
}
