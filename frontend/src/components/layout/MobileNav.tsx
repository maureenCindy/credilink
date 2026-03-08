import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, LayoutDashboard, Users, Landmark, CreditCard, CheckSquare, BarChart3, ScrollText, Settings } from 'lucide-react'
import { useAuthStore } from '@/stores/auth.store'
import { NAV_ITEMS } from '@/lib/constants'
import { cn } from '@/lib/utils'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings,
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const userRole = useAuthStore((s) => s.user?.role)
  const tenantName = useAuthStore((s) => s.tenant?.name)

  const visibleItems = NAV_ITEMS.filter(
    (item) => userRole && item.roles.includes(userRole)
  )

  // Close drawer on route change
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const handleClose = useCallback(() => setOpen(false), [])

  return (
    <>
      {/* Hamburger button - visible on mobile only */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground lg:hidden"
        aria-label="Open navigation menu"
      >
        <Menu className="h-6 w-6" />
      </button>

      {/* Backdrop overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      {/* Slide-over drawer */}
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-sidebar-background shadow-xl transition-transform duration-300 ease-in-out lg:hidden',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <div className="truncate">
            <h2 className="text-sm font-bold text-sidebar-foreground">CrediLink</h2>
            <p className="truncate text-xs text-muted-foreground">{tenantName}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
          {visibleItems.map((item) => {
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
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                {Icon && <Icon className="h-5 w-5 shrink-0" />}
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </>
  )
}
