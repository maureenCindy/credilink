import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Check, Eye } from 'lucide-react'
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
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const [activeRoleName, setActiveRoleName] = useState<string | null>(null)
  const portfolio = useActivePortfolio()
  const { isOwner } = useRepayIntelPermissions()
  const userRole = useAuthStore((s) => s.user?.role)
  const setViewingAsRole = usePortfolioStore((s) => s.setViewingAsRole)
  const { setSimulatedRole, clearSimulation, isSimulating } = useIAMSimulation()

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()

  const { data: roles, isLoading: rolesLoading } = useQuery({
    queryKey: ['portfolio-roles', portfolio?.id],
    queryFn: () =>
      apiClient.get<ApiResponse<PortfolioRoleInfo[]>>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  const availableRoles = roles ?? []

  // When the active portfolio changes, any in-flight role simulation refers to a role from the
  // previous portfolio — drop it. Otherwise the IAM library applies stale permissions against
  // the new portfolio's data, which is misleading at best and a permission-drift bug at worst.
  const portfolioId = portfolio?.id
  useEffect(() => {
    if (isSimulating) {
      clearSimulation()
      setActiveRoleName(null)
      setViewingAsRole(null)
    }
    // We intentionally only run on portfolioId change, not on isSimulating — otherwise we'd
    // immediately undo every simulation we set up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolioId])

  // Outside-click + Escape: close the dropdown when the user clicks elsewhere or presses Esc.
  // Document-level listener (not a fixed overlay) so we don't block pointer events on the rest
  // of the page while the menu is open.
  useEffect(() => {
    if (!isOpen) return
    const handlePointer = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  // When opening, focus the currently-active row (Owner if not simulating, else the simulated
  // role) so arrow keys land somewhere meaningful.
  useEffect(() => {
    if (!isOpen) return
    const idx = isSimulating
      ? Math.max(0, availableRoles.findIndex((r) => r.name === activeRoleName) + 1) // +1 for "Owner" row
      : 0
    setFocusedIndex(idx)
    requestAnimationFrame(() => {
      itemRefs.current[idx]?.focus()
    })
  }, [isOpen, isSimulating, activeRoleName, availableRoles])

  const canSwitchRoles = isOwner || userRole === 'OWNER'

  // Hide entirely when:
  // - user isn't the owner (gated above), or
  // - no portfolio is active, or
  // - the portfolio has no roles defined AND we aren't currently simulating (nothing to switch to)
  if (!portfolio || !canSwitchRoles) return null
  if (availableRoles.length === 0 && !isSimulating && !rolesLoading) return null

  const totalNavigableItems = 1 + availableRoles.length // "Owner" row + each role
  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (focusedIndex + 1) % totalNavigableItems
      setFocusedIndex(next)
      itemRefs.current[next]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = focusedIndex <= 0 ? totalNavigableItems - 1 : focusedIndex - 1
      setFocusedIndex(prev)
      itemRefs.current[prev]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      setFocusedIndex(0)
      itemRefs.current[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      const last = totalNavigableItems - 1
      setFocusedIndex(last)
      itemRefs.current[last]?.focus()
    }
  }

  const handleSelectRole = (role: PortfolioRoleInfo) => {
    setSimulatedRole(rolePermsToResolved(role.permissions))
    setActiveRoleName(role.name)
    setViewingAsRole(role.name)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  const handleReset = () => {
    clearSimulation()
    setActiveRoleName(null)
    setViewingAsRole(null)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  const currentLabel = isSimulating ? (activeRoleName ?? 'Custom role') : 'Owner'

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-xs transition-colors',
          isSimulating ? 'bg-amber-50 dark:bg-amber-900/10' : 'hover:bg-accent/50'
        )}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={isSimulating ? `Previewing as ${currentLabel}. Switch role.` : 'Preview as another role'}
      >
        <Eye className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
        <span className="text-muted-foreground">View as:</span>
        <span className={cn('font-medium', isSimulating ? 'text-amber-600 dark:text-amber-400' : 'text-foreground')}>
          {currentLabel}
        </span>
        <ChevronDown
          className={cn('ml-auto h-3 w-3 text-muted-foreground transition-transform', isOpen && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label="Preview as role"
          onKeyDown={handleMenuKeyDown}
          className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-lg"
        >
          <p className="px-3 py-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            Preview as role
          </p>

          {/* Owner — the user's actual role. Clicking clears any active simulation. */}
          <button
            ref={(el) => { itemRefs.current[0] = el }}
            onClick={handleReset}
            role="menuitem"
            tabIndex={focusedIndex === 0 ? 0 : -1}
            aria-current={!isSimulating ? 'true' : undefined}
            className={cn(
              'flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors hover:bg-accent focus:bg-accent focus:outline-none',
              !isSimulating ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
          >
            {!isSimulating ? <Check className="h-3 w-3 shrink-0" aria-hidden="true" /> : <span className="w-3 shrink-0" />}
            <span>Owner</span>
            <span className="ml-auto text-[10px] text-muted-foreground">your role</span>
            {!isSimulating && <span className="sr-only">(currently selected)</span>}
          </button>

          {rolesLoading && availableRoles.length === 0 ? (
            <p className="px-3 py-1.5 text-[11px] text-muted-foreground">Loading roles…</p>
          ) : (
            availableRoles.map((role, i) => {
              const idx = i + 1
              const isActive = isSimulating && activeRoleName === role.name
              return (
                <button
                  key={role.id}
                  ref={(el) => { itemRefs.current[idx] = el }}
                  onClick={() => handleSelectRole(role)}
                  role="menuitem"
                  tabIndex={focusedIndex === idx ? 0 : -1}
                  aria-current={isActive ? 'true' : undefined}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors hover:bg-accent focus:bg-accent focus:outline-none',
                    isActive ? 'font-medium text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {isActive ? <Check className="h-3 w-3 shrink-0" aria-hidden="true" /> : <span className="w-3 shrink-0" />}
                  <span>{role.name}</span>
                  {isActive && <span className="sr-only">(currently previewing)</span>}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
