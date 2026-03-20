import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { MoreVertical } from 'lucide-react'
import { cn } from '@/lib/utils'

interface RowAction {
  label: string
  icon: React.ComponentType<{ className?: string }>
  onClick: () => void
  destructive?: boolean
}

interface RowActionMenuProps {
  actions: RowAction[]
}

export function RowActionMenu({ actions }: RowActionMenuProps) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const menuWidth = 176 // w-44 = 11rem = 176px
    const menuHeight = actions.length * 40 + 8 // approximate height

    // Position below the button, aligned to the right
    let top = rect.bottom + 4
    let left = rect.right - menuWidth

    // Clamp to viewport
    if (top + menuHeight > window.innerHeight) {
      top = rect.top - menuHeight - 4 // flip above
    }
    if (left < 8) left = 8

    setPosition({ top, left })
  }, [actions.length])

  useEffect(() => {
    if (!open) return

    updatePosition()

    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) return
      setOpen(false)
    }

    function handleScroll() {
      setOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [open, updatePosition])

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: position.top, left: position.left }}
            className="fixed z-50 w-44 overflow-hidden rounded-md border bg-popover shadow-lg animate-in fade-in zoom-in-95 duration-100"
          >
            {actions.map((action) => (
              <button
                key={action.label}
                onClick={() => {
                  action.onClick()
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent',
                  action.destructive
                    ? 'text-destructive hover:bg-destructive/10'
                    : 'text-popover-foreground'
                )}
              >
                <action.icon className="h-4 w-4" />
                {action.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  )
}
