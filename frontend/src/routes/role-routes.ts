import type { Role } from '@/types/auth.types'

/**
 * Defines which route prefixes each role can access.
 * Route matching is prefix-based: '/loans' matches '/loans', '/loans/new', '/loans/:id', etc.
 */
export const ROLE_ROUTE_ACCESS: Record<Role, string[]> = {
  OWNER: [
    '/dashboard',
    '/investors',
    '/loans',
    '/payments',
    '/tasks',
    '/reports',
    '/audit-log',
    '/settings',
  ],
  ADMIN: [
    '/dashboard',
    '/investors',
    '/loans',
    '/payments',
    '/tasks',
    '/reports',
    '/audit-log',
    '/settings',
  ],
  LOAN_OFFICER: [
    '/dashboard',
    '/investors',
    '/loans',
    '/tasks',
    '/settings/profile',
  ],
  FINANCE: [
    '/dashboard',
    '/loans',
    '/payments',
    '/tasks',
    '/reports',
    '/settings/profile',
  ],
  INVESTOR: [
    '/dashboard',
    '/loans',
    '/settings/profile',
  ],
}

/**
 * Checks whether a given role is allowed to access a specific path.
 * Uses prefix matching so that '/loans' grants access to '/loans/new', '/loans/:id', etc.
 */
export function canAccessRoute(role: string, path: string): boolean {
  const allowedPrefixes = ROLE_ROUTE_ACCESS[role as Role]
  if (!allowedPrefixes) return false

  return allowedPrefixes.some((prefix) => path === prefix || path.startsWith(prefix + '/'))
}
