import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { AdminDashboard, CalendarResponseWrapper, LoanOfficerDashboard, StaffDashboard, UnifiedDashboard } from '@/types/dashboard.types'

export const dashboardApi = {
  /** Unified dashboard — returns all metrics, frontend gates by role */
  getUnifiedDashboard: () =>
    apiClient.get<ApiResponse<UnifiedDashboard>>('/dashboard/borrower'),

  // Legacy endpoints (kept for backward compat, but no longer used by main dashboard)
  getAdminDashboard: () =>
    apiClient.get<ApiResponse<AdminDashboard>>('/dashboard/admin'),

  getLoanOfficerDashboard: () =>
    apiClient.get<ApiResponse<LoanOfficerDashboard>>('/dashboard/loan-officer'),

  getStaffDashboard: () =>
    apiClient.get<ApiResponse<StaffDashboard>>('/dashboard/staff'),

  getCalendarEvents: (start: string, end: string) =>
    apiClient.get<ApiResponse<CalendarResponseWrapper>>('/dashboard/calendar', { params: { start, end } }),
}
