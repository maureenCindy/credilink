import { X } from 'lucide-react'

interface ConfirmDeleteModalProps {
  title?: string
  description?: string
  items: { id: string; label: string }[]
  onClose: () => void
  onConfirm: () => void
  isPending?: boolean
}

export function ConfirmDeleteModal({
  title = 'Confirm Delete',
  description,
  items,
  onClose,
  onConfirm,
  isPending,
}: ConfirmDeleteModalProps) {
  const defaultDesc =
    items.length === 1
      ? 'Are you sure you want to delete this item? This action cannot be undone.'
      : `Are you sure you want to delete these ${items.length} items? This action cannot be undone.`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold text-destructive">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-muted-foreground">{description || defaultDesc}</p>
          <div className="flex flex-wrap gap-2">
            {items.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center rounded-full border bg-muted px-3 py-1 text-xs font-medium"
              >
                {item.label}
              </span>
            ))}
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
            onClick={onConfirm}
            disabled={isPending}
            className="inline-flex h-9 items-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            {isPending ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
