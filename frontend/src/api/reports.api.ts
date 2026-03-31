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
  DisbursementReportResponse,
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

  getFields: (reportType: string) =>
    apiClient.get<ApiResponse<string[]>>(`/reports/fields/${reportType}`),

  // ── Data endpoints ──

  investorStatement: (params?: DateRangeParams & { investorId?: string }) =>
    apiClient.get<ApiResponse<InvestorStatementResponse[]>>('/reports/lender-statement', { params }),

  portfolioSummary: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<PortfolioSummaryResponse>>('/reports/portfolio-summary', { params }),

  repaymentSchedule: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<RepaymentScheduleReportResponse>>('/reports/repayment-schedule', { params }),

  collections: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<CollectionsReportResponse>>('/reports/collections', { params }),

  overdueAging: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<OverdueAgingReportResponse>>('/reports/overdue-aging', { params }),

  loanBook: (params?: DateRangeParams & { status?: string }) =>
    apiClient.get<ApiResponse<LoanBookReportResponse>>('/reports/loan-book', { params }),

  paymentHistory: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<PaymentHistoryReportResponse>>('/reports/payment-history', { params }),

  disbursements: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<DisbursementReportResponse>>('/reports/disbursements', { params }),
}
