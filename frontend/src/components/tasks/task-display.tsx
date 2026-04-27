import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { queryKeys } from '@/lib/query-keys'
import {
  useUpdateTaskStatus, useClaimTask, useReassignTask,
  useTaskReminders, useAddReminder, useDeleteReminder,
  useUpdateTaskPaymentMethod,
} from '@/hooks/useTasks'
import { TaskCommentThread } from '@/components/tasks/TaskCommentThread'
import { PaymentInstructions } from '@/components/tasks/PaymentInstructions'
import type { Task, TaskStatus, TaskReminder } from '@/types/task.types'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { cn } from '@/lib/utils'
import {
  ChevronDown, ChevronRight, MessageSquare, Bell, Banknote,
  CheckCircle2, AlertTriangle, Clock, CalendarClock, X as XIcon,
  User, Users, UserPlus, Trash2, ArrowRight, Sparkles,
} from 'lucide-react'

// ── Display state — derives a row visual from the task's actual status + due date ──

export type DisplayState = 'COMPLETED' | 'CANCELLED' | 'IN_PROGRESS' | 'OVERDUE' | 'OPEN' | 'SCHEDULED'

export function displayState(task: Task): DisplayState {
  if (task.status === 'COMPLETED') return 'COMPLETED'
  if (task.status === 'CANCELLED') return 'CANCELLED'
  if (task.status === 'IN_PROGRESS') return 'IN_PROGRESS'
  if (task.dueDate) {
    const due = new Date(task.dueDate).getTime()
    const now = Date.now()
    if (due < now - 86_400_000) return 'OVERDUE'
    if (due - now > 7 * 86_400_000) return 'SCHEDULED'
  }
  return 'OPEN'
}

export const STATE_STYLES: Record<DisplayState, { bg: string; text: string; label: string; icon: typeof CheckCircle2 }> = {
  COMPLETED:   { bg: 'bg-emerald-100 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', label: 'Completed',   icon: CheckCircle2 },
  IN_PROGRESS: { bg: 'bg-amber-100 dark:bg-amber-950/40',     text: 'text-amber-700 dark:text-amber-300',     label: 'In progress', icon: Clock },
  OVERDUE:     { bg: 'bg-red-100 dark:bg-red-950/40',         text: 'text-red-700 dark:text-red-300',         label: 'Overdue',     icon: AlertTriangle },
  OPEN:        { bg: 'bg-blue-100 dark:bg-blue-950/40',       text: 'text-blue-700 dark:text-blue-300',       label: 'Open',        icon: Bell },
  SCHEDULED:   { bg: 'bg-slate-100 dark:bg-slate-900/60',     text: 'text-slate-600 dark:text-slate-400',     label: 'Scheduled',   icon: CalendarClock },
  CANCELLED:   { bg: 'bg-muted',                              text: 'text-muted-foreground',                  label: 'Cancelled',   icon: XIcon },
}

export const CATEGORY_LABELS: Record<string, string> = {
  DOCUMENT: 'Document',
  REPAYMENT: 'Repayment',
  WORKFLOW: 'Workflow',
  CUSTOM: 'Custom',
}

export function closureReasonLabel(reason: string): string {
  switch (reason) {
    case 'REPAYMENT_RECORDED':  return 'auto · payment recorded'
    case 'AUTO_LOAN_CLOSED':    return 'auto · loan closed'
    case 'MANUALLY_COMPLETED':  return 'manual'
    case 'PAID_OFFLINE':        return 'paid offline'
    case 'RECORDED_ELSEWHERE':  return 'recorded elsewhere'
    case 'CANCELLED':           return 'cancelled'
    default:                    return reason
  }
}

export function fmtDate(dateStr?: string): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function fmtDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function relativeDay(dateStr?: string): string | null {
  if (!dateStr) return null
  const ms = new Date(dateStr).getTime() - Date.now()
  const days = Math.round(ms / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days > 0) return `in ${days}d`
  return `${Math.abs(days)}d ago`
}

