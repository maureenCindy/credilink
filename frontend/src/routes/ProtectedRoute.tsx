import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useOnboardingStore } from '@/stores/onboarding.store'
import type { Role } from '@/types/auth.types'

interface ProtectedRouteProps {
  allowedRoles?: Role[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  // Wait for auth bootstrap to complete before making any redirect decisions
  if (isBootstrapping) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />
  }

  if (allowedRoles && user?.role && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  // For OWNER users on protected app routes (not /onboarding), check if onboarding is done
  if (
    user?.role === 'OWNER' &&
    location.pathname !== '/onboarding'
  ) {
    const { completedSteps } = useOnboardingStore.getState()
    const requiredStepsDone = completedSteps.has(1) && completedSteps.has(2)
    if (!requiredStepsDone) {
      return <Navigate to="/onboarding" replace />
    }
  }

  return <Outlet />
}
