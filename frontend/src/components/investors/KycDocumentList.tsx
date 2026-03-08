import { FileText } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import type { KycDocument } from '@/types/investor.types'

const DOC_TYPE_LABELS: Record<string, string> = {
  NATIONAL_ID: 'National ID',
  PASSPORT: 'Passport',
  PROOF_OF_ADDRESS: 'Proof of Address',
  OTHER: 'Other',
}

function formatFileSize(bytes?: number): string {
  if (bytes == null) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface KycDocumentListProps {
  investorId: string
  documents?: KycDocument[]
}

export function KycDocumentList({ investorId: _investorId, documents }: KycDocumentListProps) {
  if (!documents || documents.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No KYC documents"
        description="No documents have been uploaded for this investor yet."
      />
    )
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted">
            <FileText className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{doc.fileName}</p>
            <p className="text-xs text-muted-foreground">
              {DOC_TYPE_LABELS[doc.documentType] ?? doc.documentType}
              {doc.fileSize != null && <> &middot; {formatFileSize(doc.fileSize)}</>}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-muted-foreground">
              {new Date(doc.uploadedAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
