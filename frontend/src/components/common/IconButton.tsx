import type { LucideIcon } from 'lucide-react'

interface IconButtonProps {
  icon: LucideIcon
  tooltip: string
  onClick: () => void
  disabled?: boolean
  className?: string
}

export function IconButton({ icon: Icon, tooltip, onClick, disabled, className }: IconButtonProps) {
  return (
    <div className="group relative">
      <button
        onClick={onClick}
        disabled={disabled}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted disabled:opacity-50 ${className ?? ''}`}
      >
        <Icon className="h-4 w-4" />
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow transition-opacity group-hover:opacity-100">
        {tooltip}
      </span>
    </div>
  )
}
