import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { documentsApi } from '@/api/documents.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to upload KYC document'))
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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete KYC document'))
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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to upload loan document'))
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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete loan document'))
    },
  })
}

// ── Download Helpers ─────────────────────────────────────────────────

export async function downloadKycDocument(investorId: string, documentId: string, fileName: string) {
  try {
    const res = await documentsApi.downloadKycDocument(investorId, documentId)
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch {
    toast.error('Failed to download KYC document')
  }
}

export async function downloadLoanDocument(loanId: string, documentId: string, fileName: string) {
  try {
    const res = await documentsApi.downloadLoanDocument(loanId, documentId)
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch {
    toast.error('Failed to download loan document')
  }
}
