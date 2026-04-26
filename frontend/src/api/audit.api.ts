import apiClient from './client'
import type { PaginatedResponse } from '@/types/api.types'
import type { AuditLogEntry } from '@/types/audit.types'

export interface AuditLogParams {
  page?: number
  size?: number
  entityType?: string
  action?: string
  userId?: string
  /** YYYY-MM-DD */
  dateFrom?: string
  /** YYYY-MM-DD */
  dateTo?: string
}

export const auditApi = {
  getAuditLogs: (params?: AuditLogParams) =>
    apiClient.get<PaginatedResponse<AuditLogEntry>>('/audit-logs', { params }),
}
