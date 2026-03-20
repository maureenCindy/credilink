import { Navigate } from 'react-router-dom'
import { usePermissions } from '@/providers/PermissionProvider'
import type { PermissionEntity } from '@/types/permissions.types'

interface PermissionRouteProps {
  entity: PermissionEntity
  children: React.ReactNode
}

/**
 * Route guard that checks entity-level permission.
 * Owners always pass. Staff must have the entity enabled in their group.
 */
export function PermissionRoute({ entity, children }: PermissionRouteProps) {
  const { canAccess, isLoaded, isOwner } = usePermissions()

  // While loading, owners pass through; staff waits
  if (!isLoaded && !isOwner) return null

  if (!canAccess(entity)) {
    return <Navigate to="/unauthorized" replace />
  }

  return <>{children}</>
}
