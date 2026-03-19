import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'
import type { CreateStaffGroupRequest, UpdateStaffGroupRequest } from '@/types/staff-group.types'

export function useStaffGroups() {
  return useQuery({
    queryKey: queryKeys.staffGroups.all,
    queryFn: () => staffGroupsApi.getAll().then((res) => res.data),
  })
}

export function useStaffGroup(id: string) {
  return useQuery({
    queryKey: queryKeys.staffGroups.detail(id),
    queryFn: () => staffGroupsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function useCreateStaffGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateStaffGroupRequest) => staffGroupsApi.create(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staffGroups.all })
      toast.success('Staff group created')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create staff group'))
    },
  })
}

export function useUpdateStaffGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateStaffGroupRequest }) =>
      staffGroupsApi.update(id, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staffGroups.all })
      toast.success('Staff group updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update staff group'))
    },
  })
}

export function useDeleteStaffGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => staffGroupsApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staffGroups.all })
      toast.success('Staff group deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete staff group'))
    },
  })
}
