import { Navigate } from 'react-router-dom'

/**
 * Redirects legacy dashboard paths to the unified dashboard.
 */
export default function DashboardRedirect() {
  return <Navigate to="/dashboard" replace />
}
