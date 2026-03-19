import { useState, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useTasks, useMyTasks, useTaskSummary, useCreateTask, useUpdateTask, useUpdateTaskStatus, useDeleteTask, useClaimTask, useReassignTask, useBulkReassign } from '@/hooks/useTasks'
import { usePermissions } from '@/providers/PermissionProvider'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { AdvancedFilterPanel, type FilterValues } from '@/components/common/AdvancedFilterPanel'
import { StatCard } from '@/components/common/StatCard'
import { EmptyState } from '@/components/common/EmptyState'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import {
  Plus, Pencil, Eye, Play, CheckCircle, XCircle, RotateCcw,
  Hand, Trash2, ListChecks, Printer, Download, Search, UserRoundCog,
} from 'lucide-react'
import type { Task, CreateTaskRequest, UpdateTaskRequest, ReassignTaskRequest } from '@/types/task.types'
import { useQuery } from '@tanstack/react-query'
import { tasksApi } from '@/api/tasks.api'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { queryKeys } from '@/lib/query-keys'

import { TaskFilterBar } from './components/TaskFilterBar'
import { TaskTable } from './components/TaskTable'
import { CreateTaskModal } from './components/CreateTaskModal'
import { ReassignTaskModal } from './components/ReassignTaskModal'
import { BulkReassignModal } from './components/BulkReassignModal'
import {
  STATUS_CARD_CONFIG,
  FILTER_SECTIONS,
  EMPTY_FORM,
  type AssignmentType,
  type TaskFormData,
} from './components/task-constants'

const DEFAULT_FILTERS: FilterValues = {
  sort: '',
}

