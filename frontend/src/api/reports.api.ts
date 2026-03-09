import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { ReportTypesResponse, GenerateReportRequest } from '@/types/report.types'

export const reportsApi = {
  getTypes: () =>
    apiClient.get<ApiResponse<ReportTypesResponse>>('/reports/types'),

  generate: (data: GenerateReportRequest) =>
    apiClient.post<Blob>('/reports/generate', data, { responseType: 'blob' }),
}
