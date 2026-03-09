import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { reportsApi } from '@/api/reports.api'
import type { GenerateReportRequest } from '@/types/report.types'

export function useReportTypes() {
  return useQuery({
    queryKey: ['reports', 'types'],
    queryFn: () => reportsApi.getTypes().then((res) => res.data),
  })
}

export function useGenerateReport() {
  return useMutation({
    mutationFn: (data: GenerateReportRequest) => reportsApi.generate(data),
    onSuccess: (blob, variables) => {
      const extension = variables.format.toLowerCase() === 'xlsx' ? 'xlsx' : variables.format.toLowerCase() === 'pdf' ? 'pdf' : 'csv'
      const filename = `${variables.type.toLowerCase()}_report.${extension}`
      const url = URL.createObjectURL(blob.data)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Report downloaded')
    },
    onError: () => {
      toast.error('Failed to generate report')
    },
  })
}
