import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type {
  ReportTypesResponse,
  GenerateReportRequest,
  ReportJob,
  InvestorStatementResponse,
  RepaymentScheduleReportResponse,
  LoanBookReportResponse,
  PaymentHistoryReportResponse,
} from '@/types/report.types'

interface DateRangeParams {
  dateFrom?: string
  dateTo?: string
}

export const reportsApi = {
  getTypes: () =>
    apiClient.get<ApiResponse<ReportTypesResponse>>('/reports/types'),

  /** Async report generation — queues job, returns immediately. The sync `/reports/generate`
   *  endpoint was removed: every caller already uses async, and a synchronous blocking export
   *  can time out for any non-trivial dataset. */
  generateAsync: (data: GenerateReportRequest) =>
    apiClient.post<ApiResponse<ReportJob>>('/reports/generate-async', data),

  /** List report jobs */
  getJobs: (page = 0, size = 20) =>
    apiClient.get<ApiResponse<ReportJob[]>>('/reports/jobs', { params: { page, size } }),

  /** Get single job status */
  getJob: (id: string) =>
    apiClient.get<ApiResponse<ReportJob>>(`/reports/jobs/${id}`),

  /** Download completed report */
  downloadJob: (id: string) =>
    apiClient.get<Blob>(`/reports/jobs/${id}/download`, { responseType: 'blob' }),

  getFields: (reportType: string) =>
    apiClient.get<ApiResponse<string[]>>(`/reports/fields/${reportType}`),

  // ── Data endpoints ──

  investorStatement: (params?: DateRangeParams & { investorId?: string }) =>
    apiClient.get<ApiResponse<InvestorStatementResponse[]>>('/reports/lender-statement', { params }),

  repaymentSchedule: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<RepaymentScheduleReportResponse>>('/reports/repayment-schedule', { params }),

  loanBook: (params?: DateRangeParams & { status?: string }) =>
    apiClient.get<ApiResponse<LoanBookReportResponse>>('/reports/loan-book', { params }),

  paymentHistory: (params?: DateRangeParams) =>
    apiClient.get<ApiResponse<PaymentHistoryReportResponse>>('/reports/payment-history', { params }),
}
