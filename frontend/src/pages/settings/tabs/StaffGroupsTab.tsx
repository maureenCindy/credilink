import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { SearchInput } from '@/components/common/SearchInput'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import StaffGroupEditor from '../StaffGroupEditor'
import {
  Pencil, X, Eye, Trash2, UsersRound, Plus, Filter, UserPlus,
} from 'lucide-react'
import type { StaffGroup } from '@/types/staff-group.types'

export function StaffGroupsTab() {
  const [groups, setGroups] = useState<StaffGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10
  const [editorGroup, setEditorGroup] = useState<StaffGroup | null | undefined>(undefined) // undefined = closed, null = new, StaffGroup = editing
  const [editorReadOnly, setEditorReadOnly] = useState(false)
  const [editorInitialTab, setEditorInitialTab] = useState<'identity' | 'access' | 'visibility' | 'members'>('identity')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<StaffGroup | null>(null)
  const [inviteForGroup, setInviteForGroup] = useState<StaffGroup | null>(null)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '' })

  const handleGroupInvite = async () => {
    if (!inviteForm.email.trim() || !inviteForm.firstName.trim() || !inviteForm.lastName.trim()) {
      toast.error('Please fill in all required fields')
      return
    }
    setInviting(true)
    try {
      await usersApi.invite({
        email: inviteForm.email.trim(),
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        role: 'STAFF',
        staffGroupId: inviteForGroup?.id,
      })
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', firstName: '', lastName: '' })
      setInviteForGroup(null)
      fetchGroups()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const fetchGroups = useCallback(() => {
    setLoading(true)
    staffGroupsApi.getAll()
      .then((res) => setGroups(res.data.data))
      .catch(() => toast.error('Failed to load staff groups'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchGroups() }, [fetchGroups])

  const handleDelete = async (group: StaffGroup) => {
    if (group.isSystem) {
      toast.error('System groups cannot be deleted')
      return
    }
    if (group.assignedStaffCount > 0 || group.members.length > 0) {
      toast.error('Cannot delete a group that has members. Remove all members first.')
      return
    }
    setConfirmDeleteGroup(group)
  }

  const executeDeleteGroup = async () => {
    const group = confirmDeleteGroup
    if (!group) return
    setConfirmDeleteGroup(null)
    setDeleting(group.id)
    try {
      await staffGroupsApi.delete(group.id)
      toast.success(`"${group.name}" deleted`)
      fetchGroups()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete group')
    } finally {
      setDeleting(null)
    }
  }

  const filtered = groups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize)

  useEffect(() => { setPage(0) }, [search])

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
    <div className="w-full rounded-lg border bg-card p-6 space-y-4 overflow-x-auto">
      {/* Toolbar: Search + Filter + Add */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search groups..."
            className="sm:w-64"
          />
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted">
            <Filter className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setEditorGroup(null)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Add Group
        </button>
      </div>

      {/* Table */}
      {paged.length === 0 && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <UsersRound className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-lg font-medium">No staff groups found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search ? 'Try adjusting your search' : 'Get started by adding your first group'}
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Members</th>
                <th className="px-4 py-3 text-left font-medium">Feature Access</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="w-28 px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((group) => (
                <tr key={group.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: group.colour || '#6b7280' }}
                      />
                      <span className="font-medium">{group.name}</span>
                      {group.isSystem && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">System</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {group.assignedStaffCount} member{group.assignedStaffCount !== 1 ? 's' : ''}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(group.featureAccess || {})
                        .filter(([, access]) => access.enabled)
                        .map(([entity]) => (
                          <span key={entity} className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium capitalize text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                            {entity}
                          </span>
                        ))}
                      {!Object.values(group.featureAccess || {}).some(a => a.enabled) && (
                        <span className="text-[11px] text-muted-foreground">None</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                      Active
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setEditorReadOnly(true); setEditorGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button onClick={() => { setEditorReadOnly(false); setEditorGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => { setInviteForm({ email: '', firstName: '', lastName: '' }); setInviteForGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Invite Staff">
                        <UserPlus className="h-4 w-4" />
                      </button>
                      {!group.isSystem && (
                        <button
                          onClick={() => handleDelete(group)}
                          disabled={deleting === group.id || group.assignedStaffCount > 0 || group.members.length > 0}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30 disabled:pointer-events-none"
                          title={group.assignedStaffCount > 0 || group.members.length > 0 ? 'Remove all members before deleting' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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

    {/* Staff Group Editor Modal */}
    {editorGroup !== undefined && (
      <StaffGroupEditor
        group={editorGroup}
        readOnly={editorReadOnly}
        initialTab={editorInitialTab}
        onClose={() => { setEditorGroup(undefined); setEditorReadOnly(false); setEditorInitialTab('identity') }}
        onSaved={() => { setEditorGroup(undefined); setEditorReadOnly(false); setEditorInitialTab('identity'); fetchGroups() }}
      />
    )}

    {/* Invite Staff to Group Modal */}
    {inviteForGroup && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <div>
              <h3 className="text-base font-semibold">Invite Staff</h3>
              <p className="text-xs text-muted-foreground">
                Assigning to <span className="font-medium text-foreground">{inviteForGroup.name}</span>
              </p>
            </div>
            <button onClick={() => setInviteForGroup(null)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4">
            <p className="text-sm text-muted-foreground">
              Staff will receive an email invitation and be assigned to this group.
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
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setInviteForGroup(null)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={handleGroupInvite}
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

    <ConfirmDialog
      open={!!confirmDeleteGroup}
      onConfirm={executeDeleteGroup}
      onCancel={() => setConfirmDeleteGroup(null)}
      title={`Delete "${confirmDeleteGroup?.name}"?`}
      description="This action cannot be undone."
      confirmLabel="Delete"
      variant="danger"
    />
    </>
  )
}
