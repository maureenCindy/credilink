import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'

export function OwnerRoute({ children }: { children: React.ReactNode }) {
  const userRole = useAuthStore((s) => s.user?.role)

  if (userRole !== 'OWNER') {
    return <Navigate to="/unauthorized" replace />
  }

  return <>{children}</>
}
