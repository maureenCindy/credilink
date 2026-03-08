import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { PlanUsage, Tenant } from '@/types/tenant.types'

export const tenantApi = {
  getCurrent: () =>
    apiClient.get<ApiResponse<Tenant>>('/tenants/me'),

  getUsage: () =>
    apiClient.get<ApiResponse<PlanUsage>>('/tenants/me/usage'),
}
