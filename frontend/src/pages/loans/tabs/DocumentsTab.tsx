import { useState, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { documentsApi } from '@/api/documents.api'
import { usePrepareAgreement } from '@/hooks/useLoans'
import { queryKeys } from '@/lib/query-keys'
import type { LoanDocumentResponse, LoanDocumentType } from '@/types/document.types'
import type { DocumentState } from '@/types/loan.types'
import { FileText, Download, Trash2, Upload, Plus, FileCheck } from 'lucide-react'

const DOC_TYPE_LABELS: Record<LoanDocumentType, string> = {
  AGREEMENT: 'Signed Agreement',
  GENERATED_AGREEMENT: 'Generated Agreement',
  SIGNED_AGREEMENT: 'Signed Agreement',
  DISBURSEMENT_PROOF: 'Disbursement Proof',
  CORRESPONDENCE: 'Correspondence',
  AMENDMENT: 'Amendment',
}

const DOC_TYPES: LoanDocumentType[] = ['SIGNED_AGREEMENT', 'DISBURSEMENT_PROOF', 'CORRESPONDENCE', 'AMENDMENT']

interface DocumentsTabProps {
  loanId: string
  documentState?: DocumentState
  loanStatus?: string
}

export function DocumentsTab({ loanId, documentState, loanStatus }: DocumentsTabProps) {
  const queryClient = useQueryClient()
  const prepareAgreement = usePrepareAgreement()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const agreementInputRef = useRef<HTMLInputElement>(null)
  const [selectedType, setSelectedType] = useState<LoanDocumentType>('SIGNED_AGREEMENT')
  const [dragOver, setDragOver] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const { data: docsData, isLoading } = useQuery({
    queryKey: queryKeys.documents.loan(loanId),
    queryFn: () => documentsApi.getLoanDocuments(loanId).then((r) => r.data),
  })
  const documents = docsData?.data ?? []

  const generatedAgreementDocs = documents.filter((d) => d.documentType === 'GENERATED_AGREEMENT')
  const signedAgreementDocs = documents.filter((d) => d.documentType === 'SIGNED_AGREEMENT' || d.documentType === 'AGREEMENT')
  const otherDocs = documents.filter((d) => !['AGREEMENT', 'GENERATED_AGREEMENT', 'SIGNED_AGREEMENT'].includes(d.documentType))
  const isAwaitingAgreement = documentState === 'PENDING'
  const needsSignedUpload = isAwaitingAgreement && signedAgreementDocs.length === 0
  const canPrepareAgreement = isAwaitingAgreement && loanStatus === 'DRAFT' && generatedAgreementDocs.length === 0
  const lifecycleSteps = buildAgreementLifecycle({
    loanStatus,
    documentState,
    hasGeneratedAgreement: generatedAgreementDocs.length > 0,
    hasSignedAgreement: signedAgreementDocs.length > 0,
  })
  const lifecycleNote = agreementLifecycleNote({
    documentState,
    loanStatus,
    hasGeneratedAgreement: generatedAgreementDocs.length > 0,
    hasSignedAgreement: signedAgreementDocs.length > 0,
  })

  const uploadMutation = useMutation({
    mutationFn: ({ file, type }: { file: File; type: LoanDocumentType }) =>
      documentsApi.uploadLoanDocument(loanId, file, type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => documentsApi.deleteLoanDocument(docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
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
      <div className="mb-6 rounded-lg border border-border bg-card p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Agreement lifecycle</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Agreements sit between stable loan terms and activation.
            </p>
          </div>
          <span className={agreementStateBadgeClass(documentState)}>
            {documentState === 'SIGNED' ? 'Signed' : documentState === 'PENDING' ? 'Required' : 'Not required'}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-4">
          {lifecycleSteps.map((step, index) => (
            <div key={step.label} className="relative rounded-md border border-border bg-background px-3 py-2">
              <div className="flex items-center gap-2">
                <span className={lifecycleDotClass(step.state)}>{index + 1}</span>
                <span className="min-w-0 truncate text-xs font-semibold">{step.label}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>

        <div className={lifecycleNote.className}>
          <FileCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{lifecycleNote.text}</p>
        </div>
      </div>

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
            Upload the signed loan agreement to proceed with activation. If this portfolio uses a platform template, prepare and download the generated draft first.
          </p>

          {/* Show generated draft for download */}
          {generatedAgreementDocs.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-medium text-orange-700 dark:text-orange-400">Generated draft:</p>
              {generatedAgreementDocs.map((doc) => (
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
            onChange={(e) => handleFiles(e.target.files, 'SIGNED_AGREEMENT')}
          />
          <button
            onClick={() => agreementInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload signed agreement'}
          </button>
          {canPrepareAgreement && (
            <button
              onClick={() => prepareAgreement.mutate(loanId)}
              disabled={prepareAgreement.isPending}
              className="ml-2 inline-flex h-9 items-center gap-2 rounded-md border border-orange-300 bg-white px-4 text-sm font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-50 dark:border-orange-800 dark:bg-orange-950/30 dark:text-orange-300"
            >
              <FileText className="h-4 w-4" />
              {prepareAgreement.isPending ? 'Preparing...' : 'Prepare agreement'}
            </button>
          )}

          {signedAgreementDocs.length > 0 && !isAwaitingAgreement && (
            <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
              Agreement uploaded. You can now click "Confirm & Activate" in the top bar.
            </p>
          )}
        </div>
      )}

      {/* ── Completed agreement indicator ── */}
      {isAwaitingAgreement && !needsSignedUpload && signedAgreementDocs.length > 0 && (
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

type LifecycleState = 'done' | 'current' | 'blocked' | 'idle'

function buildAgreementLifecycle({
  loanStatus,
  documentState,
  hasGeneratedAgreement,
  hasSignedAgreement,
}: {
  loanStatus?: string
  documentState?: DocumentState
  hasGeneratedAgreement: boolean
  hasSignedAgreement: boolean
}) {
  const isActiveOrClosed = loanStatus === 'ACTIVE' || loanStatus === 'CLOSED'
  const agreementRequired = documentState === 'PENDING' || documentState === 'SIGNED'

  return [
    {
      label: 'Draft terms',
      description: hasGeneratedAgreement || hasSignedAgreement || isActiveOrClosed ? 'Terms captured' : 'Terms can still change',
      state: (hasGeneratedAgreement || hasSignedAgreement || isActiveOrClosed ? 'done' : 'current') as LifecycleState,
    },
    {
      label: 'Approve / prepare',
      description: hasGeneratedAgreement || hasSignedAgreement || !agreementRequired ? 'Ready for signing' : 'Prepare after terms are stable',
      state: (!agreementRequired ? 'idle' : hasGeneratedAgreement || hasSignedAgreement ? 'done' : 'current') as LifecycleState,
    },
    {
      label: 'Signed upload',
      description: hasSignedAgreement ? 'Signed copy on file' : agreementRequired ? 'Required before activation' : 'Skipped',
      state: (!agreementRequired ? 'idle' : hasSignedAgreement ? 'done' : hasGeneratedAgreement ? 'current' : 'blocked') as LifecycleState,
    },
    {
      label: 'Activation',
      description: isActiveOrClosed ? 'Loan activated' : hasSignedAgreement || !agreementRequired ? 'Activation allowed' : 'Activation blocked',
      state: (isActiveOrClosed || hasSignedAgreement || !agreementRequired ? 'done' : 'blocked') as LifecycleState,
    },
  ]
}

function agreementLifecycleNote({
  documentState,
  loanStatus,
  hasGeneratedAgreement,
  hasSignedAgreement,
}: {
  documentState?: DocumentState
  loanStatus?: string
  hasGeneratedAgreement: boolean
  hasSignedAgreement: boolean
}) {
  const base = 'mt-3 flex gap-2 rounded-md border px-3 py-2 text-xs leading-relaxed'

  if (documentState === 'NOT_REQUIRED') {
    return {
      className: `${base} border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-300`,
      text: 'This portfolio does not require a loan agreement, so documents do not block activation.',
    }
  }

  if (hasSignedAgreement) {
    return {
      className: `${base} border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300`,
      text: 'A signed agreement is on file. Activation can proceed, and financial term edits are locked unless the signed agreement is removed.',
    }
  }

  if (hasGeneratedAgreement) {
    return {
      className: `${base} border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300`,
      text: 'A draft agreement is ready. Download it, get it signed, then upload the signed copy. Editing loan terms removes the generated draft so it does not become stale.',
    }
  }

  return {
    className: `${base} border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-300`,
    text: loanStatus === 'DRAFT'
      ? 'Activation is blocked until a signed agreement is uploaded. If approvals are enabled, the platform agreement is prepared after final approval; otherwise use Prepare agreement once terms are stable.'
      : 'Activation is blocked until a signed agreement is uploaded.',
  }
}

function lifecycleDotClass(state: LifecycleState) {
  const base = 'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold'
  if (state === 'done') return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300`
  if (state === 'current') return `${base} bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300`
  if (state === 'blocked') return `${base} bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300`
  return `${base} bg-muted text-muted-foreground`
}

function agreementStateBadgeClass(documentState?: DocumentState) {
  const base = 'shrink-0 rounded px-2 py-1 text-[10px] font-semibold'
  if (documentState === 'SIGNED') return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300`
  if (documentState === 'PENDING') return `${base} bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300`
  return `${base} bg-muted text-muted-foreground`
}
