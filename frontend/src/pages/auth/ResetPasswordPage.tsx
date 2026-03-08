import { Link } from 'react-router-dom'

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8 text-center">
        <h1 className="text-3xl font-bold">Set New Password</h1>
        <p className="text-muted-foreground">Password reset functionality coming soon.</p>
        <Link to="/login" className="text-primary hover:underline">Back to login</Link>
      </div>
    </div>
  )
}
