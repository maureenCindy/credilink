export type DataSection = 'PERSONAL_INFO' | 'CONTACT' | 'BANKING' | 'PREFERENCES' | 'STATUS'
export type ExportFormat = 'CSV' | 'XLSX'

export interface SectionInfo {
  key: DataSection
  label: string
  fields: FieldInfo[]
}

export interface FieldInfo {
  name: string
  header: string
  required: boolean
}

export interface ExportRequest {
  sections: DataSection[]
  format: ExportFormat
  filters?: {
    status?: string
    search?: string
    nationality?: string
  }
}

export interface ImportResult {
  totalRows: number
  successCount: number
  errorCount: number
  errors: ImportRowError[]
}

export interface ImportRowError {
  row: number
  field?: string
  message: string
}
