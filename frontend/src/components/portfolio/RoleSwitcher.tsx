import { useState } from 'react'
import { ChevronDown, Check, RotateCcw, Eye } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { usePortfolioStore, useActivePortfolio } from '@/stores/portfolio.store'
import { useAuthStore } from '@/stores/auth.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'

interface PortfolioRoleInfo {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Record<string, any>
}

export function RoleSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const portfolio = useActivePortfolio()
  const viewingAsRole = usePortfolioStore((s) => s.viewingAsRole)
  const setViewingAsRole = usePortfolioStore((s) => s.setViewingAsRole)
  const { isOwner } = usePermissions()
  const userRole = useAuthStore((s) => s.user?.role)

  // Fetch available roles for this portfolio
  const { data: roles } = useQuery({
    queryKey: ['portfolio-roles', portfolio?.id],
    queryFn: () =>
      apiClient.get<ApiResponse<PortfolioRoleInfo[]>>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  // Only OWNER (account owner) can use the role switcher
  // This avoids needing the /members/me call — the account owner is always Admin
  const canSwitchRoles = isOwner || userRole === 'OWNER'

  if (!portfolio || !canSwitchRoles) return null

  const availableRoles = roles ?? []
  const isSimulating = viewingAsRole !== null

  const currentLabel = isSimulating ? viewingAsRole : 'Admin'

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-xs transition-colors',
          isSimulating
            ? 'bg-amber-50 dark:bg-amber-900/10'
            : 'hover:bg-accent/50'
        )}
      >
        <Eye className="h-3 w-3 text-muted-foreground" />
        <span className="text-muted-foreground">View as:</span>
        <span className={cn('font-medium', isSimulating ? 'text-amber-600 dark:text-amber-400' : 'text-foreground')}>
          {currentLabel}
        </span>
        <ChevronDown className={cn('ml-auto h-3 w-3 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
      </button>

      {isOpen && (
        <>
          {/* Backdrop to close on outside click */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-lg">
            <p className="px-3 py-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Preview as role
            </p>

            {availableRoles.map((role) => {
              const isActive = isSimulating
                ? viewingAsRole === role.name
                : role.name === 'Admin'

              return (
                <button
                  key={role.id}
                  onClick={() => {
                    setViewingAsRole(role.name === 'Admin' ? null : role.name)
                    setIsOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors hover:bg-accent',
                    isActive ? 'font-medium text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {isActive ? <Check className="h-3 w-3 shrink-0" /> : <span className="w-3 shrink-0" />}
                  <span>{role.name}</span>
                  {role.name === 'Admin' && (
                    <span className="ml-auto text-[10px] text-muted-foreground">your role</span>
                  )}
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
        </>
      )}
    </div>
  )
}
