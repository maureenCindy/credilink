import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { AdminDashboard, LoanOfficerDashboard, StaffDashboard } from '@/types/dashboard.types'

export const dashboardApi = {
  getAdminDashboard: () =>
    apiClient.get<ApiResponse<AdminDashboard>>('/dashboard/admin'),

  getLoanOfficerDashboard: () =>
    apiClient.get<ApiResponse<LoanOfficerDashboard>>('/dashboard/loan-officer'),

  getStaffDashboard: () =>
    apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff'),
}
