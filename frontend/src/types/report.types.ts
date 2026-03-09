export interface ReportTypeInfo {
  type: string
  label: string
  description: string
}

export interface ReportTypesResponse {
  reportTypes: ReportTypeInfo[]
  allowedFormats: string[]
}

export interface GenerateReportRequest {
  type: string
  format: string
  dateFrom?: string
  dateTo?: string
  currency?: string
}