// ── TaskDetailBody — composes everything inside the expanded detail panel ──

export function TaskDetailBody({
  task, loanCurrency, repaymentSchedule, onGoToSchedule,
}: {
  task: Task
  loanCurrency?: string
  repaymentSchedule?: RepaymentScheduleEntry[]
  onGoToSchedule?: () => void
}) {
  const isRepayment = task.category === 'REPAYMENT'
  const matchedEntry = isRepayment
    ? repaymentSchedule?.find((e) => e.dueDate?.slice(0, 10) === task.dueDate?.slice(0, 10))
    : undefined
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'

  return (
    <div className="space-y-4">
      <TaskActionBar task={task} />

      <ReminderTimeline taskId={task.id} />

      {isRepayment && !isDone && (
        <RepaymentTaskInstructions
          task={task}
          matchedEntry={matchedEntry}
          hasMatchedEntry={!!matchedEntry}
          defaultCurrency={loanCurrency}
          onGoToSchedule={onGoToSchedule}
        />
      )}

      {task.description && (
        <div>
          <p className="mb-1 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">Description</p>
          <p className="text-[13px] leading-relaxed">{task.description}</p>
        </div>
      )}

      {task.paymentInstructions && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <Banknote className="h-3 w-3" /> Payment details
          </p>
          <div className="rounded-lg border bg-card p-3">
            <PaymentInstructions
              data={task.paymentInstructions}
              amount={
                isRepayment && matchedEntry && loanCurrency
                  ? {
                      expected: Number(matchedEntry.expectedAmount) || 0,
                      paid: Number(matchedEntry.actualAmountPaid ?? 0) || 0,
                      currency: loanCurrency,
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
          <MessageSquare className="h-3 w-3" /> Comments
        </p>
        <div className="rounded-lg border bg-card p-3">
          <TaskCommentThread taskId={task.id} />
        </div>
      </div>
    </div>
  )
}

// ── Action bar (top of detail panel) ──

export function TaskActionBar({ task }: { task: Task }) {
  const claimTask = useClaimTask()
  const reassignTask = useReassignTask()
  const updateStatus = useUpdateTaskStatus()
  const [showReassign, setShowReassign] = useState(false)
  const [reassignTab, setReassignTab] = useState<'individual' | 'role'>('individual')

  const isRepayment = task.category === 'REPAYMENT'
  const isDone = task.status === 'COMPLETED' || task.status === 'CANCELLED'
  const canClaim = (task.assignedRoles?.length ?? 0) > 0 && !task.assignedTo && task.status === 'OPEN'

  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
    enabled: showReassign,
  })
  const { data: groupsData } = useQuery({
    queryKey: queryKeys.staffGroups.list(),
    queryFn: () => staffGroupsApi.getAll().then((r) => r.data),
    enabled: showReassign,
  })

  if (isDone) return null

  return (
    <div className="flex justify-end border-b pb-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {task.status === 'OPEN' && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'IN_PROGRESS' })}
            disabled={updateStatus.isPending}
            className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
          >
            Start task
          </button>
        )}
        {!isRepayment && (
          <button
            onClick={() => updateStatus.mutate({ id: task.id, status: 'COMPLETED' })}
            disabled={updateStatus.isPending}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-background px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
          >
            <CheckCircle2 className="h-3 w-3" /> Complete task
          </button>
        )}
        {canClaim && (
          <button
            onClick={() => claimTask.mutate(task.id)}
            disabled={claimTask.isPending}
            className="inline-flex items-center gap-1 rounded-md border border-primary bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
          >
            Claim
          </button>
        )}
        <div className="relative">
          <button
            onClick={() => setShowReassign((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-muted"
          >
            <UserPlus className="h-3 w-3" /> {task.assignedToName ? 'Reassign' : 'Assign'}
          </button>
          {showReassign && (
            <div className="absolute right-0 top-full z-20 mt-1 w-60 rounded-lg border bg-card shadow-lg">
              <div className="flex border-b">
                <button
                  onClick={() => setReassignTab('individual')}
                  className={cn(
                    'flex-1 px-3 py-1.5 text-[11px] font-medium',
                    reassignTab === 'individual' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <User className="mr-1 inline h-3 w-3" />Individual
                </button>
                <button
                  onClick={() => setReassignTab('role')}
                  className={cn(
                    'flex-1 px-3 py-1.5 text-[11px] font-medium',
                    reassignTab === 'role' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Users className="mr-1 inline h-3 w-3" />Group
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto py-1">
                {reassignTab === 'individual' ? (
                  (usersData?.data ?? []).map((u: any) => (
                    <button
                      key={u.id}
                      onClick={() => {
                        reassignTask.mutate({ id: task.id, data: { assignedTo: u.id } })
                        setShowReassign(false)
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted',
                        task.assignedTo === u.id && 'font-medium text-primary',
                      )}
                    >
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
                        {u.firstName?.[0]}{u.lastName?.[0]}
                      </div>
                      {u.firstName} {u.lastName}
                      {task.assignedTo === u.id && <span className="ml-auto text-[10px] text-muted-foreground">current</span>}
                    </button>
                  ))
                ) : (
                  (groupsData?.data ?? []).map((g: any) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        reassignTask.mutate({ id: task.id, data: { assignedRoles: [g.name] } })
                        setShowReassign(false)
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted',
                        task.assignedRoles?.includes(g.name) && 'font-medium text-primary',
                      )}
                    >
                      <div
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
                        style={{ backgroundColor: g.colour || '#6366f1' }}
                      >
                        {g.name?.[0]}
                      </div>
                      {g.name}
                      {task.assignedRoles?.includes(g.name) && <span className="ml-auto text-[10px] text-muted-foreground">current</span>}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        <button
          onClick={() => updateStatus.mutate({ id: task.id, status: 'CANCELLED' as TaskStatus })}
          disabled={updateStatus.isPending}
          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-background px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <XIcon className="h-3 w-3" /> Cancel task
        </button>
      </div>
    </div>
  )
}

// ── Repayment task instructions ──

export function RepaymentTaskInstructions({
  task, matchedEntry, hasMatchedEntry, defaultCurrency, onGoToSchedule,
}: {
  task: Task
  matchedEntry?: RepaymentScheduleEntry
  hasMatchedEntry: boolean
  defaultCurrency?: string
  onGoToSchedule?: () => void
}) {
  const [showUpdate, setShowUpdate] = useState(false)
  const hasPaymentInstructions = !!task.paymentInstructions

  const expected = Number(matchedEntry?.expectedAmount ?? 0) || 0
  const paid = Number(matchedEntry?.actualAmountPaid ?? 0) || 0
  const remaining = Math.max(0, expected - paid)
  const currency = defaultCurrency ?? 'USD'
  const fmtMoney = (n: number) => {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n) }
    catch { return `${currency} ${n.toFixed(2)}` }
  }
  const isPartial = paid > 0 && remaining > 0
  const isFullyPaid = matchedEntry && remaining === 0 && expected > 0

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-primary">
          <Sparkles className="h-3 w-3" /> Payment instructions
        </p>
        {matchedEntry && expected > 0 && (
          <div className="flex items-baseline gap-2 rounded-md border border-primary/20 bg-background px-2.5 py-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {isFullyPaid ? 'Paid' : isPartial ? 'Remaining' : 'Amount due'}
            </span>
            <span className={cn('font-mono text-[14px] font-semibold tracking-tight', isFullyPaid && 'text-emerald-700 dark:text-emerald-400')}>
              {fmtMoney(isFullyPaid ? expected : remaining)}
            </span>
            {isPartial && (
              <span className="text-[10.5px] text-muted-foreground">of {fmtMoney(expected)}</span>
            )}
          </div>
        )}
      </div>
      <ol className="space-y-2.5 text-[13px] leading-relaxed">
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">1</span>
          <div className="flex-1 space-y-1">
            <p>
              {hasPaymentInstructions
                ? 'Contact and verify the payment details below are still current.'
                : 'Contact and confirm the payment account — no payment method is on file yet.'}
            </p>
            <div className="flex items-baseline gap-2 pl-1">
              <span className="text-[11px] font-semibold text-primary/80">1b.</span>
              <p className="text-[12.5px] text-muted-foreground">
                If the details have changed, capture them here:
                <button
                  type="button"
                  onClick={() => setShowUpdate(true)}
                  className="ml-2 inline-flex items-center gap-1 rounded-md border border-primary bg-background px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                >
                  Update payment details
                </button>
              </p>
            </div>
          </div>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">2</span>
          <span>Make the repayment outside the app (bank transfer, mobile money, cash, etc.).</span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">3</span>
          <div className="flex-1">
            <p>
              Record the payment in the schedule and attach the proof of payment. This task auto-closes once the matching installment is fully paid.
            </p>
            {hasMatchedEntry && onGoToSchedule && (
              <button
                type="button"
                onClick={onGoToSchedule}
                className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
              >
                Open schedule <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </li>
      </ol>

      {showUpdate && (
        <UpdatePaymentDetailsModal
          taskId={task.id}
          loanId={task.loanId}
          defaultCurrency={defaultCurrency}
          existing={task.paymentInstructions?.paymentMethods.find((m) => m.isDefault) ?? task.paymentInstructions?.paymentMethods[0]}
          onClose={() => setShowUpdate(false)}
        />
      )}
    </div>
  )
}

// ── Update payment details modal ──

export function UpdatePaymentDetailsModal({
  taskId, loanId, defaultCurrency, existing, onClose,
}: {
  taskId: string
  loanId?: string
  defaultCurrency?: string
  existing?: { method: string; label?: string; accountName?: string; accountNumber?: string; bankName?: string; branchCode?: string; mobileProvider?: string; currency: string }
  onClose: () => void
}) {
  const updatePM = useUpdateTaskPaymentMethod(taskId, loanId)
  const [method, setMethod] = useState<string>(existing?.method ?? 'BANK_TRANSFER')
  const [label, setLabel] = useState<string>(existing?.label ?? '')
  const [accountName, setAccountName] = useState<string>(existing?.accountName ?? '')
  const [accountNumber, setAccountNumber] = useState<string>(existing?.accountNumber ?? '')
  const [bankName, setBankName] = useState<string>(existing?.bankName ?? '')
  const [branchCode, setBranchCode] = useState<string>(existing?.branchCode ?? '')
  const [mobileProvider, setMobileProvider] = useState<string>(existing?.mobileProvider ?? '')
  const [currency, setCurrency] = useState<string>(existing?.currency ?? defaultCurrency ?? 'USD')

  const isBank = method === 'BANK_TRANSFER'
  const isMobile = method === 'MOBILE_MONEY'

  const canSubmit = label.trim().length > 0 && (
    isBank ? !!accountName && !!accountNumber && !!bankName :
    isMobile ? !!accountNumber && !!mobileProvider :
    true
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    updatePM.mutate(
      {
        method,
        label: label.trim(),
        accountName: accountName.trim() || undefined,
        accountNumber: accountNumber.trim() || undefined,
        bankName: bankName.trim() || undefined,
        branchCode: branchCode.trim() || undefined,
        mobileProvider: mobileProvider.trim() || undefined,
        currency: currency.trim() || 'USD',
        isDefault: true,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card p-5 shadow-xl"
      >
        <div className="mb-3">
          <p className="text-[15px] font-semibold">Update payment details</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">These will become the default payment details for this task and any future repayments.</p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-[13px]"
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="MOBILE_MONEY">Mobile Money</option>
              <option value="CASH">Cash</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Primary checking, Mpesa wallet"
              className="h-9 w-full rounded-md border bg-background px-3 text-[13px]"
              autoFocus
            />
          </div>

          {isBank && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Account name</label>
                  <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Account number</label>
                  <input type="text" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px] font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Bank</label>
                  <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Branch <span className="text-muted-foreground/60">(optional)</span></label>
                  <input type="text" value={branchCode} onChange={(e) => setBranchCode(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
                </div>
              </div>
            </>
          )}

          {isMobile && (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Provider</label>
                <input type="text" value={mobileProvider} onChange={(e) => setMobileProvider(e.target.value)} placeholder="e.g. Mpesa, MTN" className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Account name</label>
                  <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Phone / number</label>
                  <input type="text" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px] font-mono" />
                </div>
              </div>
            </>
          )}

          {(method === 'CASH' || method === 'OTHER') && (
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">Account name <span className="text-muted-foreground/60">(optional)</span></label>
              <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-[13px]" />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Currency</label>
            <input
              type="text"
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              maxLength={5}
              className="h-9 w-32 rounded-md border bg-background px-3 text-[13px] font-mono"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 border-t pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md px-3 text-[12px] font-medium text-muted-foreground hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit || updatePM.isPending}
            className="h-8 rounded-md bg-primary px-3 text-[12px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {updatePM.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Reminder timeline ──

export function ReminderTimeline({ taskId }: { taskId: string }) {
  const { data, isLoading } = useTaskReminders(taskId)
  const reminders = data?.data ?? []
  const addReminder = useAddReminder()
  const deleteReminder = useDeleteReminder()
  const [open, setOpen] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [scheduledAt, setScheduledAt] = useState('')

  const handleAdd = () => {
    if (!scheduledAt) return
    addReminder.mutate(
      { taskId, data: { scheduledAt: new Date(scheduledAt).toISOString(), channel: 'EMAIL' } },
      {
        onSuccess: () => {
          setScheduledAt('')
          setShowAdd(false)
          setOpen(true)
        },
      },
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex items-center justify-between bg-muted/30 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground"
          aria-expanded={open}
        >
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          <span className="relative inline-flex">
            <Bell className="h-3 w-3" />
            {reminders.length > 0 && (
              <span className="absolute -right-2 -top-2 inline-flex min-w-[14px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
                {reminders.length}
              </span>
            )}
          </span>
          <span className="ml-1">Task Reminders</span>
        </button>
        {open && !showAdd && (
          <button
            onClick={() => setShowAdd(true)}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            + Add reminder
          </button>
        )}
      </div>
      {open && (
        <div className="px-3 py-3">
          {showAdd && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border bg-card p-2">
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="h-7 flex-1 rounded-md border bg-background px-2 text-[11px]"
              />
              <button
                onClick={handleAdd}
                disabled={!scheduledAt || addReminder.isPending}
                className="inline-flex h-7 items-center rounded-md bg-primary px-2 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Add
              </button>
              <button
                onClick={() => { setShowAdd(false); setScheduledAt('') }}
                className="inline-flex h-7 items-center rounded-md px-2 text-[11px] text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          )}
          {isLoading ? (
            <div className="h-6 animate-pulse rounded bg-muted/40" />
          ) : reminders.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">No reminders scheduled.</p>
          ) : (
            <ul className="space-y-1.5">
              {reminders.map((r: TaskReminder) => (
                <li key={r.id} className="flex items-center gap-2 text-[12px]">
                  {r.sentAt ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <span className="font-medium">
                    {r.sentAt ? 'Sent' : 'Scheduled'}
                  </span>
                  <span className="text-muted-foreground">
                    {fmtDateTime(r.sentAt ?? r.scheduledAt)}
                  </span>
                  <span className="text-[10.5px] text-muted-foreground">· {r.channel}</span>
                  {!r.sentAt && (
                    <button
                      onClick={() => deleteReminder.mutate({ taskId, reminderId: r.id })}
                      disabled={deleteReminder.isPending}
                      className="ml-auto rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/30"
                      title="Remove reminder"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
