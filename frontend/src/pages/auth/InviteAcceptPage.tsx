import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import apiClient from '@/api/client'

export default function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')

  const acceptInvite = useMutation({
    mutationFn: (data: { token: string; firstName?: string; lastName?: string }) =>
      apiClient.post('/users/accept-invite', data),
    onSuccess: (response) => {
      const { accessToken, user, tenant } = response.data.data
      setAuth(accessToken, user, tenant)
      toast.success('Welcome to the team!')
      navigate('/dashboard')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to accept invitation'
      toast.error(message)
    },
  })

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="text-center">
          <h1 className="text-xl font-bold text-foreground">Invalid invitation link</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This link is invalid or has expired.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Accept Invitation</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Complete your profile to join the workspace.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            acceptInvite.mutate({
              token,
              firstName: firstName || undefined,
              lastName: lastName || undefined,
            })
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-foreground">
                First name
              </label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label htmlFor="lastName" className="block text-sm font-medium text-foreground">
                Last name
              </label>
              <input
                id="lastName"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={acceptInvite.isPending}
            className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
          >
            {acceptInvite.isPending ? 'Joining...' : 'Join Workspace'}
          </button>
        </form>
      </div>
    </div>
  )
}
