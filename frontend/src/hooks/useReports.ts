import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { reportsApi } from '@/api/reports.api'
import type { GenerateReportRequest } from '@/types/report.types'
import { getErrorMessage } from '@/lib/api-error'

export function useReportTypes() {
  return useQuery({
    queryKey: ['reports', 'types'],
    queryFn: () => reportsApi.getTypes().then((res) => res.data),
  })
}

/** Async report generation — queues job, refreshes job list */
export function useGenerateReportAsync() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: GenerateReportRequest) =>
      reportsApi.generateAsync(data).then((res) => res.data.data),
    onSuccess: () => {
      toast.info('Report queued — you\'ll be notified when it\'s ready.')
      queryClient.invalidateQueries({ queryKey: ['report-jobs'] })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to queue report'))
    },
  })
}

/** List of report jobs — auto-refreshes while any job is pending */
export function useReportJobs() {
  return useQuery({
    queryKey: ['report-jobs'],
    queryFn: () => reportsApi.getJobs().then((res) => res.data),
    refetchInterval: (query) => {
      const jobs = query.state.data?.data ?? []
      const hasPending = jobs.some((j) => j.status === 'QUEUED' || j.status === 'PROCESSING')
      return hasPending ? 3000 : false // poll every 3s while jobs are pending, stop when all done
    },
  })
}

/** Download a completed report job */
export function useDownloadReport() {
  return useMutation({
    mutationFn: async (job: { id: string; fileName: string | null }) => {
      const blob = await reportsApi.downloadJob(job.id)
      const url = URL.createObjectURL(blob.data)
      const a = document.createElement('a')
      a.href = url
      a.download = job.fileName || 'report'
      a.click()
      URL.revokeObjectURL(url)
    },
    onSuccess: () => {
      toast.success('Report downloaded')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to download report'))
    },
  })
}
