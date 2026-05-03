import { useRef } from 'react'
import { checkFileSize } from '@/lib/uploadLimits'
import { useTaskAttachments, useUploadTaskAttachment, useDeleteTaskAttachment, downloadTaskAttachment } from '@/hooks/useTasks'
import { useAuthStore } from '@/stores/auth.store'
import { Paperclip, Download, Trash2, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TaskAttachmentsProps {
  taskId: string
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fmtTime(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) +
    ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

const FILE_ICON_COLORS: Record<string, string> = {
  'application/pdf': 'text-red-500',
  'image/jpeg': 'text-blue-500',
  'image/png': 'text-blue-500',
  'image/gif': 'text-blue-500',
  'application/msword': 'text-blue-700',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'text-blue-700',
}

export function TaskAttachments({ taskId }: TaskAttachmentsProps) {
  const user = useAuthStore((s) => s.user)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { data: attachmentsData, isLoading } = useTaskAttachments(taskId)
  const uploadAttachment = useUploadTaskAttachment()
  const deleteAttachment = useDeleteTaskAttachment()

  const attachments = attachmentsData?.data ?? []

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file && checkFileSize(file)) {
      uploadAttachment.mutate({ taskId, file })
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  if (isLoading) {
    return <div className="py-2 text-xs text-muted-foreground">Loading attachments...</div>
  }

  return (
    <div className="space-y-3">
      {attachments.length === 0 && (
        <p className="text-xs text-muted-foreground">No attachments yet</p>
      )}

      {attachments.map((attachment) => (
        <div key={attachment.id} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
          <Paperclip className={cn('h-4 w-4 shrink-0', FILE_ICON_COLORS[attachment.mimeType ?? ''] ?? 'text-muted-foreground')} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{attachment.fileName}</p>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span>{formatFileSize(attachment.fileSize)}</span>
              <span>{attachment.uploadedByName ?? 'Unknown'}</span>
              <span>{fmtTime(attachment.uploadedAt)}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => downloadTaskAttachment(taskId, attachment.id, attachment.fileName)}
              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Download"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            {(attachment.uploadedBy === user?.id || user?.role === 'OWNER') && (
              <button
                onClick={() => deleteAttachment.mutate({ taskId, attachmentId: attachment.id })}
                className="rounded p-1.5 text-muted-foreground hover:text-red-600"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      ))}

      {/* Upload button */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadAttachment.isPending}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed px-3 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploadAttachment.isPending ? 'Uploading...' : 'Attach file'}
        </button>
      </div>
    </div>
  )
}
