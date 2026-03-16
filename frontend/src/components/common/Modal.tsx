import { X } from 'lucide-react'

interface ModalProps {
  children: React.ReactNode
  onClose: () => void
  className?: string
}

export function Modal({ children, onClose, className }: ModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 backdrop-blur-sm p-4 pt-[5vh]"
      onClick={onClose}
    >
      <div
        className={`w-full rounded-xl border bg-card shadow-2xl ${className ?? 'max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

interface ModalHeaderProps {
  title: string
  onClose: () => void
  children?: React.ReactNode
}

export function ModalHeader({ title, onClose, children }: ModalHeaderProps) {
  return (
    <div className="flex items-center justify-between border-b px-6 py-4">
      <div>{children ?? <h2 className="text-lg font-semibold">{title}</h2>}</div>
      <button
        onClick={onClose}
        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  )
}

interface ModalFooterProps {
  children: React.ReactNode
}

export function ModalFooter({ children }: ModalFooterProps) {
  return (
    <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
      {children}
    </div>
  )
}
