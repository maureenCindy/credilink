import { Navigate } from 'react-router-dom'

/**
 * Redirects /portfolios/:id/dashboard and /portfolios to the main dashboard.
 * With portfolio roles, there's one dashboard — no admin/staff split.
 */
export default function DashboardRedirect() {
  return <Navigate to="/dashboard/admin" replace />
}
