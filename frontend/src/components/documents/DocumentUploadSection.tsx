import { useState } from 'react'
import { Download, FileText, Loader2, Trash2 } from 'lucide-react'
import { FileUpload } from '@/components/common/FileUpload'
import { EmptyState } from '@/components/common/EmptyState'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'

interface DocumentItem {
  id: string
  fileName: string
  documentType: string
  uploadedAt: string
  fileSize?: number
}

interface DocumentTypeOption {
  value: string
  label: string
}

interface DocumentUploadSectionProps {
  documents: DocumentItem[]
  onUpload: (file: File, documentType: string) => void
  onDelete: (documentId: string) => void
  onDownload: (documentId: string, fileName: string) => void
  documentTypeOptions: DocumentTypeOption[]
  uploading?: boolean
  title?: string
}

function formatFileSize(bytes?: number): string {
  if (bytes == null) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function DocumentUploadSection({
  documents,
  onUpload,
  onDelete,
  onDownload,
  documentTypeOptions,
  uploading = false,
  title = 'Documents',
}: DocumentUploadSectionProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedType, setSelectedType] = useState(documentTypeOptions[0]?.value ?? '')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const typeLabels = Object.fromEntries(
    documentTypeOptions.map((opt) => [opt.value, opt.label])
  )

  function handleUpload() {
    if (!selectedFile || !selectedType) return
    onUpload(selectedFile, selectedType)
    setSelectedFile(null)
  }

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold">{title}</h3>

      {/* Upload form */}
      <div className="space-y-4 rounded-lg border p-4">
        <div>
          <label htmlFor="doc-type-select" className="mb-1 block text-sm font-medium">
            Document type
          </label>
          <select
            id="doc-type-select"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {documentTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <FileUpload
          onFileSelect={setSelectedFile}
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          maxSize={10 * 1024 * 1024}
          label="Select a document"
        />

        <button
          type="button"
          onClick={handleUpload}
          disabled={!selectedFile || uploading}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
      </div>

      {/* Document list */}
      {documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents"
          description="No documents have been uploaded yet."
        />
      ) : (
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
                  {typeLabels[doc.documentType] ?? doc.documentType}
                  {doc.fileSize != null && <> &middot; {formatFileSize(doc.fileSize)}</>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(doc.uploadedAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => onDownload(doc.id, doc.fileName)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(doc.id)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete document"
        description="Are you sure you want to delete this document? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            onDelete(deleteTarget)
            setDeleteTarget(null)
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
