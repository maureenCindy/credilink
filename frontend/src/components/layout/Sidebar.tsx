import { useState, useRef, useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { useLogout } from '@/hooks/useAuth'
import { usePermissions } from '@/providers/PermissionProvider'
import { NAV_ITEMS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings, ChevronLeft, ChevronRight,
  LogOut, UsersRound, Calculator,
} from 'lucide-react'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings, UsersRound, Calculator,
}

export function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()
  const userRole = useAuthStore((s) => s.user?.role)
  const user = useAuthStore((s) => s.user)
  const tenantName = useAuthStore((s) => s.tenant?.name)
  const planTier = useAuthStore((s) => s.tenant?.subscriptionTier)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const { canAccess, isOwner } = usePermissions()

  const [popoverOpen, setPopoverOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  const visibleItems = useMemo(() =>
    NAV_ITEMS.filter((item) => {
      // Basic role check
      if (!userRole || !item.roles.includes(userRole)) return false
      // Owner-only items
      if (item.ownerOnly && !isOwner) return false
      // Entity permission check for staff
      if (item.entity && !isOwner && !canAccess(item.entity)) return false
      return true
    }),
    [userRole, isOwner, canAccess]
  )

  // Close popover on click outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false)
      }
    }
    if (popoverOpen) {
      document.addEventListener('mousedown', handleClick)
      return () => document.removeEventListener('mousedown', handleClick)
    }
  }, [popoverOpen])

  // Close popover on route change
  useEffect(() => {
    setPopoverOpen(false)
  }, [location.pathname])

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-border bg-card transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
        {!collapsed && (
          <div className="truncate">
            <h2 className="text-sm font-bold text-sidebar-foreground">Tenora</h2>
            <p className="truncate text-xs text-muted-foreground">{tenantName}</p>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {(() => {
          const ungrouped = visibleItems.filter((item) => !item.group)
          const groups = visibleItems.reduce<Record<string, typeof visibleItems>>((acc, item) => {
            if (item.group) {
              ;(acc[item.group] ??= []).push(item)
            }
            return acc
          }, {})

          return (
            <>
              <div className="space-y-1">
                {ungrouped.map((item) => {
                  const Icon = iconMap[item.icon]
                  const isActive = location.pathname.startsWith(item.path)
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                        collapsed && 'justify-center px-2'
                      )}
                    >
                      {Icon && <Icon className="h-5 w-5 shrink-0" />}
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  )
                })}
              </div>

              {Object.entries(groups).map(([groupName, items]) => (
                <div key={groupName} className="mt-4">
                  <hr className="mb-3 border-sidebar-border" />
                  {!collapsed && (
                    <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                      {groupName}
                    </p>
                  )}
                  <div className="space-y-1">
                    {items.map((item) => {
                      const Icon = iconMap[item.icon]
                      const isActive = location.pathname.startsWith(item.path)
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className={cn(
                            'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                              : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                            collapsed && 'justify-center px-2'
                          )}
                        >
                          {Icon && <Icon className="h-5 w-5 shrink-0" />}
                          {!collapsed && <span>{item.label}</span>}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}
            </>
          )
        })()}
      </nav>

      {/* Bottom settings popover trigger */}
      <div className="relative border-t border-sidebar-border px-2 py-3" ref={popoverRef}>
        <button
          onClick={() => setPopoverOpen((o) => !o)}
          className={cn(
            'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            collapsed && 'justify-center px-2',
            popoverOpen && 'bg-sidebar-accent text-sidebar-accent-foreground'
          )}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium">{user?.firstName} {user?.lastName}</p>
              {planTier && userRole !== 'STAFF' && (
                <p className="truncate text-xs text-muted-foreground">{planTier.charAt(0) + planTier.slice(1).toLowerCase()} Plan</p>
              )}
            </div>
          )}
        </button>

        {/* Popover menu */}
        {popoverOpen && (
          <div className="absolute bottom-full left-2 right-2 mb-2 overflow-hidden rounded-lg border bg-popover shadow-lg">
            <div className="border-b px-4 py-3">
              <p className="truncate text-sm font-medium">{user?.email}</p>
            </div>
            <div className="py-1">
              <button
                onClick={() => navigate('/settings')}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-popover-foreground hover:bg-accent"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button
                onClick={logout}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-popover-foreground hover:bg-accent"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
