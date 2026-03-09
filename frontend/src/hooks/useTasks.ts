import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { tasksApi } from '@/api/tasks.api'
import { queryKeys } from '@/lib/query-keys'
import type { CreateTaskRequest, UpdateTaskRequest } from '@/types/task.types'

interface TaskListParams {
  page?: number
  size?: number
  status?: string
  assignedTo?: string
}

export function useTasks(params?: TaskListParams) {
  return useQuery({
    queryKey: queryKeys.tasks.list(params as Record<string, unknown>),
    queryFn: () => tasksApi.getAll(params).then((res) => res.data),
  })
}

export function useMyTasks(params?: { page?: number; size?: number }) {
  return useQuery({
    queryKey: [...queryKeys.tasks.all, 'my', params?.page],
    queryFn: () => tasksApi.getMy(params).then((res) => res.data),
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

export function useCreateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTaskRequest) => tasksApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Task created')
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to create task')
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update task')
    },
  })
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      tasksApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      toast.success('Task status updated')
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update status')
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete task')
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to claim task')
    },
  })
}
