import { createContext, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import { useAuthStore } from '@/stores/auth.store'
import { useActivePortfolio, usePortfolioStore } from '@/stores/portfolio.store'
import apiClient from '@/api/client'
import type {
  UserPermissions,
  PermissionEntity,
  PermissionMetadata,
  FieldMeta,
  FieldTier,
} from '@/types/permissions.types'

// ── Context ──

export type FieldVisibilityState = 'visible' | 'masked' | 'hidden'

interface PermissionContextValue {
  /** Whether permissions have loaded */
  isLoaded: boolean
  /** The raw permissions object */
  permissions: UserPermissions | null
  /** The scoped metadata (entities, fields, actions visible to this user) */
  metadata: PermissionMetadata | null
  /** Check if the user can perform an action on an entity */
  can: (entity: PermissionEntity, action: string) => boolean
  /** Check if an entity is enabled at all */
  canAccess: (entity: PermissionEntity) => boolean
  /** Get the field visibility tier for an entity */
  fieldTier: (entity: PermissionEntity) => FieldTier
  /** Check if a field meets the minimum visibility tier */
  canSeeField: (entity: PermissionEntity, minTier: FieldTier) => boolean
  /** Get visible fields for an entity (from metadata) */
  visibleFields: (entity: string) => FieldMeta[]
  /** Check if a specific field key is visible for the user */
  isFieldVisible: (entity: string, fieldKey: string) => boolean
  /** Get the three-state visibility for a field: 'visible' | 'masked' | 'hidden' */
  getFieldVisibility: (entity: string, fieldKey: string) => FieldVisibilityState
  /** Shortcut: true if user is OWNER */
  isOwner: boolean
}

const TIER_ORDER: FieldTier[] = ['none', 'reference', 'basic', 'standard', 'full']

/** Shape of IAM's /me/permissions response */
interface IamResolvedPermissions {
  features: Record<string, { access: boolean; actions: { crud: string[]; crossCutting: string[]; workflow: string[] } }>
  fieldAccess: Record<string, Record<string, { visible: boolean; editable: boolean }>>
}

const PermissionContext = createContext<PermissionContextValue>({
  isLoaded: false,
  permissions: null,
  metadata: null,
  can: () => false,
  canAccess: () => false,
  fieldTier: () => 'none',
  canSeeField: () => false,
  visibleFields: () => [],
  isFieldVisible: () => false,
  getFieldVisibility: () => 'hidden',
  isOwner: false,
})

// ── Provider ──

/** Shape of a role's JSONB permissions from portfolio_roles */
interface RolePermissionsJson {
  id: string
  name: string
  permissions: Record<string, { enabled?: boolean; actions?: string[]; fieldVisibility?: Record<string, string> }>
}

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userRole = useAuthStore((s) => s.user?.role)
  const portfolio = useActivePortfolio()
  const viewingAsRole = usePortfolioStore((s) => s.viewingAsRole)

  const enabled = isAuthenticated && (userRole === 'OWNER' || userRole === 'STAFF')

  // Fetch portfolio roles when simulating (cached — shared with RoleSwitcher)
  const { data: portfolioRoles } = useQuery({
    queryKey: ['portfolio-roles', portfolio?.id],
    queryFn: () =>
      apiClient.get<{ data: RolePermissionsJson[] }>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id && !!viewingAsRole,
    staleTime: 5 * 60 * 1000,
  })

  // Fetch scoped permissions from IAM when a portfolio is active
  // Fetch scoped permissions via RepayIntel's endpoint (translates portfolio ID → IAM scope)
  const { data: iamPermissions } = useQuery({
    queryKey: ['iam-scoped-permissions', portfolio?.id],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/permissions')
      return data as IamResolvedPermissions | null
    },
    enabled: enabled && !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  // Fallback to stub for backward compat (until IAM fully replaces)
  const { data: permissions, isSuccess: permissionsLoaded } = useQuery({
    queryKey: queryKeys.users.permissions,
    queryFn: async () => {
      const { data } = await usersApi.getMyPermissions()
      return data.data!
    },
    enabled: enabled && !portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  const { data: metadata, isSuccess: metadataLoaded } = useQuery({
    queryKey: queryKeys.users.permissionMetadata,
    queryFn: async () => {
      const { data } = await usersApi.getPermissionMetadata()
      return data.data!
    },
    enabled,
    staleTime: 10 * 60 * 1000,
  })

  // Find the simulated role's JSONB permissions (if simulating)
  const simulatedPerms = viewingAsRole
    ? (portfolioRoles ?? []).find((r) => r.name === viewingAsRole)?.permissions ?? null
    : null

  const value = useMemo<PermissionContextValue>(() => {
    const isOwner = userRole === 'OWNER'
    const hasIam = !!iamPermissions?.features
    const isLoaded = hasIam || (permissionsLoaded && metadataLoaded)
    const isSimulating = !!viewingAsRole && !!simulatedPerms

    // ── Simulated role override ──
    // When an Admin is previewing another role, use that role's JSONB permissions
    if (isSimulating) {
      const simCan = (entity: PermissionEntity, action: string): boolean => {
        const rp = simulatedPerms[entity] as any
        if (!rp?.enabled) return false
        return (rp.actions as string[] ?? []).includes(action)
      }

      const simCanAccess = (entity: PermissionEntity): boolean => {
        return (simulatedPerms[entity] as any)?.enabled ?? false
      }

      const simFieldTier = (entity: PermissionEntity): FieldTier => {
        return simCanAccess(entity) ? 'full' : 'none'
      }

      return {
        isLoaded: true,
        permissions: null,
        metadata: metadata ?? null,
        can: simCan,
        canAccess: simCanAccess,
        fieldTier: simFieldTier,
        canSeeField: (entity, minTier) => {
          const t = simFieldTier(entity)
          return TIER_ORDER.indexOf(t) >= TIER_ORDER.indexOf(minTier)
        },
        visibleFields: (entity) => metadata?.entities[entity]?.fields ?? [],
        isFieldVisible: (entity, fieldKey) => {
          const rp = simulatedPerms[entity] as any
          if (!rp?.enabled) return false
          const fv = rp.fieldVisibility?.[fieldKey]
          return fv !== 'hidden'
        },
        getFieldVisibility: (entity, fieldKey) => {
          const rp = simulatedPerms[entity] as any
          if (!rp?.enabled) return 'hidden'
          const fv = rp.fieldVisibility?.[fieldKey]
          if (fv === 'hidden') return 'hidden'
          if (fv === 'reference') return 'masked'
          return 'visible'
        },
        isOwner: false, // Simulating a non-owner role
      }
    }

    // ── Normal flow ──

    // While loading, OWNER gets full access, STAFF gets nothing (safe default)
    if (!isLoaded) {
      return {
        isLoaded: false,
        permissions: null,
        metadata: metadata ?? null,
        can: () => isOwner,
        canAccess: () => isOwner,
        fieldTier: () => isOwner ? 'full' : 'none',
        canSeeField: () => isOwner,
        visibleFields: () => [],
        isFieldVisible: () => isOwner,
        getFieldVisibility: () => isOwner ? 'visible' : 'hidden',
        isOwner,
      }
    }

    // IAM-resolved permission checks (preferred when available)
    const iamCan = (entity: string, action: string): boolean => {
      if (!iamPermissions?.features) return false
      const feature = iamPermissions.features[entity]
      if (!feature?.access) return false
      const allActions = [...(feature.actions.crud || []), ...(feature.actions.crossCutting || []), ...(feature.actions.workflow || [])]
      return allActions.includes(action)
    }

    const iamCanAccess = (entity: string): boolean => {
      if (!iamPermissions?.features) return false
      return iamPermissions.features[entity]?.access ?? false
    }

    const can = (entity: PermissionEntity, action: string): boolean => {
      if (hasIam) return iamCan(entity, action)
      if (!permissions) return isOwner
      if (permissions.isFullAccess) return true
      const access = permissions.featureAccess[entity]
      if (!access?.enabled) return false
      return access.actions.includes(action)
    }

    const canAccess = (entity: PermissionEntity): boolean => {
      if (hasIam) return iamCanAccess(entity)
      if (!permissions) return isOwner
      if (permissions.isFullAccess) return true
      return permissions.featureAccess[entity]?.enabled ?? false
    }

    const fieldTier = (entity: PermissionEntity): FieldTier => {
      if (hasIam) return iamCanAccess(entity) ? 'full' : 'none'
      if (!permissions) return isOwner ? 'full' : 'none'
      if (permissions.isFullAccess) return 'full'
      return (permissions.fieldVisibility[entity] as FieldTier) ?? 'none'
    }

    const canSeeField = (entity: PermissionEntity, minTier: FieldTier): boolean => {
      const currentTier = fieldTier(entity)
      return TIER_ORDER.indexOf(currentTier) >= TIER_ORDER.indexOf(minTier)
    }

    // Build a set of visible field keys per entity from metadata for fast lookup
    const fieldKeyIndex = new Map<string, Set<string>>()
    if (metadata) {
      for (const [entityKey, entityMeta] of Object.entries(metadata.entities)) {
        fieldKeyIndex.set(entityKey, new Set(entityMeta.fields.map((f) => f.key)))
      }
    }

    const visibleFields = (entity: string): FieldMeta[] => {
      if (isOwner && metadata) return metadata.entities[entity]?.fields ?? []
      return metadata?.entities[entity]?.fields ?? []
    }

    const isFieldVisible = (entity: string, fieldKey: string): boolean => {
      if (isOwner) return true
      const keys = fieldKeyIndex.get(entity)
      if (!keys) return false
      return keys.has(fieldKey)
    }

    const getFieldVisibility = (entity: string, fieldKey: string): FieldVisibilityState => {
      if (isOwner) return 'visible'
      return isFieldVisible(entity, fieldKey) ? 'visible' : 'hidden'
    }

    return {
      isLoaded,
      permissions: permissions ?? null,
      metadata: metadata ?? null,
      can,
      canAccess,
      fieldTier,
      canSeeField,
      visibleFields,
      isFieldVisible,
      getFieldVisibility,
      isOwner,
    }
  }, [permissions, permissionsLoaded, metadata, metadataLoaded, userRole, iamPermissions, viewingAsRole, simulatedPerms])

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
