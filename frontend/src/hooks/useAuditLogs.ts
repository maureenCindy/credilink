import { useQuery } from '@tanstack/react-query'
import { auditApi, type AuditLogParams } from '@/api/audit.api'

export function useAuditLogs(params?: AuditLogParams) {
  return useQuery({
    queryKey: ['audit-logs', params] as const,
    queryFn: async () => {
      const { data } = await auditApi.getAuditLogs(params)
      return data
    },
  })
}
