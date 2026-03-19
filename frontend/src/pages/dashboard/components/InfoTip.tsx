import { useState, useRef, useEffect } from 'react'
import { METRIC_INFO } from './dashboard-constants'

export function InfoTip({ label }: { label: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const info = METRIC_INFO[label]

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  if (!info) return null

  return (
    <span className="relative inline-flex" ref={ref}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className="ml-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-muted-foreground/50 hover:text-muted-foreground transition-colors"
        aria-label={`Info about ${label}`}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7v4" strokeLinecap="round" />
          <circle cx="8" cy="5" r="0.5" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-lg border bg-popover p-3 text-xs leading-relaxed text-popover-foreground shadow-lg">
          <p className="mb-1 font-medium">{label}</p>
          <p className="text-muted-foreground">{info}</p>
        </div>
      )}
    </span>
  )
}
