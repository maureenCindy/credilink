import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'

export default function DashboardRedirect() {
  const role = useAuthStore((s) => s.user?.role)

  if (role === 'STAFF') {
    return <Navigate to="/dashboard/loan-officer" replace />
  }

  return <Navigate to="/dashboard/admin" replace />
}
