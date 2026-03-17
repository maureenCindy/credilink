import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type {
  ReportTypesResponse,
  GenerateReportRequest,
  InvestorStatementResponse,
  PortfolioSummaryResponse,
  RepaymentScheduleReportResponse,
  CollectionsReportResponse,
  OverdueAgingReportResponse,
  LoanBookReportResponse,
  PaymentHistoryReportResponse,
  TaskPerformanceReportResponse,
  DisbursementReportResponse,
  AuditTrailReportResponse,
} from '@/types/report.types'

interface DateRangeParams {
  dateFrom?: string
  dateTo?: string
}

export const reportsApi = {
  getTypes: () =>
    apiClient.get<ApiResponse<ReportTypesResponse>>('/reports/types'),

  generate: (data: GenerateReportRequest) =>
    apiClient.post<Blob>('/reports/generate', data, { responseType: 'blob' }),

  // ── Data endpoints ──

  investorStatement: (params?: DateRangeParams & { investorId?: string }) =>
    apiClient.get<ApiResponse<InvestorStatementResponse[]>>('/reports/investor-statement', { params }),

  portfolioSummary: () =>
    apiClient.get<ApiResponse<PortfolioSummaryResponse>>('/reports/portfolio-summary'),

  repaymentSchedule: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<RepaymentScheduleReportResponse>>('/reports/repayment-schedule', { params }),

  collections: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<CollectionsReportResponse>>('/reports/collections', { params }),

  overdueAging: () =>
    apiClient.get<ApiResponse<OverdueAgingReportResponse>>('/reports/overdue-aging'),

  loanBook: (params?: { status?: string }) =>
    apiClient.get<ApiResponse<LoanBookReportResponse>>('/reports/loan-book', { params }),

  paymentHistory: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<PaymentHistoryReportResponse>>('/reports/payment-history', { params }),

  taskPerformance: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<TaskPerformanceReportResponse>>('/reports/task-performance', { params }),

  disbursements: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<DisbursementReportResponse>>('/reports/disbursements', { params }),

  auditTrail: (params?: { entityType?: string; action?: string }) =>
    apiClient.get<ApiResponse<AuditTrailReportResponse>>('/reports/audit-trail', { params }),
}
