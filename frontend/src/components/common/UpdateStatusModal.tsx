import { useState } from 'react'
import { X } from 'lucide-react'

interface StatusOption {
  label: string
  value: string
}

interface UpdateStatusModalProps {
  title?: string
  items: { id: string; label: string; currentStatus: string }[]
  statusOptions: readonly StatusOption[]
  onClose: () => void
  onSubmit: (status: string, remarks: string) => void
  isPending?: boolean
  renderStatusBadge?: (status: string) => React.ReactNode
}

export function UpdateStatusModal({
  title = 'Update Status',
  items,
  statusOptions,
  onClose,
  onSubmit,
  isPending,
  renderStatusBadge,
}: UpdateStatusModalProps) {
  const [newStatus, setNewStatus] = useState('')
  const [remarks, setRemarks] = useState('')

  function handleSubmit() {
    if (!newStatus) return
    onSubmit(newStatus, remarks)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="space-y-2">
            <label className="text-sm font-medium">Items</label>
            <div className="flex flex-wrap gap-2">
              {items.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted px-3 py-1 text-xs font-medium"
                >
                  {item.label}
                  {renderStatusBadge && renderStatusBadge(item.currentStatus)}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">New Status</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select status...</option>
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Remarks</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Reason for status change..."
              rows={3}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!newStatus || isPending}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? 'Updating...' : 'Update Status'}
          </button>
        </div>
      </div>
    </div>
  )
}
