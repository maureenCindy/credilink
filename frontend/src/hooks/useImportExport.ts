import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { importExportApi } from '@/api/import-export.api'
import { queryKeys } from '@/lib/query-keys'
import type { ExportRequest, ExportFormat } from '@/types/import-export.types'
import { getErrorMessage } from '@/lib/api-error'

export function useAllowedSections() {
  return useQuery({
    queryKey: queryKeys.importExport.sections,
    queryFn: () => importExportApi.getAllowedSections().then((res) => res.data.data.sections),
  })
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function useExportLenders() {
  return useMutation({
    mutationFn: async (request: ExportRequest) => {
      const res = await importExportApi.exportInvestors(request)
      return res.data as Blob
    },
    onSuccess: (blob, request) => {
      const ext = request.format === 'XLSX' ? 'xlsx' : 'csv'
      downloadBlob(blob, `lenders_export.${ext}`)
      toast.success('Export downloaded successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to export lenders'))
    },
  })
}

/** @deprecated Use useExportLenders instead */
export const useExportInvestors = useExportLenders

export function useDownloadTemplate() {
  return useMutation({
    mutationFn: async (format: ExportFormat) => {
      const res = await importExportApi.downloadTemplate(format)
      return { blob: res.data as Blob, format }
    },
    onSuccess: ({ blob, format }) => {
      const ext = format === 'XLSX' ? 'xlsx' : 'csv'
      downloadBlob(blob, `lenders_import_template.${ext}`)
      toast.success('Template downloaded')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to download template'))
    },
  })
}

export function useImportLenders() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (file: File) =>
      importExportApi.importInvestors(file).then((res) => res.data.data),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      if (result.errorCount > 0) {
        toast.warning(`${result.successCount} imported, ${result.errorCount} row(s) had errors`)
      } else {
        toast.success(`${result.successCount} lender(s) imported successfully`)
      }
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to import lenders'))
    },
  })
}

/** @deprecated Use useImportLenders instead */
export const useImportInvestors = useImportLenders
