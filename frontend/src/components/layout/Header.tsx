import { Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useViewingAsRole } from '@/stores/portfolio.store'
import { MobileNav } from './MobileNav'
import { Breadcrumbs } from './Breadcrumbs'
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown'

export function Header() {
  const user = useAuthStore((s) => s.user)
  const viewingAs = useViewingAsRole()
  // Owner has no portfolio_role row by design (god-mode via tenant-Owner bypass). When they
  // simulate another role via the RoleSwitcher, viewingAs holds that role's display name; when
  // they aren't simulating, show "Owner". For non-owner accounts we fall back to user.role.
  const roleLabel = viewingAs
    ?? (user?.role === 'OWNER' ? 'Owner' : user?.role ?? '')

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-card px-6">
      <div className="lg:hidden">
        <MobileNav />
      </div>
      <div className="hidden lg:block">
        <Breadcrumbs />
      </div>
      <div className="flex items-center gap-4">
        <NotificationDropdown />
        <Link to="/settings" className="hidden items-center gap-3 md:flex rounded-md px-2 py-1.5 -mx-2 transition-colors hover:bg-muted">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div>
            <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-muted-foreground">{roleLabel}</p>
          </div>
        </Link>
      </div>
    </header>
  )
}
