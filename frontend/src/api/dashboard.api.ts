import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { AdminDashboard, CalendarResponseWrapper, LoanOfficerDashboard, StaffDashboard } from '@/types/dashboard.types'

export const dashboardApi = {
  getAdminDashboard: () =>
    apiClient.get<ApiResponse<AdminDashboard>>('/dashboard/admin'),

  getLoanOfficerDashboard: () =>
    apiClient.get<ApiResponse<LoanOfficerDashboard>>('/dashboard/loan-officer'),

  getStaffDashboard: () =>
    apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff'),

  getCalendarEvents: (start: string, end: string) =>
    apiClient.get<ApiResponse<CalendarResponseWrapper>>('/dashboard/calendar', { params: { start, end } }),
}
