import { useState } from 'react'
import { ChevronDown, Check, RotateCcw } from 'lucide-react'
import { usePortfolioStore, PORTFOLIO_ROLES, type PortfolioRole } from '@/stores/portfolio.store'

const ROLE_LABELS: Record<PortfolioRole, string> = {
  ADMIN: 'Admin',
  FINANCE: 'Finance',
  LOAN_OFFICER: 'Loan Officer',
  AUDITOR: 'Auditor',
  VIEWER: 'Viewer',
  LENDER: 'Lender',
}

export function RoleSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const viewingAsRole = usePortfolioStore((s) => s.viewingAsRole)
  const setViewingAsRole = usePortfolioStore((s) => s.setViewingAsRole)

  const currentLabel = viewingAsRole ? ROLE_LABELS[viewingAsRole] : 'Admin'
  const isSimulating = viewingAsRole !== null

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-2 px-3 py-1 text-xs"
      >
        <span className="text-muted-foreground">Viewing as:</span>
        <span className={`font-medium ${isSimulating ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
          {currentLabel}
        </span>
        <ChevronDown className={`ml-auto h-3 w-3 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-md">
          {PORTFOLIO_ROLES.map((role) => {
            const isActive = (viewingAsRole ?? 'ADMIN') === role
            return (
              <button
                key={role}
                onClick={() => {
                  setViewingAsRole(role === 'ADMIN' ? null : role)
                  setIsOpen(false)
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-accent ${isActive ? 'font-medium text-foreground' : 'text-muted-foreground'}`}
              >
                {isActive && <Check className="h-3 w-3" />}
                {!isActive && <span className="w-3" />}
                {ROLE_LABELS[role]}
                {role === 'ADMIN' && <span className="ml-auto text-[10px] text-muted-foreground">your role</span>}
              </button>
            )
          })}

          {isSimulating && (
            <>
              <div className="my-1 border-t border-border" />
              <button
                onClick={() => { setViewingAsRole(null); setIsOpen(false) }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-primary hover:bg-accent"
              >
                <RotateCcw className="h-3 w-3" />
                Reset to my role
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
