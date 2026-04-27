import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { tasksApi } from '@/api/tasks.api'
import type { TaskListParams } from '@/api/tasks.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'
import type { CreateTaskRequest, UpdateTaskRequest, ReassignTaskRequest, BulkReassignRequest } from '@/types/task.types'

export function useTasks(params?: TaskListParams) {
  return useQuery({
    queryKey: queryKeys.tasks.list(params as Record<string, unknown>),
    queryFn: () => tasksApi.getAll(params).then((res) => res.data),
    placeholderData: keepPreviousData,
  })
}

export function useMyTasks(params?: { page?: number; size?: number }) {
  return useQuery({
    queryKey: [...queryKeys.tasks.all, 'my', params?.page, params?.size],
    queryFn: () => tasksApi.getMy(params).then((res) => res.data),
    placeholderData: keepPreviousData,
  })
}

export function useTask(id: string) {
  return useQuery({
    queryKey: [...queryKeys.tasks.all, 'detail', id],
    queryFn: () => tasksApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function useTaskSummary() {
  return useQuery({
    queryKey: [...queryKeys.tasks.all, 'summary'],
    queryFn: () => tasksApi.getSummary().then((res) => res.data),
  })
}

export function useSubTasks(taskId: string) {
  return useQuery({
    queryKey: queryKeys.tasks.subtasks(taskId),
    queryFn: () => tasksApi.getSubTasks(taskId).then((res) => res.data),
    enabled: !!taskId,
  })
}

export function useTaskComments(taskId: string) {
  return useQuery({
    queryKey: queryKeys.tasks.comments(taskId),
    queryFn: () => tasksApi.getComments(taskId).then((res) => res.data),
    enabled: !!taskId,
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTaskRequest) => tasksApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Task created')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create task'))
    },
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskRequest }) =>
      tasksApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Task updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update task'))
    },
  })
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status, closureReason, note }: { id: string; status: string; closureReason?: string; note?: string }) =>
      tasksApi.updateStatus(id, status, closureReason, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Task status updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update status'))
    },
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => tasksApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Task deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete task'))
    },
  })
}

export function useReassignTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ReassignTaskRequest }) =>
      tasksApi.reassign(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Task reassigned')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to reassign task'))
    },
  })
}

export function useClaimTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => tasksApi.claim(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Task claimed')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to claim task'))
    },
  })
}

export function useAddComment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, content }: { taskId: string; content: string }) =>
      tasksApi.addComment(taskId, { content }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.comments(variables.taskId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to add comment'))
    },
  })
}

export function useUpdateComment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, commentId, content }: { taskId: string; commentId: string; content: string }) =>
      tasksApi.updateComment(taskId, commentId, { content }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.comments(variables.taskId) })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update comment'))
    },
  })
}

export function useDeleteComment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, commentId }: { taskId: string; commentId: string }) =>
      tasksApi.deleteComment(taskId, commentId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.comments(variables.taskId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete comment'))
    },
  })
}

// ── Task Attachments ─────────────────────────────────────────────────

export function useTaskAttachments(taskId: string) {
  return useQuery({
    queryKey: queryKeys.tasks.attachments(taskId),
    queryFn: () => tasksApi.getAttachments(taskId).then((res) => res.data),
    enabled: !!taskId,
  })
}

export function useUploadTaskAttachment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, file }: { taskId: string; file: File }) =>
      tasksApi.uploadAttachment(taskId, file),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.attachments(variables.taskId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Attachment uploaded')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to upload attachment'))
    },
  })
}

export function useDeleteTaskAttachment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, attachmentId }: { taskId: string; attachmentId: string }) =>
      tasksApi.deleteAttachment(taskId, attachmentId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.attachments(variables.taskId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Attachment deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete attachment'))
    },
  })
}

export function useSendReminder() {
  return useMutation({
    mutationFn: (taskId: string) => tasksApi.sendReminder(taskId),
    onSuccess: () => {
      toast.success('Reminder sent')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to send reminder'))
    },
  })
}

export function useUpdateTaskPaymentMethod(taskId: string, loanId?: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: import('@/api/tasks.api').TaskPaymentMethodPayload) =>
      tasksApi.updatePaymentMethod(taskId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      if (loanId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      }
      toast.success('Payment details updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update payment details'))
    },
  })
}

export function useBulkReassign() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: BulkReassignRequest) => tasksApi.bulkReassign(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success(res.data.message || 'Tasks reassigned')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to reassign tasks'))
    },
  })
}

export function useTaskReminders(taskId: string) {
  return useQuery({
    queryKey: queryKeys.tasks.reminders(taskId),
    queryFn: () => tasksApi.getReminders(taskId).then((res) => res.data),
    enabled: !!taskId,
  })
}

export function useAddReminder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, data }: { taskId: string; data: { scheduledAt: string; channel: string } }) =>
      tasksApi.addReminder(taskId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.reminders(variables.taskId) })
      toast.success('Reminder added')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to add reminder'))
    },
  })
}

export function useDeleteReminder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ taskId, reminderId }: { taskId: string; reminderId: string }) =>
      tasksApi.deleteReminder(taskId, reminderId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.reminders(variables.taskId) })
      toast.success('Reminder deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete reminder'))
    },
  })
}

export function useTaskActivity(taskId: string, params?: { page?: number; size?: number }) {
  return useQuery({
    queryKey: [...queryKeys.tasks.activity(taskId), params?.page],
    queryFn: () => tasksApi.getActivity(taskId, params).then((res) => res.data),
    enabled: !!taskId,
  })
}

export function downloadTaskAttachment(taskId: string, attachmentId: string, fileName: string) {
  return tasksApi.downloadAttachment(taskId, attachmentId).then((res) => {
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  })
}
