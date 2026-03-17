import { createContext, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import { useAuthStore } from '@/stores/auth.store'
import type { UserPermissions, PermissionEntity, FieldTier } from '@/types/permissions.types'

// ── Context ──

interface PermissionContextValue {
  /** Whether permissions have loaded */
  isLoaded: boolean
  /** The raw permissions object */
  permissions: UserPermissions | null
  /** Check if the user can perform an action on an entity */
  can: (entity: PermissionEntity, action: string) => boolean
  /** Check if an entity is enabled at all */
  canAccess: (entity: PermissionEntity) => boolean
  /** Get the field visibility tier for an entity */
  fieldTier: (entity: PermissionEntity) => FieldTier
  /** Check if a field meets the minimum visibility tier */
  canSeeField: (entity: PermissionEntity, minTier: FieldTier) => boolean
  /** Shortcut: true if user is OWNER */
  isOwner: boolean
}

const TIER_ORDER: FieldTier[] = ['none', 'reference', 'basic', 'standard', 'full']

const PermissionContext = createContext<PermissionContextValue>({
  isLoaded: false,
  permissions: null,
  can: () => false,
  canAccess: () => false,
  fieldTier: () => 'none',
  canSeeField: () => false,
  isOwner: false,
})

// ── Provider ──

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userRole = useAuthStore((s) => s.user?.role)

  const { data: permissions, isSuccess } = useQuery({
    queryKey: queryKeys.users.permissions,
    queryFn: async () => {
      const { data } = await usersApi.getMyPermissions()
      return data.data!
    },
    enabled: isAuthenticated && (userRole === 'OWNER' || userRole === 'STAFF'),
    staleTime: 5 * 60 * 1000,
  })

  const value = useMemo<PermissionContextValue>(() => {
    const isOwner = userRole === 'OWNER'

    // While loading, OWNER gets full access, STAFF gets nothing (safe default)
    if (!isSuccess || !permissions) {
      return {
        isLoaded: isSuccess,
        permissions: null,
        can: () => isOwner,
        canAccess: () => isOwner,
        fieldTier: () => isOwner ? 'full' : 'none',
        canSeeField: () => isOwner,
        isOwner,
      }
    }

    const can = (entity: PermissionEntity, action: string): boolean => {
      if (permissions.isFullAccess) return true
      const access = permissions.featureAccess[entity]
      if (!access?.enabled) return false
      return access.actions.includes(action)
    }

    const canAccess = (entity: PermissionEntity): boolean => {
      if (permissions.isFullAccess) return true
      return permissions.featureAccess[entity]?.enabled ?? false
    }

    const fieldTier = (entity: PermissionEntity): FieldTier => {
      if (permissions.isFullAccess) return 'full'
      return (permissions.fieldVisibility[entity] as FieldTier) ?? 'none'
    }

    const canSeeField = (entity: PermissionEntity, minTier: FieldTier): boolean => {
      const currentTier = fieldTier(entity)
      return TIER_ORDER.indexOf(currentTier) >= TIER_ORDER.indexOf(minTier)
    }

    return { isLoaded: true, permissions, can, canAccess, fieldTier, canSeeField, isOwner }
  }, [permissions, isSuccess, userRole])

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  )
}

// ── Hook ──

export function usePermissions() {
  return useContext(PermissionContext)
}

// ── Gate Components ──

interface CanProps {
  entity: PermissionEntity
  action?: string
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * Renders children only if the user has permission.
 * If only `entity` is provided, checks if the entity is enabled.
 * If `action` is also provided, checks the specific action.
 */
export function Can({ entity, action, fallback = null, children }: CanProps) {
  const { can, canAccess } = usePermissions()
  const allowed = action ? can(entity, action) : canAccess(entity)
  return allowed ? <>{children}</> : <>{fallback}</>
}

interface FieldProps {
  entity: PermissionEntity
  minTier: FieldTier
  mask?: string
  children: React.ReactNode
}

/**
 * Renders children only if the user's field visibility tier meets the minimum.
 * Optionally shows a mask string instead of hiding entirely.
 */
export function Field({ entity, minTier, mask, children }: FieldProps) {
  const { canSeeField } = usePermissions()
  if (canSeeField(entity, minTier)) return <>{children}</>
  if (mask) return <span className="text-muted-foreground">{mask}</span>
  return null
}
