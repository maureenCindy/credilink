import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { SearchInput } from '@/components/common/SearchInput'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import {
  X, Trash2, UsersRound, Filter,
  UserPlus, UserMinus, ShieldOff, ShieldCheck,
} from 'lucide-react'
import type { StaffGroup } from '@/types/staff-group.types'
import type { User } from '@/types/auth.types'

export function StaffTab() {
  const [users, setUsers] = useState<User[]>([])
  const [groups, setGroups] = useState<StaffGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10
  const [showInvite, setShowInvite] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '', group: '' })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [actionLoading, setActionLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{ type: 'remove' | 'delete' | 'enable'; userIds: string[]; label: string } | null>(null)
  const [disableModal, setDisableModal] = useState<User | null>(null)
  const [disableReason, setDisableReason] = useState('')
  const currentUser = useAuthStore((s) => s.user)

  const fetchUsers = useCallback(() => {
    setLoading(true)
    usersApi.getAll()
      .then((res) => setUsers(res.data.data))
      .catch(() => toast.error('Failed to load staff'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchUsers()
    staffGroupsApi.getAll()
      .then((res) => {
        setGroups(res.data.data)
        if (res.data.data.length > 0) setInviteForm(f => ({ ...f, group: res.data.data[0].name }))
      })
      .catch(() => {})
  }, [fetchUsers])

  const handleInvite = async () => {
    if (!inviteForm.email.trim() || !inviteForm.firstName.trim() || !inviteForm.lastName.trim()) {
      toast.error('Please fill in all required fields')
      return
    }
    setInviting(true)
    try {
      const selectedGroup = groups.find(g => g.name === inviteForm.group)
      await usersApi.invite({
        email: inviteForm.email.trim(),
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        role: 'STAFF',
        staffGroupId: selectedGroup?.id,
      })
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', firstName: '', lastName: '', group: groups[0]?.name || '' })
      setShowInvite(false)
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const handleInviteKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleInvite()
    }
  }

  const filtered = users.filter((u) =>
    u.role !== 'OWNER' && `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(search.toLowerCase())
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize)

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selected.size === paged.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(paged.map(u => u.id)))
    }
  }

  const selectedWithGroup = [...selected].filter(id => {
    const u = users.find(u => u.id === id)
    return u && u.staffGroupId
  })

  const handleRemoveFromGroup = (userIds: string[]) => {
    if (userIds.length === 0) return
    const label = userIds.length === 1 ? 'this user' : `${userIds.length} users`
    setConfirmAction({ type: 'remove', userIds, label: `Remove ${label} from their group?` })
  }

  const handleDisableUser = (user: User) => {
    setDisableReason('')
    setDisableModal(user)
  }

  const handleEnableUser = (user: User) => {
    setConfirmAction({ type: 'enable', userIds: [user.id], label: `Re-enable "${user.firstName} ${user.lastName}"? They will be able to log in again.` })
  }

  const handleDeleteUser = (user: User) => {
    setConfirmAction({ type: 'delete', userIds: [user.id], label: `Delete "${user.firstName} ${user.lastName}"? This action cannot be undone.` })
  }

  const executeConfirmAction = async () => {
    if (!confirmAction) return
    const { type, userIds } = confirmAction
    setConfirmAction(null)
    setActionLoading(true)
    try {
      if (type === 'remove') {
        const res = await usersApi.removeFromGroup(userIds)
        toast.success(res.data.message)
        setSelected(new Set())
      } else if (type === 'enable') {
        await usersApi.enable(userIds[0])
        const u = users.find(u => u.id === userIds[0])
        toast.success(`"${u?.firstName} ${u?.lastName}" has been re-enabled`)
      } else if (type === 'delete') {
        await usersApi.delete(userIds[0])
        const u = users.find(u => u.id === userIds[0])
        toast.success(`"${u?.firstName} ${u?.lastName}" deleted`)
        setSelected(prev => { const next = new Set(prev); next.delete(userIds[0]); return next })
      }
      fetchUsers()
    } catch (err: any) {
      const fallback = type === 'remove' ? 'Failed to remove from group' : type === 'enable' ? 'Failed to enable user' : 'Failed to delete user'
      toast.error(err?.response?.data?.message || fallback)
    } finally {
      setActionLoading(false)
    }
  }

  const executeDisable = async () => {
    if (!disableModal) return
    const user = disableModal
    setDisableModal(null)
    setActionLoading(true)
    try {
      await usersApi.disable(user.id, disableReason.trim() || undefined)
      toast.success(`"${user.firstName} ${user.lastName}" has been disabled`)
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to disable user')
    } finally {
      setActionLoading(false)
    }
  }

  useEffect(() => { setPage(0) }, [search])

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
    <div className="w-full rounded-lg border bg-card p-6 space-y-4 overflow-x-auto">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search staff..."
            className="sm:w-64"
          />
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted">
            <Filter className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <UserPlus className="h-4 w-4" />
          Invite Staff
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-md border bg-muted/50 px-4 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="h-4 w-px bg-border" />
          {selectedWithGroup.length > 0 && (
            <button
              onClick={() => handleRemoveFromGroup(selectedWithGroup)}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              <UserMinus className="h-3.5 w-3.5" />
              Remove from group ({selectedWithGroup.length})
            </button>
          )}
          <button
            onClick={() => { setSelected(new Set()) }}
            className="ml-auto text-xs text-muted-foreground hover:text-foreground"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      {paged.length === 0 && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <UsersRound className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-lg font-medium">No staff found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search ? 'Try adjusting your search' : 'Get started by inviting your first team member'}
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-300"
                    checked={paged.length > 0 && selected.size === paged.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Email</th>
                <th className="px-4 py-3 text-left font-medium">Role</th>
                <th className="px-4 py-3 text-left font-medium">Group</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="w-28 px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((user) => {
                const isOwner = user.role === 'OWNER'
                const isSelf = user.id === currentUser?.id
                const hasGroup = !!user.staffGroupId
                return (
                <tr key={user.id} className={cn('border-b last:border-0 hover:bg-muted/30', selected.has(user.id) && 'bg-primary/5')}>
                  <td className="px-4 py-3">
                    {!isOwner && !isSelf && (
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300"
                        checked={selected.has(user.id)}
                        onChange={() => toggleSelect(user.id)}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                        {user.firstName.charAt(0)}{user.lastName.charAt(0)}
                      </div>
                      <span className="font-medium">{user.firstName} {user.lastName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                  <td className="px-4 py-3">
                    <span className="text-sm">{ROLE_LABELS[user.role]}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {groups.find(g => g.id === user.staffGroupId)?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className={cn(
                        'inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                        user.status === 'Active'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : user.status === 'Pending'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      )}>
                        {user.status}
                      </span>
                      {user.statusReason && (
                        <span className="text-[10px] text-muted-foreground">{user.statusReason}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {!isOwner && !isSelf && (
                    <div className="flex items-center justify-end gap-1">
                      {user.status === 'Active' && (
                        <button
                          onClick={() => handleDisableUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900/30 dark:hover:text-red-400 disabled:opacity-50"
                          title="Disable user"
                        >
                          <ShieldOff className="h-4 w-4" />
                        </button>
                      )}
                      {user.status === 'Suspended' && (
                        <button
                          onClick={() => handleEnableUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-green-100 hover:text-green-700 dark:hover:bg-green-900/30 dark:hover:text-green-400 disabled:opacity-50"
                          title="Re-enable user"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </button>
                      )}
                      {hasGroup && (
                        <button
                          onClick={() => handleRemoveFromGroup([user.id])}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-amber-100 hover:text-amber-700 dark:hover:bg-amber-900/30 dark:hover:text-amber-400 disabled:opacity-50"
                          title="Remove from group"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                      {!hasGroup && (
                        <button
                          onClick={() => handleDeleteUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                          title="Delete user"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    )}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages} ({filtered.length} total)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Next
            </button>
          </div>
        </div>
        </>
      )}
    </div>

    {/* Invite Staff Modal */}
    {showInvite && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <h3 className="text-base font-semibold">Invite Staff</h3>
            <button onClick={() => setShowInvite(false)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4" onKeyDown={handleInviteKeyDown}>
            <p className="text-sm text-muted-foreground">
              Staff will receive an email invitation with a secure sign-in link.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium">Email Address <span className="text-destructive">*</span></label>
              <input
                type="email"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="colleague@company.com"
                value={inviteForm.email}
                onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">First Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Lisa"
                  value={inviteForm.firstName}
                  onChange={e => setInviteForm(f => ({ ...f, firstName: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Last Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Karimi"
                  value={inviteForm.lastName}
                  onChange={e => setInviteForm(f => ({ ...f, lastName: e.target.value }))}
                />
              </div>
            </div>
            {groups.length > 0 && (
              <div>
                <label className="mb-1 block text-sm font-medium">Permission Group</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={inviteForm.group}
                  onChange={e => setInviteForm(f => ({ ...f, group: e.target.value }))}
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setShowInvite(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={handleInvite}
              disabled={inviting}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {inviting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Confirm action modal (remove from group, delete, enable) */}
    <ConfirmDialog
      open={!!confirmAction}
      onConfirm={executeConfirmAction}
      onCancel={() => setConfirmAction(null)}
      title={confirmAction?.type === 'remove' ? 'Remove from group' : confirmAction?.type === 'delete' ? 'Delete user' : 'Re-enable user'}
      description={confirmAction?.label}
      confirmLabel={confirmAction?.type === 'delete' ? 'Delete' : confirmAction?.type === 'remove' ? 'Remove' : 'Enable'}
      variant={confirmAction?.type === 'enable' ? 'default' : 'danger'}
    />

    {/* Disable user modal with reason input */}
    {disableModal && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <h3 className="text-base font-semibold">Disable User</h3>
            <button onClick={() => setDisableModal(null)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4">
            <p className="text-sm text-muted-foreground">
              Disable <span className="font-medium text-foreground">"{disableModal.firstName} {disableModal.lastName}"</span>? They will be logged out immediately and unable to log in again.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium">Reason <span className="text-muted-foreground font-normal">(optional)</span></label>
              <input
                type="text"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="e.g. Contract ended"
                value={disableReason}
                onChange={e => setDisableReason(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') executeDisable() }}
                autoFocus
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setDisableModal(null)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={executeDisable}
              className="inline-flex items-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-700"
            >
              Disable
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
