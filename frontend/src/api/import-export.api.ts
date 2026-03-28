import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type {
  SectionInfo,
  ExportRequest,
  ExportFormat,
  ImportResult,
} from '@/types/import-export.types'

export const importExportApi = {
  getAllowedSections: () =>
    apiClient.get<ApiResponse<{ sections: SectionInfo[] }>>('/lenders/io/sections'),

  exportInvestors: (data: ExportRequest) =>
    apiClient.post('/lenders/io/export', data, { responseType: 'blob' }),

  downloadTemplate: (format: ExportFormat = 'CSV') =>
    apiClient.get('/lenders/io/import/template', {
      params: { format },
      responseType: 'blob',
    }),

  importInvestors: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<ImportResult>>('/lenders/io/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}
