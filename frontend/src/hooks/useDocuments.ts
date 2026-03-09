import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { documentsApi } from '@/api/documents.api'
import { queryKeys } from '@/lib/query-keys'

// ── KYC Documents ────────────────────────────────────────────────────

export function useKycDocuments(investorId: string) {
  return useQuery({
    queryKey: queryKeys.documents.kyc(investorId),
    queryFn: () => documentsApi.getKycDocuments(investorId).then((res) => res.data),
    enabled: !!investorId,
  })
}

export function useUploadKycDocument(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ file, documentType }: { file: File; documentType: string }) =>
      documentsApi.uploadKycDocument(investorId, file, documentType).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.kyc(investorId) })
      toast.success('KYC document uploaded successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to upload KYC document'
      toast.error(message)
    },
  })
}

export function useDeleteKycDocument(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (documentId: string) =>
      documentsApi.deleteKycDocument(documentId).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.kyc(investorId) })
      toast.success('KYC document deleted successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to delete KYC document'
      toast.error(message)
    },
  })
}

// ── Loan Documents ───────────────────────────────────────────────────

export function useLoanDocuments(loanId: string) {
  return useQuery({
    queryKey: queryKeys.documents.loan(loanId),
    queryFn: () => documentsApi.getLoanDocuments(loanId).then((res) => res.data),
    enabled: !!loanId,
  })
}

export function useUploadLoanDocument(loanId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ file, documentType }: { file: File; documentType: string }) =>
      documentsApi.uploadLoanDocument(loanId, file, documentType).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
      toast.success('Loan document uploaded successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to upload loan document'
      toast.error(message)
    },
  })
}

export function useDeleteLoanDocument(loanId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (documentId: string) =>
      documentsApi.deleteLoanDocument(documentId).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
      toast.success('Loan document deleted successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to delete loan document'
      toast.error(message)
    },
  })
}

// ── Download Helpers ─────────────────────────────────────────────────

export function downloadKycDocument(investorId: string, documentId: string, fileName: string) {
  return documentsApi.downloadKycDocument(investorId, documentId).then((res) => {
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  })
}

export function downloadLoanDocument(loanId: string, documentId: string, fileName: string) {
  return documentsApi.downloadLoanDocument(loanId, documentId).then((res) => {
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  })
}
