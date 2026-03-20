import { Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { ROLE_LABELS } from '@/lib/constants'
import { MobileNav } from './MobileNav'
import { Breadcrumbs } from './Breadcrumbs'
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown'

export function Header() {
  const user = useAuthStore((s) => s.user)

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
        <Link to="/profile" className="hidden items-center gap-3 md:flex rounded-md px-2 py-1.5 -mx-2 transition-colors hover:bg-muted">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div>
            <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-muted-foreground">{user?.role ? ROLE_LABELS[user.role] : ''}</p>
          </div>
        </Link>
      </div>
    </header>
  )
}
