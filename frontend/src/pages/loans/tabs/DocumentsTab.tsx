import { useState, useRef, useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { documentsApi } from '@/api/documents.api'
import { usePrepareAgreement } from '@/hooks/useLoans'
import { queryKeys } from '@/lib/query-keys'
import { MAX_DOCUMENT_BYTES, checkFileSize } from '@/lib/uploadLimits'
import { usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import type { LoanDocumentResponse, LoanDocumentType } from '@/types/document.types'
import type { DocumentState } from '@/types/loan.types'
import { Eye, FileText, Download, Trash2, Upload, Plus, FileCheck, Search, ShieldAlert } from 'lucide-react'

const DOC_TYPE_LABELS: Record<LoanDocumentType, string> = {
  AGREEMENT: 'Signed Agreement',
  GENERATED_AGREEMENT: 'Generated Agreement',
  SIGNED_AGREEMENT: 'Signed Agreement',
  DISBURSEMENT_PROOF: 'Disbursement Proof',
  CORRESPONDENCE: 'Correspondence',
  AMENDMENT: 'Amendment',
}

// All non-agreement uploads default to CORRESPONDENCE — the most generic existing type.
// We dropped the type selector from the upload UI: classifying every doc at upload time
// added cognitive load, was prone to misclicks, and the labels weren't load-bearing
// (only SIGNED_AGREEMENT and GENERATED_AGREEMENT actually drive system behavior).
// Agreement uploads still go via the orange CTA banner, which pins type=SIGNED_AGREEMENT.
const DEFAULT_UPLOAD_TYPE: LoanDocumentType = 'CORRESPONDENCE'

// Type-filter chips. AGREEMENT bucket lumps SIGNED_AGREEMENT + AGREEMENT + GENERATED_AGREEMENT
// since users think of them as one kind ("the contract"). The other types each get their own
// chip so an accountant can pull just disbursement proofs at audit time.
type TypeFilter = 'all' | 'agreement' | 'disbursement-proof' | 'correspondence' | 'amendment'

// File extensions that browsers can render natively in a new tab (no plugin needed). Anything
// outside this set falls back to download — opening a .docx in a browser tab just triggers
// a download anyway, but with worse UX (broken preview pane appears first).
const PREVIEWABLE_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.gif', '.webp']
function isPreviewable(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  return PREVIEWABLE_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

interface DocumentsTabProps {
  loanId: string
  documentState?: DocumentState
  loanStatus?: string
}

export function DocumentsTab({ loanId, documentState, loanStatus }: DocumentsTabProps) {
  const queryClient = useQueryClient()
  const prepareAgreement = usePrepareAgreement()
  const { can } = usePermissions()
  // Upload, delete, and prepare-agreement all mutate the loan's document set; gate them on
  // loans:Edit. Backend mirrors this with @RequiresPermission(loans, update). View/download
  // stay open to anyone who can read the loan (they're already on the page).
  const canEditDocs = can('loans', 'Edit')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const agreementInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [typeConfirmText, setTypeConfirmText] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const { data: docsData, isLoading } = useQuery({
    queryKey: queryKeys.documents.loan(loanId),
    queryFn: () => documentsApi.getLoanDocuments(loanId).then((r) => r.data),
  })
  const documents = docsData?.data ?? []

  const generatedAgreementDocs = documents.filter((d) => d.documentType === 'GENERATED_AGREEMENT')
  const signedAgreementDocs = documents.filter((d) => d.documentType === 'SIGNED_AGREEMENT' || d.documentType === 'AGREEMENT')

  // Unified list — agreements first (they're the most important context when present),
  // then everything else by most-recent upload. Replaces the previous "Other documents"
  // split which forced users to mentally reconcile two lists with the same shape.
  const sortedDocuments = [...documents].sort((a, b) => {
    const rank = (d: LoanDocumentResponse) => {
      if (d.documentType === 'SIGNED_AGREEMENT' || d.documentType === 'AGREEMENT') return 0
      if (d.documentType === 'GENERATED_AGREEMENT') return 1
      return 2
    }
    const r = rank(a) - rank(b)
    if (r !== 0) return r
    return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  })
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
      setTypeConfirmText('')
    },
    onError: (err: any) => {
      // Surface the backend's friendly error message — most importantly the signed-agreement-
      // on-live-loan rejection. Falls through to a generic toast for unexpected failures.
      const msg = err?.response?.data?.message ?? 'Failed to delete document.'
      toast.error(msg)
    },
  })

  const handleFiles = useCallback(
    (files: FileList | null, type?: LoanDocumentType) => {
      if (!files?.length) return
      const docType = type ?? DEFAULT_UPLOAD_TYPE
      // Filter oversized files up-front. Each rejection toasts so the user knows which file
      // dropped — important when they drag a multi-file selection where some pass and some
      // don't. Server still validates authoritatively.
      Array.from(files)
        .filter((file) => checkFileSize(file))
        .forEach((file) => uploadMutation.mutate({ file, type: docType }))
    },
    [uploadMutation],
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

  // Inline preview for browser-renderable types (PDF / images). Opens the blob in a new tab
  // so the user can scan the doc without polluting their downloads folder. Object URL is left
  // for the browser to release when the tab closes; revoking it earlier would break the preview.
  const handlePreview = async (doc: LoanDocumentResponse) => {
    try {
      const response = await documentsApi.downloadLoanDocument(loanId, doc.id)
      const url = URL.createObjectURL(response.data)
      const opened = window.open(url, '_blank', 'noopener,noreferrer')
      if (!opened) {
        // Popup blocked — fall back to a same-tab navigation so the user still gets the doc.
        window.location.href = url
      }
    } catch {
      toast.error('Failed to open document')
    }
  }

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  // Once the loan is past DRAFT, the 4-step lifecycle (terms → prepare → sign → activate)
  // is history. Showing it expanded would say things like "Required before activation" on a
  // loan that's been active for months — confusing. Collapse to a one-line summary; users
  // who want the detail can still see it via the agreement docs in the list below.
  const isPastDraft = loanStatus === 'ACTIVE' || loanStatus === 'CLOSED'

  // Helpers for the row UI ────────────────────────────────────────────────
  const isSignedAgreement = (doc: LoanDocumentResponse) =>
    doc.documentType === 'SIGNED_AGREEMENT' || doc.documentType === 'AGREEMENT'
  // Backend blocks signed-agreement deletion on non-DRAFT loans (see DocumentService). Mirror
  // here so the user sees a disabled state with explanation rather than triggering a 400.
  const isSignedAgreementLocked = (doc: LoanDocumentResponse) =>
    isSignedAgreement(doc) && isPastDraft

  // Apply type filter + name search before rendering. Counts in the filter chips ignore the
  // search query so chip labels stay stable as the user types.
  const typeBuckets = useMemo(() => {
    const counts = { agreement: 0, 'disbursement-proof': 0, correspondence: 0, amendment: 0 }
    for (const d of sortedDocuments) {
      if (d.documentType === 'AGREEMENT' || d.documentType === 'SIGNED_AGREEMENT' || d.documentType === 'GENERATED_AGREEMENT') counts.agreement++
      else if (d.documentType === 'DISBURSEMENT_PROOF') counts['disbursement-proof']++
      else if (d.documentType === 'CORRESPONDENCE') counts.correspondence++
      else if (d.documentType === 'AMENDMENT') counts.amendment++
    }
    return counts
  }, [sortedDocuments])

  const visibleDocuments = useMemo(() => {
    const matchType = (d: LoanDocumentResponse) => {
      if (typeFilter === 'all') return true
      if (typeFilter === 'agreement') return d.documentType === 'AGREEMENT' || d.documentType === 'SIGNED_AGREEMENT' || d.documentType === 'GENERATED_AGREEMENT'
      if (typeFilter === 'disbursement-proof') return d.documentType === 'DISBURSEMENT_PROOF'
      if (typeFilter === 'correspondence') return d.documentType === 'CORRESPONDENCE'
      return d.documentType === 'AMENDMENT'
    }
    const q = searchQuery.trim().toLowerCase()
    return sortedDocuments.filter((d) => matchType(d) && (q === '' || d.fileName.toLowerCase().includes(q)))
  }, [sortedDocuments, typeFilter, searchQuery])

  return (
    <div>
      {isPastDraft ? (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3">
          <FileCheck className={cn(
            'h-4 w-4 shrink-0',
            documentState === 'SIGNED' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground',
          )} aria-hidden="true" />
          <p className="text-xs text-muted-foreground">
            {documentState === 'SIGNED'
              ? 'Signed agreement on file. Loan is active and the agreement is locked unless removed.'
              : documentState === 'NOT_REQUIRED'
                ? 'This portfolio does not require an agreement; activation proceeded without one.'
                : 'No signed agreement on file for this loan.'}
          </p>
          <span className={cn(agreementStateBadgeClass(documentState), 'ml-auto')}>
            {documentState === 'SIGNED' ? 'Signed' : documentState === 'PENDING' ? 'Missing' : 'Not required'}
          </span>
        </div>
      ) : (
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
      )}

      {/* Hero CTA — only when DRAFT + agreement pending + no signed doc yet. Hidden entirely
          for users without loans:Edit, since both inner actions (Upload signed agreement,
          Prepare agreement) require it. Read-only viewers see the lifecycle panel above and
          the document list below, which is enough context. */}
      {isAwaitingAgreement && needsSignedUpload && canEditDocs && (
        <div className="mb-6 rounded-lg border-2 border-orange-300 bg-orange-50 p-5 dark:border-orange-800 dark:bg-orange-950/20">
          <div className="mb-3 flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-orange-600 dark:text-orange-400" aria-hidden="true" />
            <p className="text-[15px] font-semibold text-orange-800 dark:text-orange-300">
              Signed agreement required
            </p>
          </div>
          <p className="mb-4 text-sm text-orange-700 dark:text-orange-400/80">
            Upload the signed loan agreement to proceed with activation.
            {canPrepareAgreement && ' If this portfolio uses a platform template, prepare the generated draft first, then upload the signed copy.'}
          </p>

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
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload signed agreement'}
          </button>
          {canPrepareAgreement && (
            <button
              onClick={() => prepareAgreement.mutate(loanId)}
              disabled={prepareAgreement.isPending}
              className="ml-2 inline-flex h-9 items-center gap-2 rounded-md border border-orange-300 bg-white px-4 text-sm font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-50 dark:border-orange-800 dark:bg-orange-950/30 dark:text-orange-300"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {prepareAgreement.isPending ? 'Preparing...' : 'Prepare agreement'}
            </button>
          )}
        </div>
      )}

      {/* Completed agreement indicator — text now matches the actual button label in the
          action bar ("Activate loan"), not the obsolete "Confirm & Activate". */}
      {isAwaitingAgreement && !needsSignedUpload && signedAgreementDocs.length > 0 && (
        <div className="mb-6 rounded-lg border border-emerald-300 bg-emerald-50 px-5 py-4 dark:border-emerald-800 dark:bg-emerald-950/20">
          <div className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
              Signed agreement uploaded. Use <strong>Activate loan</strong> in the top bar to proceed.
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

      {/* Documents — single unified list, single-purpose upload. The signed-agreement upload
          path lives in the orange banner above (which pins the type); everything else uploads
          here as a generic document. No type picker — see DEFAULT_UPLOAD_TYPE for rationale. */}
      <h2 className="mb-3 text-[15px] font-semibold">Documents</h2>

      {/* Upload affordance — gated on loans:Edit. Read-only viewers see the document list
          but no drop zone, matching the backend's @RequiresPermission(loans, update) on
          POST /documents/loan/{id}. */}
      {canEditDocs && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            multiple
            onChange={(e) => handleFiles(e.target.files)}
          />

          <button
            type="button"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className={`mb-4 flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-7 py-6 text-center transition-colors ${
              dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary hover:bg-primary/5'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Plus className="mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-[13.5px] font-medium">
              {uploadMutation.isPending ? 'Uploading…' : 'Drop files here or click to upload'}
            </p>
            <p className="text-xs text-muted-foreground">
              PDF, JPG, PNG, DOC up to {Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024))} MB
            </p>
          </button>
        </>
      )}

      {/* Filter + search bar — chips for type, free-text search by file name. Both reset
          to "all" / empty on mount; only the search field uses local state to avoid debouncing
          churn. Hidden when there's nothing to filter (single-doc loan). */}
      {sortedDocuments.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterChip label={`All · ${sortedDocuments.length}`} active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} />
            {typeBuckets.agreement > 0 && (
              <FilterChip label={`Agreement · ${typeBuckets.agreement}`} active={typeFilter === 'agreement'} onClick={() => setTypeFilter('agreement')} />
            )}
            {typeBuckets['disbursement-proof'] > 0 && (
              <FilterChip label={`Disbursement · ${typeBuckets['disbursement-proof']}`} active={typeFilter === 'disbursement-proof'} onClick={() => setTypeFilter('disbursement-proof')} />
            )}
            {typeBuckets.correspondence > 0 && (
              <FilterChip label={`Correspondence · ${typeBuckets.correspondence}`} active={typeFilter === 'correspondence'} onClick={() => setTypeFilter('correspondence')} />
            )}
            {typeBuckets.amendment > 0 && (
              <FilterChip label={`Amendment · ${typeBuckets.amendment}`} active={typeFilter === 'amendment'} onClick={() => setTypeFilter('amendment')} />
            )}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by file name…"
              className="h-7 w-44 rounded-full border bg-background pl-7 pr-3 text-[11.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      )}

      {/* Unified document list — all documents, agreements first, then by recency. */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : sortedDocuments.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">No documents uploaded yet.</p>
        </div>
      ) : visibleDocuments.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <p className="text-sm text-muted-foreground">No documents match this filter.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleDocuments.map((doc) => {
            const isLocked = isSignedAgreementLocked(doc)
            const isConfirmingDelete = deleteConfirmId === doc.id
            const isHardConfirm = isConfirmingDelete && isSignedAgreement(doc)
            const previewable = isPreviewable(doc.fileName)
            const uploaderLine = [
              doc.uploadedByName ?? '—',
              `Uploaded ${fmtDate(doc.uploadedAt)}`,
            ].join(' · ')
            return (
              <div key={doc.id} className="flex items-center justify-between rounded-lg border px-4 py-3 transition-colors hover:bg-muted/30">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{doc.fileName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {DOC_TYPE_LABELS[doc.documentType]} · {uploaderLine}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {/* Preview only renders for browser-renderable types; .docx falls through to
                      Download since the browser preview is broken anyway. */}
                  {previewable && (
                    <button
                      onClick={() => handlePreview(doc)}
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Preview"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDownload(doc)}
                    className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  {canEditDocs && (
                    isLocked ? (
                      <span
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 text-[10.5px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400"
                        title="Signed agreement on a live loan can't be deleted. Re-open the loan to draft first."
                      >
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        Locked
                      </span>
                    ) : isHardConfirm ? (
                      // Type-to-confirm gate for signed-agreement deletion (DRAFT case): the
                      // doc is consequential enough that a 1-click confirm is too easy to
                      // misclick. Mirrors the loan-delete pattern in LoanActionBar.
                      <div className="flex items-center gap-1.5">
                        <input
                          autoFocus
                          value={typeConfirmText}
                          onChange={(e) => setTypeConfirmText(e.target.value)}
                          placeholder="Type DELETE"
                          className="h-7 w-28 rounded-md border bg-background px-2 text-[11px] font-mono"
                        />
                        <button
                          onClick={() => deleteMutation.mutate(doc.id)}
                          disabled={typeConfirmText !== 'DELETE' || deleteMutation.isPending}
                          className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => { setDeleteConfirmId(null); setTypeConfirmText('') }}
                          className="rounded-md border px-2 py-1 text-[11px] hover:bg-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : isConfirmingDelete ? (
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
                        onClick={() => { setDeleteConfirmId(doc.id); setTypeConfirmText('') }}
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        title={isSignedAgreement(doc) ? 'Delete signed agreement (requires typed confirmation)' : 'Delete'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Compact filter chip — same pattern as Schedule + Payments tabs.
function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
        active ? 'border-primary bg-primary/10 text-primary' : 'bg-background hover:bg-muted',
      )}
    >
      {label}
    </button>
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
