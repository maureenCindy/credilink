import { Link } from 'react-router-dom'

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-6xl font-bold">403</h1>
      <p className="text-muted-foreground">You don't have permission to access this page</p>
      <Link to="/dashboard" className="text-primary hover:underline">Go to dashboard</Link>
    </div>
  )
}
