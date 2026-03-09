export interface AuditLogEntry {
  id: string
  userId: string
  userEmail?: string
  action: string
  entityType: string
  entityId: string
  description: string
  beforeState: string | null
  afterState: string | null
  createdAt: string
}