export default function TaskListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [category, setCategory] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<FilterValues>(DEFAULT_FILTERS)
  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskFormData>(EMPTY_FORM)
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null)
  const [reassigningTask, setReassigningTask] = useState<Task | null>(null)
  const [reassignForm, setReassignForm] = useState<{ assignmentType: AssignmentType; assignedTo: string; assignedGroupId: string }>({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
  const [myTasksOnly, setMyTasksOnly] = useState(false)
  const [showBulkReassign, setShowBulkReassign] = useState(false)
  const [bulkReassignForm, setBulkReassignForm] = useState<{ assignmentType: AssignmentType; assignedTo: string; assignedGroupId: string }>({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
  const deferredSearch = useDeferredValue(search)

  const { can, isOwner, isFieldVisible } = usePermissions()
  const canCreate = can('tasks', 'Create')
  const canDelete = isOwner

  const advancedFilterCount = advancedFilters.sort ? 1 : 0

  const allTasksQuery = useTasks({
    page,
    size: pageSize,
    search: deferredSearch || undefined,
    status: status || undefined,
    priority: priority || undefined,
    category: category || undefined,
    parentOnly: true,
    sort: (advancedFilters.sort as string) || undefined,
  })
  const myTasksQuery = useMyTasks({ page, size: pageSize })

  const data = myTasksOnly ? myTasksQuery.data : allTasksQuery.data
  const isLoading = myTasksOnly ? myTasksQuery.isLoading : allTasksQuery.isLoading
  const isFetching = myTasksOnly ? myTasksQuery.isFetching : allTasksQuery.isFetching

  const { data: summaryData } = useTaskSummary()

  // Lazy-load: only fetch users/groups when a modal is open
  const needsUsers = showForm || !!reassigningTask || showBulkReassign
  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((res) => res.data),
    enabled: needsUsers,
  })
  const { data: parentTasksData } = useQuery({
    queryKey: [...queryKeys.tasks.all, 'parents'],
    queryFn: () => tasksApi.getAll({ parentOnly: true, size: 100 }).then((res) => res.data),
    enabled: showForm && !editingTask,
  })
  const { data: staffGroupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((res) => res.data),
    enabled: needsUsers,
  })

  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const updateStatus = useUpdateTaskStatus()
  const deleteTask = useDeleteTask()
  const claimTask = useClaimTask()
  const reassignTask = useReassignTask()
  const bulkReassign = useBulkReassign()

  const tasks = data?.data ?? []
  const pagination = data?.pagination
  const summary = summaryData?.data
  const users = usersData?.data ?? []
  const parentTasks = parentTasksData?.data ?? []
  const staffGroups = staffGroupsData?.data ?? []

  const allSelected = tasks.length > 0 && tasks.every((t) => selectedIds.has(t.id))

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(tasks.map((t) => t.id)))
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function openCreate() {
    setEditingTask(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(task: Task) {
    setEditingTask(task)
    setForm({
      title: task.title,
      description: task.description ?? '',
      assignmentType: task.assignedGroupId ? 'group' : 'individual',
      assignedTo: task.assignedTo ?? '',
      assignedGroupId: task.assignedGroupId ?? '',
      loanId: task.loanId ?? '',
      dueDate: task.dueDate ?? '',
      priority: task.priority,
      category: task.category ?? '',
      parentTaskId: task.parentTaskId ?? '',
    })
    setShowForm(true)
  }

  function openReassign(task: Task) {
    setReassigningTask(task)
    setReassignForm({
      assignmentType: task.assignedGroupId ? 'group' : 'individual',
      assignedTo: task.assignedTo ?? '',
      assignedGroupId: task.assignedGroupId ?? '',
    })
  }

  function handleReassign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!reassigningTask) return
    const payload: ReassignTaskRequest = {
      assignedTo: reassignForm.assignmentType === 'individual' ? reassignForm.assignedTo || undefined : undefined,
      assignedGroupId: reassignForm.assignmentType === 'group' ? reassignForm.assignedGroupId || undefined : undefined,
    }
    reassignTask.mutate({ id: reassigningTask.id, data: payload }, {
      onSuccess: () => setReassigningTask(null),
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const payload = {
      title: form.title,
      description: form.description || undefined,
      assignedTo: form.assignmentType === 'individual' ? form.assignedTo || undefined : undefined,
      assignedGroupId: form.assignmentType === 'group' ? form.assignedGroupId || undefined : undefined,
      loanId: form.loanId || undefined,
      dueDate: form.dueDate || undefined,
      priority: form.priority,
    }
    if (editingTask) {
      const updatePayload = { ...payload, category: form.category || undefined }
      updateTask.mutate({ id: editingTask.id, data: updatePayload as UpdateTaskRequest }, {
        onSuccess: () => setShowForm(false),
      })
    } else {
      const createPayload = {
        ...payload,
        category: form.category || undefined,
        parentTaskId: form.parentTaskId || undefined,
      }
      createTask.mutate(createPayload as CreateTaskRequest, {
        onSuccess: () => setShowForm(false),
      })
    }
  }

  function getRowActions(task: Task) {
    const actions: Array<{ label: string; icon: typeof Pencil; onClick: () => void; destructive?: boolean }> = []

    actions.push({ label: 'View', icon: Eye, onClick: () => navigate(`/tasks/${task.id}`) })

    if (canCreate) {
      actions.push({ label: 'Edit', icon: Pencil, onClick: () => openEdit(task) })
    }

    if (canCreate && task.status !== 'COMPLETED' && task.status !== 'CANCELLED') {
      actions.push({ label: 'Reassign', icon: UserRoundCog, onClick: () => openReassign(task) })
    }

    if (task.assignedGroupId && task.status === 'OPEN' && !task.claimedBy) {
      actions.push({ label: 'Claim', icon: Hand, onClick: () => claimTask.mutate(task.id) })
    }

    if (task.status === 'OPEN') {
      actions.push({ label: 'Start', icon: Play, onClick: () => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' }) })
    }
    if (task.status === 'IN_PROGRESS') {
      actions.push({ label: 'Complete', icon: CheckCircle, onClick: () => updateStatus.mutate({ id: task.id, status: 'COMPLETED' }) })
    }
    if (task.status !== 'CANCELLED' && task.status !== 'COMPLETED') {
      actions.push({ label: 'Cancel', icon: XCircle, onClick: () => updateStatus.mutate({ id: task.id, status: 'CANCELLED' }), destructive: true })
    }
    if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
      actions.push({ label: 'Reopen', icon: RotateCcw, onClick: () => updateStatus.mutate({ id: task.id, status: 'OPEN' }) })
    }
    if (canDelete) {
      actions.push({ label: 'Delete', icon: Trash2, onClick: () => deleteTask.mutate(task.id), destructive: true })
    }

    return actions
  }

  function handleBulkComplete() {
    selectedIds.forEach((id) => updateStatus.mutate({ id, status: 'COMPLETED' }))
    setSelectedIds(new Set())
  }

  function handleBulkCancel() {
    selectedIds.forEach((id) => updateStatus.mutate({ id, status: 'CANCELLED' }))
    setSelectedIds(new Set())
  }

  function handleBulkReassignSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    bulkReassign.mutate({
      taskIds: [...selectedIds],
      assignedTo: bulkReassignForm.assignmentType === 'individual' ? bulkReassignForm.assignedTo || undefined : undefined,
      assignedGroupId: bulkReassignForm.assignmentType === 'group' ? bulkReassignForm.assignedGroupId || undefined : undefined,
    }, {
      onSuccess: () => {
        setShowBulkReassign(false)
        setSelectedIds(new Set())
        setBulkReassignForm({ assignmentType: 'individual', assignedTo: '', assignedGroupId: '' })
      },
    })
  }

  async function handleExportCsv() {
    try {
      const res = await tasksApi.exportCsv({
        status: status || undefined,
        priority: priority || undefined,
        category: category || undefined,
        search: deferredSearch || undefined,
      })
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.setAttribute('download', 'tasks-export.csv')
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to export tasks')
    }
  }

  const bulkActions = [
    { icon: CheckCircle, label: 'Complete', onClick: handleBulkComplete },
    { icon: XCircle, label: 'Cancel', onClick: handleBulkCancel },
    { icon: UserRoundCog, label: 'Reassign', onClick: () => setShowBulkReassign(true) },
    { icon: Printer, label: 'Print', onClick: () => window.print() },
    { icon: Download, label: 'Export CSV', onClick: handleExportCsv },
  ]

  const hasFilters = !!(search || status || priority || category)

  return (
    <div className="space-y-6">
      {/* Advanced Filter Panel */}
      {showAdvancedFilter && (
        <AdvancedFilterPanel
          sections={FILTER_SECTIONS}
          values={advancedFilters}
          onApply={(f) => { setAdvancedFilters(f); setPage(0) }}
          onClose={() => setShowAdvancedFilter(false)}
        />
      )}

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground">Manage and track team tasks</p>
        </div>
        {canCreate && (
          <button
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create Task
          </button>
        )}
      </div>

      {/* Status Count Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {STATUS_CARD_CONFIG.map(({ key, myKey, label, icon, color, bg }) => {
            const s = summary as unknown as Record<string, number>
            const myCount = myKey ? s[myKey] ?? 0 : undefined
            return (
              <StatCard
                key={key}
                label={label}
                icon={icon}
                color={color}
                bg={bg}
                value={s[key] ?? 0}
                subtitle={myCount !== undefined ? `${myCount} assigned to you` : undefined}
              />
            )
          })}
        </div>
      )}

      {/* Table Card */}
      <div className="rounded-lg border bg-card shadow-sm">
        <div className="space-y-4 p-6">
          {/* Filters */}
          <TaskFilterBar
            status={status}
            onStatusChange={(v) => { setStatus(v); setPage(0) }}
            priority={priority}
            onPriorityChange={(v) => { setPriority(v); setPage(0) }}
            category={category}
            onCategoryChange={(v) => { setCategory(v); setPage(0) }}
            search={search}
            onSearchChange={(v) => { setSearch(v); setPage(0) }}
            myTasksOnly={myTasksOnly}
            onToggleMyTasks={() => { setMyTasksOnly(!myTasksOnly); setPage(0) }}
            advancedFilterCount={advancedFilterCount}
            onShowAdvancedFilter={() => setShowAdvancedFilter(true)}
          />

          <BulkActionsBar
            selectedCount={selectedIds.size}
            onClearSelection={() => setSelectedIds(new Set())}
            actions={bulkActions}
          />

          {/* Table */}
          {isLoading ? (
            <TableSkeleton columns={7} rows={8} standalone />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={hasFilters ? Search : ListChecks}
              title={hasFilters ? 'No tasks match your filters' : 'No tasks yet'}
              description={hasFilters
                ? 'Try adjusting your search or filter criteria'
                : 'Create your first task to get started'}
              action={!hasFilters && canCreate ? (
                <button
                  onClick={openCreate}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4" />
                  Create Task
                </button>
              ) : undefined}
            />
          ) : (
            <TaskTable
              tasks={tasks}
              selectedIds={selectedIds}
              allSelected={allSelected}
              onToggleAll={toggleAll}
              onToggleOne={toggleOne}
              expandedTaskId={expandedTaskId}
              onToggleExpand={(id) => setExpandedTaskId(expandedTaskId === id ? null : id)}
              getRowActions={getRowActions}
              isFieldVisible={isFieldVisible}
              pagination={pagination}
              isFetching={isFetching}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0) }}
            />
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <CreateTaskModal
          editingTask={editingTask}
          form={form}
          onFormChange={setForm}
          onSubmit={handleSubmit}
          onClose={() => setShowForm(false)}
          users={users}
          staffGroups={staffGroups}
          parentTasks={parentTasks}
          isSubmitting={createTask.isPending || updateTask.isPending}
        />
      )}

      {/* Bulk Reassign Modal */}
      {showBulkReassign && (
        <BulkReassignModal
          selectedCount={selectedIds.size}
          form={bulkReassignForm}
          onFormChange={setBulkReassignForm}
          onSubmit={handleBulkReassignSubmit}
          onClose={() => setShowBulkReassign(false)}
          users={users}
          staffGroups={staffGroups}
          isSubmitting={bulkReassign.isPending}
        />
      )}

      {/* Reassign Modal */}
      {reassigningTask && (
        <ReassignTaskModal
          task={reassigningTask}
          form={reassignForm}
          onFormChange={setReassignForm}
          onSubmit={handleReassign}
          onClose={() => setReassigningTask(null)}
          users={users}
          staffGroups={staffGroups}
          isSubmitting={reassignTask.isPending}
        />
      )}
    </div>
  )
}
