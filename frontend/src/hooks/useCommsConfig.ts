import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { commsApi } from '@/api/comms.api'
import type { SaveEmailConfigRequest, SaveSmsConfigRequest } from '@/types/comms.types'

const KEYS = {
  email: ['comms', 'email'] as const,
  sms: ['comms', 'sms'] as const,
}

export function useEmailConfig() {
  return useQuery({
    queryKey: KEYS.email,
    queryFn: async () => {
      const { data } = await commsApi.getEmailConfig()
      return data.data
    },
  })
}

export function useSaveEmailConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SaveEmailConfigRequest) => commsApi.saveEmailConfig(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.email }),
  })
}

export function useTestEmailConfig() {
  return useMutation({
    mutationFn: () => commsApi.testEmailConfig(),
  })
}

export function useDeleteEmailConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => commsApi.deleteEmailConfig(),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.email }),
  })
}

export function useSmsConfig() {
  return useQuery({
    queryKey: KEYS.sms,
    queryFn: async () => {
      const { data } = await commsApi.getSmsConfig()
      return data.data
    },
  })
}

export function useSaveSmsConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SaveSmsConfigRequest) => commsApi.saveSmsConfig(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.sms }),
  })
}

export function useTestSmsConfig() {
  return useMutation({
    mutationFn: (phone: string) => commsApi.testSmsConfig(phone),
  })
}

export function useDeleteSmsConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => commsApi.deleteSmsConfig(),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.sms }),
  })
}
