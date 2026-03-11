import { useState } from 'react'
import { useStaffGroups, useCreateStaffGroup, useUpdateStaffGroup, useDeleteStaffGroup } from '@/hooks/useStaffGroups'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import { RowActionMenu } from '@/components/common/RowActionMenu'
import { Plus, Pencil, Trash2, UsersRound, Shield } from 'lucide-react'
import type { StaffGroup, CreateStaffGroupRequest, UpdateStaffGroupRequest } from '@/types/staff-group.types'
import { AVAILABLE_PERMISSIONS } from '@/types/staff-group.types'

interface GroupFormData {
  name: string
  description: string
  memberIds: string[]
  permissions: string[]
}

const EMPTY_FORM: GroupFormData = {
  name: '',
  description: '',
  memberIds: [],
  permissions: [],
}

// Group permissions by category
const permissionsByCategory = AVAILABLE_PERMISSIONS.reduce(
  (acc, perm) => {
    if (!acc[perm.category]) acc[perm.category] = []
    acc[perm.category].push(perm)
    return acc
  },
  {} as Record<string, typeof AVAILABLE_PERMISSIONS[number][]>
)

export default function StaffGroupListPage() {
  const [showForm, setShowForm] = useState(false)
  const [editingGroup, setEditingGroup] = useState<StaffGroup | null>(null)
  const [form, setForm] = useState<GroupFormData>(EMPTY_FORM)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)

  const { data, isLoading } = useStaffGroups()
  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((res) => res.data),
  })

  const createGroup = useCreateStaffGroup()
  const updateGroup = useUpdateStaffGroup()
  const deleteGroup = useDeleteStaffGroup()

  const groups = data?.data ?? []
  const users = usersData?.data ?? []
  const staffUsers = users.filter((u) => u.role !== 'INVESTOR')

  function openCreate() {
    setEditingGroup(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(group: StaffGroup) {
    setEditingGroup(group)
    setForm({
      name: group.name,
      description: group.description ?? '',
      memberIds: group.members.map((m) => m.userId),
      permissions: group.permissions ?? [],
    })
    setShowForm(true)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = {
      name: form.name,
      description: form.description || undefined,
      memberIds: form.memberIds,
      permissions: form.permissions,
    }
    if (editingGroup) {
      updateGroup.mutate(
        { id: editingGroup.id, data: payload as UpdateStaffGroupRequest },
        { onSuccess: () => setShowForm(false) }
      )
    } else {
      createGroup.mutate(payload as CreateStaffGroupRequest, {
        onSuccess: () => setShowForm(false),
      })
    }
  }

  function handleDelete(id: string) {
    deleteGroup.mutate(id, {
      onSuccess: () => setShowDeleteConfirm(null),
    })
  }

  function toggleMember(userId: string) {
    setForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(userId)
        ? prev.memberIds.filter((id) => id !== userId)
        : [...prev.memberIds, userId],
    }))
  }

  function togglePermission(permission: string) {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter((p) => p !== permission)
        : [...prev.permissions, permission],
    }))
  }

  function toggleCategoryPermissions(category: string) {
    const categoryPerms = permissionsByCategory[category].map((p) => p.value)
    const allSelected = categoryPerms.every((p) => form.permissions.includes(p))
    setForm((prev) => ({
      ...prev,
      permissions: allSelected
        ? prev.permissions.filter((p) => !categoryPerms.includes(p))
        : [...new Set([...prev.permissions, ...categoryPerms])],
    }))
  }

  function getRowActions(group: StaffGroup) {
    return [
      { label: 'Edit', icon: Pencil, onClick: () => openEdit(group) },
      { label: 'Delete', icon: Trash2, onClick: () => setShowDeleteConfirm(group.id), destructive: true },
    ]
  }

  function getPermissionLabel(value: string): string {
    return AVAILABLE_PERMISSIONS.find((p) => p.value === value)?.label ?? value
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Staff Groups</h1>
              <p className="text-muted-foreground">Organize staff into groups with specific permissions</p>
            </div>
            <button
              onClick={openCreate}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              Create Group
            </button>
          </div>

          {/* Content */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Loading staff groups...</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
              <UsersRound className="h-12 w-12 text-muted-foreground/50" />
              <p className="mt-4 text-lg font-medium">No staff groups</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first group to organize staff
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">Name</th>
                    <th className="px-4 py-3 text-left font-medium">Description</th>
                    <th className="px-4 py-3 text-left font-medium">Permissions</th>
                    <th className="px-4 py-3 text-left font-medium">Members</th>
                    <th className="px-4 py-3 text-left font-medium">Created</th>
                    <th className="w-12 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => (
                    <tr key={group.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{group.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {group.description || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {(group.permissions?.length ?? 0) > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {group.permissions!.slice(0, 3).map((perm) => (
                              <span
                                key={perm}
                                className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                              >
                                {getPermissionLabel(perm)}
                              </span>
                            ))}
                            {group.permissions!.length > 3 && (
                              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                +{group.permissions!.length - 3} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <UsersRound className="h-4 w-4 text-muted-foreground" />
                          <span>{group.members.length}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(group.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <RowActionMenu actions={getRowActions(group)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold">
              {editingGroup ? 'Edit Staff Group' : 'Create Staff Group'}
            </h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Group name"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Optional description..."
                />
              </div>

              {/* Permissions */}
              <div>
                <label className="flex items-center gap-1.5 text-sm font-medium">
                  <Shield className="h-4 w-4" />
                  Permissions
                </label>
                <div className="mt-1 max-h-56 overflow-y-auto rounded-md border bg-background p-3">
                  {Object.entries(permissionsByCategory).map(([category, perms]) => {
                    const categoryPerms = perms.map((p) => p.value)
                    const allSelected = categoryPerms.every((p) => form.permissions.includes(p))
                    const someSelected = categoryPerms.some((p) => form.permissions.includes(p))
                    return (
                      <div key={category} className="mb-3 last:mb-0">
                        <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-muted">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = someSelected && !allSelected
                            }}
                            onChange={() => toggleCategoryPermissions(category)}
                            className="h-4 w-4 rounded border-gray-300"
                          />
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {category}
                          </span>
                        </label>
                        <div className="ml-6 mt-0.5 space-y-0.5">
                          {perms.map((perm) => (
                            <label
                              key={perm.value}
                              className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-muted"
                            >
                              <input
                                type="checkbox"
                                checked={form.permissions.includes(perm.value)}
                                onChange={() => togglePermission(perm.value)}
                                className="h-4 w-4 rounded border-gray-300"
                              />
                              <span className="text-sm">{perm.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
                {form.permissions.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {form.permissions.length} permission{form.permissions.length !== 1 ? 's' : ''} selected
                  </p>
                )}
              </div>

              {/* Members */}
              <div>
                <label className="text-sm font-medium">Members</label>
                <div className="mt-1 max-h-48 overflow-y-auto rounded-md border bg-background p-2">
                  {staffUsers.length === 0 ? (
                    <p className="py-2 text-center text-sm text-muted-foreground">No staff users found</p>
                  ) : (
                    staffUsers.map((u) => (
                      <label
                        key={u.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={form.memberIds.includes(u.id)}
                          onChange={() => toggleMember(u.id)}
                          className="h-4 w-4 rounded border-gray-300"
                        />
                        <span className="text-sm">
                          {u.firstName} {u.lastName}
                        </span>
                        <span className="text-xs text-muted-foreground">({u.role})</span>
                      </label>
                    ))
                  )}
                </div>
                {form.memberIds.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {form.memberIds.length} member{form.memberIds.length !== 1 ? 's' : ''} selected
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createGroup.isPending || updateGroup.isPending}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {editingGroup ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-lg border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Delete Staff Group</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Are you sure you want to delete this staff group? This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                disabled={deleteGroup.isPending}
                className="inline-flex h-9 items-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
