import { useMutation, useQuery } from '@tanstack/react-query'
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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to generate report'))
    },
  })
}

// ── Report data hooks ──

interface DateRangeParams {
  dateFrom?: string
  dateTo?: string
}

export function useInvestorStatement(params?: DateRangeParams & { investorId?: string }, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'investor-statement', params],
    queryFn: () => reportsApi.investorStatement(params).then((r) => r.data),
    enabled,
  })
}

export function usePortfolioSummary(enabled = true) {
  return useQuery({
    queryKey: ['reports', 'portfolio-summary'],
    queryFn: () => reportsApi.portfolioSummary().then((r) => r.data),
    enabled,
  })
}

export function useRepaymentScheduleReport(params?: DateRangeParams, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'repayment-schedule', params],
    queryFn: () => reportsApi.repaymentSchedule(params).then((r) => r.data),
    enabled,
  })
}

export function useCollectionsReport(params?: DateRangeParams, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'collections', params],
    queryFn: () => reportsApi.collections(params).then((r) => r.data),
    enabled,
  })
}

export function useOverdueAgingReport(enabled = true) {
  return useQuery({
    queryKey: ['reports', 'overdue-aging'],
    queryFn: () => reportsApi.overdueAging().then((r) => r.data),
    enabled,
  })
}

export function useLoanBookReport(params?: { status?: string }, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'loan-book', params],
    queryFn: () => reportsApi.loanBook(params).then((r) => r.data),
    enabled,
  })
}

export function usePaymentHistoryReport(params?: DateRangeParams, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'payment-history', params],
    queryFn: () => reportsApi.paymentHistory(params).then((r) => r.data),
    enabled,
  })
}

export function useTaskPerformanceReport(params?: DateRangeParams, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'task-performance', params],
    queryFn: () => reportsApi.taskPerformance(params).then((r) => r.data),
    enabled,
  })
}

export function useDisbursementReport(params?: DateRangeParams, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'disbursements', params],
    queryFn: () => reportsApi.disbursements(params).then((r) => r.data),
    enabled,
  })
}

export function useAuditTrailReport(params?: { entityType?: string; action?: string }, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'audit-trail', params],
    queryFn: () => reportsApi.auditTrail(params).then((r) => r.data),
    enabled,
  })
}
