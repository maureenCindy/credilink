import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useRepayments } from '@/hooks/useLoans'
import { loansApi } from '@/api/loans.api'
import { queryKeys } from '@/lib/query-keys'
import { TaskDetailBody } from './task-display'
import type { Task } from '@/types/task.types'

interface TaskDetailPanelProps {
  task: Task
}

/**
 * Standalone task detail — used outside the loan detail page (e.g. global Tasks list).
 * Fetches the task's loan + repayment schedule on demand so the same `TaskDetailBody`
 * we use in the loan-tab can render without prop drilling.
 */
export function TaskDetailPanel({ task }: TaskDetailPanelProps) {
  const navigate = useNavigate()
  const loanId = task.loanId

  const { data: loanData } = useQuery({
    queryKey: queryKeys.loans.detail(loanId!),
    queryFn: () => loansApi.getById(loanId!).then((r) => r.data),
    enabled: !!loanId,
  })
  const loan = loanData?.data

  const { data: repaymentsData } = useRepayments(loanId ?? '')
  const repaymentSchedule = repaymentsData?.data ?? []

  return (
    <TaskDetailBody
      task={task}
      loanCurrency={loan?.currency}
      repaymentSchedule={repaymentSchedule}
      onGoToSchedule={loanId ? () => navigate(`/loans/${loanId}`) : undefined}
    />
  )
}
