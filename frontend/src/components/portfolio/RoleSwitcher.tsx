import { useState } from 'react'
import { ChevronDown, Check, RotateCcw, Eye } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useActivePortfolio, usePortfolioStore } from '@/stores/portfolio.store'
import { useAuthStore } from '@/stores/auth.store'
import { usePermissions as useRepayIntelPermissions } from '@/providers/PermissionProvider'
import { useIAMSimulation } from '@mpofusindie/iam-react'
import { cn } from '@/lib/utils'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import type { ResolvedPermissions } from '@mpofusindie/iam-react'

interface PortfolioRoleInfo {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Record<string, any>
}

/**
 * Converts a role's JSONB permissions into the IAM ResolvedPermissions format
 * so the IAM library's simulation can consume it.
 */
function rolePermsToResolved(rolePerms: Record<string, any>): ResolvedPermissions {
  const features: Record<string, any> = {}
  const fieldAccess: Record<string, Record<string, any>> = {}

  for (const [resource, rp] of Object.entries(rolePerms)) {
    const perms = rp as any
    const actions: string[] = perms?.actions ?? []
    // Put all action names in crud — the IAM canDo() just checks if the action is in any of the three arrays
    features[resource] = {
      access: perms?.enabled ?? false,
      actions: {
        crud: actions,
        cross_cutting: [] as string[],
        workflow: [] as string[],
      },
    }

    if (perms?.fieldVisibility) {
      fieldAccess[resource] = {}
      for (const [fieldKey, tier] of Object.entries(perms.fieldVisibility)) {
        fieldAccess[resource][fieldKey] = {
          visible: tier !== 'hidden',
          editable: tier === 'full',
          isSensitive: tier === 'reference',
        }
      }
    }
  }

  return {
    user_id: '',
    tenant_id: '',
    roles: [],
    features,
    field_access: fieldAccess,
    global_actions: [],
    resolved_at: new Date().toISOString(),
    ttl: 0,
  }
}

export function RoleSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeRoleName, setActiveRoleName] = useState<string | null>(null)
  const portfolio = useActivePortfolio()
  const { isOwner } = useRepayIntelPermissions()
  const userRole = useAuthStore((s) => s.user?.role)
  const setViewingAsRole = usePortfolioStore((s) => s.setViewingAsRole)
  const { setSimulatedRole, clearSimulation, isSimulating } = useIAMSimulation()

  const { data: roles } = useQuery({
    queryKey: ['portfolio-roles', portfolio?.id],
    queryFn: () =>
      apiClient.get<ApiResponse<PortfolioRoleInfo[]>>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  const canSwitchRoles = isOwner || userRole === 'OWNER'
  if (!portfolio || !canSwitchRoles) return null

  const availableRoles = roles ?? []
  // Owner's "actual" label is just "Owner" — no portfolio role assignment in the new model.
  // When simulating, show the simulated role's name; when not, show "Owner".
  const currentLabel = isSimulating ? (activeRoleName ?? 'Owner') : 'Owner'

  const handleSelectRole = (role: PortfolioRoleInfo) => {
    setSimulatedRole(rolePermsToResolved(role.permissions))
    setActiveRoleName(role.name)
    setViewingAsRole(role.name)
    setIsOpen(false)
  }

  const handleReset = () => {
    clearSimulation()
    setActiveRoleName(null)
    setViewingAsRole(null)
    setIsOpen(false)
  }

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
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-lg">
            <p className="px-3 py-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Preview as role
            </p>

            {/* Owner is the user's "actual" role and isn't a portfolio_role row — render it as
                the first option above the simulatable roles. Clicking it clears simulation. */}
            <button
              onClick={handleReset}
              className={cn(
                'flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors hover:bg-accent',
                !isSimulating ? 'font-medium text-foreground' : 'text-muted-foreground'
              )}
            >
              {!isSimulating ? <Check className="h-3 w-3 shrink-0" /> : <span className="w-3 shrink-0" />}
              <span>Owner</span>
              <span className="ml-auto text-[10px] text-muted-foreground">your role</span>
            </button>

            {availableRoles.map((role) => {
              const isActive = isSimulating && activeRoleName === role.name
              return (
                <button
                  key={role.id}
                  onClick={() => handleSelectRole(role)}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors hover:bg-accent',
                    isActive ? 'font-medium text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {isActive ? <Check className="h-3 w-3 shrink-0" /> : <span className="w-3 shrink-0" />}
                  <span>{role.name}</span>
                </button>
              )
            })}

            {isSimulating && (
              <>
                <div className="my-1 border-t border-border" />
                <button
                  onClick={handleReset}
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
