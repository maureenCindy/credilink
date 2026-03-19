import { memo } from 'react'
import { X } from 'lucide-react'

interface BulkAction {
  icon: React.ComponentType<{ className?: string }>
  label: string
  onClick: () => void
  destructive?: boolean
}

interface BulkActionsBarProps {
  selectedCount: number
  onClearSelection: () => void
  actions: BulkAction[]
}

const ActionButton = memo(function ActionButton({
  icon: Icon,
  label,
  onClick,
  destructive,
}: BulkAction) {
  return (
    <div className="group relative">
      <button
        onClick={onClick}
        className={`rounded-md p-2 transition-colors ${
          destructive
            ? 'text-destructive hover:bg-destructive/10'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        }`}
      >
        <Icon className="h-4 w-4" />
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </div>
  )
})

export function BulkActionsBar({ selectedCount, onClearSelection, actions }: BulkActionsBarProps) {
  if (selectedCount === 0) return null

  return (
    <div className="flex items-center justify-between rounded-md border bg-muted/50 px-4 py-2">
      <div className="flex items-center gap-2">
        <div className="group relative">
          <button
            onClick={onClearSelection}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow transition-opacity group-hover:opacity-100">
            Clear selection
          </span>
        </div>
        <p className="text-sm font-medium">{selectedCount} selected</p>
      </div>
      <div className="flex items-center gap-1">
        {actions.map((action) => (
          <ActionButton key={action.label} {...action} />
        ))}
      </div>
    </div>
  )
}
