import { useState, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { documentsApi } from '@/api/documents.api'
import { queryKeys } from '@/lib/query-keys'
import type { LoanDocumentResponse, LoanDocumentType } from '@/types/document.types'
import type { DocumentState } from '@/types/loan.types'
import { FileText, Download, Trash2, Upload, Plus, FileCheck } from 'lucide-react'

const DOC_TYPE_LABELS: Record<LoanDocumentType, string> = {
  AGREEMENT: 'Agreement',
  DISBURSEMENT_PROOF: 'Disbursement Proof',
  CORRESPONDENCE: 'Correspondence',
  AMENDMENT: 'Amendment',
}

const DOC_TYPES: LoanDocumentType[] = ['AGREEMENT', 'DISBURSEMENT_PROOF', 'CORRESPONDENCE', 'AMENDMENT']

interface DocumentsTabProps {
  loanId: string
  documentState?: DocumentState
  loanStatus?: string
}

export function DocumentsTab({ loanId, documentState, loanStatus }: DocumentsTabProps) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const agreementInputRef = useRef<HTMLInputElement>(null)
  const [selectedType, setSelectedType] = useState<LoanDocumentType>('AGREEMENT')
  const [dragOver, setDragOver] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const isAwaitingAgreement = loanStatus === 'AWAITING_AGREEMENT'
  const hasDraftGenerated = documentState === 'DRAFT_GENERATED'
  const needsSignedUpload = documentState === 'DRAFT_GENERATED' || documentState === 'AWAITING_SIGNED_DOC'

  const { data: docsData, isLoading } = useQuery({
    queryKey: queryKeys.documents.loan(loanId),
    queryFn: () => documentsApi.getLoanDocuments(loanId).then((r) => r.data),
  })
  const documents = docsData?.data ?? []

  const agreementDocs = documents.filter((d) => d.documentType === 'AGREEMENT')
  const otherDocs = documents.filter((d) => d.documentType !== 'AGREEMENT')

  const uploadMutation = useMutation({
    mutationFn: ({ file, type }: { file: File; type: LoanDocumentType }) =>
      documentsApi.uploadLoanDocument(loanId, file, type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => documentsApi.deleteLoanDocument(docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
      setDeleteConfirmId(null)
    },
  })

  const handleFiles = useCallback(
    (files: FileList | null, type?: LoanDocumentType) => {
      if (!files?.length) return
      const docType = type ?? selectedType
      Array.from(files).forEach((file) => uploadMutation.mutate({ file, type: docType }))
    },
    [uploadMutation, selectedType],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      handleFiles(e.dataTransfer.files)
    },
    [handleFiles],
  )

  const handleDownload = async (doc: LoanDocumentResponse) => {
    try {
      const response = await documentsApi.downloadLoanDocument(loanId, doc.id)
      const url = URL.createObjectURL(response.data)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.fileName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download document')
    }
  }

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <div>
      {/* ── Agreement section (prominent when awaiting) ── */}
      {isAwaitingAgreement && needsSignedUpload && (
        <div className="mb-6 rounded-lg border-2 border-orange-300 bg-orange-50 p-5 dark:border-orange-800 dark:bg-orange-950/20">
          <div className="mb-3 flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <p className="text-[15px] font-semibold text-orange-800 dark:text-orange-300">
              Signed agreement required
            </p>
          </div>
          <p className="mb-4 text-sm text-orange-700 dark:text-orange-400/80">
            {hasDraftGenerated
              ? 'A draft agreement has been generated from your template. Download it below, get it signed, then upload the signed copy.'
              : 'Upload the signed loan agreement to proceed with activation.'}
          </p>

          {/* Show generated draft for download */}
          {hasDraftGenerated && agreementDocs.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-medium text-orange-700 dark:text-orange-400">Generated draft:</p>
              {agreementDocs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between rounded-md border border-orange-200 bg-white px-3 py-2 dark:border-orange-800 dark:bg-orange-950/30">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-orange-500" />
                    <span className="truncate text-sm font-medium">{doc.fileName}</span>
                  </div>
                  <button
                    onClick={() => handleDownload(doc)}
                    className="shrink-0 rounded px-2 py-1 text-xs font-medium text-orange-700 hover:bg-orange-100 dark:text-orange-300"
                  >
                    <Download className="inline h-3 w-3" /> Download
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Upload signed agreement button */}
          <input
            ref={agreementInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            onChange={(e) => handleFiles(e.target.files, 'AGREEMENT')}
          />
          <button
            onClick={() => agreementInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload signed agreement'}
          </button>

          {agreementDocs.length > 0 && !hasDraftGenerated && (
            <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
              Agreement uploaded. You can now click "Confirm & Activate" in the top bar.
            </p>
          )}
        </div>
      )}

      {/* ── Completed agreement indicator ── */}
      {isAwaitingAgreement && !needsSignedUpload && agreementDocs.length > 0 && (
        <div className="mb-6 rounded-lg border border-emerald-300 bg-emerald-50 px-5 py-4 dark:border-emerald-800 dark:bg-emerald-950/20">
          <div className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-emerald-600" />
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
              Signed agreement uploaded. Click "Confirm & Activate" to proceed.
            </p>
          </div>
        </div>
      )}

      {uploadMutation.isError && (
        <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {(uploadMutation.error as any)?.response?.data?.message
            ?? (uploadMutation.error as any)?.message
            ?? 'Upload failed. Please try again.'}
        </div>
      )}

      {/* ── Other documents section ── */}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[15px] font-semibold">
          {isAwaitingAgreement ? 'Other documents' : 'Loan documents'}
        </p>
        <div className="flex items-center gap-2">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as LoanDocumentType)}
            className="h-8 rounded-md border bg-background px-2 text-xs"
          >
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>{DOC_TYPE_LABELS[t]}</option>
            ))}
          </select>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Upload className="h-3 w-3" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
        multiple
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`mb-4 cursor-pointer rounded-lg border-2 border-dashed px-7 py-7 text-center transition-colors ${
          dragOver
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary hover:bg-primary/5'
        }`}
      >
        <Plus className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
        <p className="text-[13.5px] font-medium">Drop files here or click to upload</p>
        <p className="text-xs text-muted-foreground">PDF, JPG, PNG, DOC up to 10MB</p>
      </div>

      {/* Document list */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : (isAwaitingAgreement ? otherDocs : documents).length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-muted-foreground">
            {isAwaitingAgreement ? 'No other documents uploaded yet.' : 'No documents uploaded yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {(isAwaitingAgreement ? otherDocs : documents).map((doc) => (
            <div key={doc.id} className="flex items-center justify-between rounded-lg border px-4 py-3 transition-colors hover:bg-muted/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{doc.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {DOC_TYPE_LABELS[doc.documentType]} · Uploaded {fmtDate(doc.uploadedAt)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => handleDownload(doc)}
                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Download"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                {deleteConfirmId === doc.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => deleteMutation.mutate(doc.id)}
                      disabled={deleteMutation.isPending}
                      className="rounded px-2 py-0.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setDeleteConfirmId(null)}
                      className="rounded px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleteConfirmId(doc.id)}
                    className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {deleteMutation.isError && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          Failed to delete document.
        </div>
      )}
    </div>
  )
}
