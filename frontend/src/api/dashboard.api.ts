import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { AdminDashboard, UnifiedDashboard } from '@/types/dashboard.types'

export const dashboardApi = {
  /** Unified dashboard — returns all metrics, frontend gates by role */
  getUnifiedDashboard: (params?: { activityScope?: 'mine' | 'all' }) =>
    apiClient.get<ApiResponse<UnifiedDashboard>>('/dashboard/borrower', { params }),

  /** Legacy admin dashboard — used by LoanPreviewCalculatorPage */
  getAdminDashboard: () =>
    apiClient.get<ApiResponse<AdminDashboard>>('/dashboard/admin'),
}
