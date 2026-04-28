import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCreateTask, useAddReminder } from '@/hooks/useTasks'
import { useLoans } from '@/hooks/useLoans'
import { useLenders } from '@/hooks/useLenders'
import { usersApi } from '@/api/users.api'
import { paymentsApi } from '@/api/payments.api'
import { portfoliosApi } from '@/api/portfolios.api'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { queryKeys } from '@/lib/query-keys'
import { formatDate } from '@/lib/date'
import { Plus, Trash2, X } from 'lucide-react'

interface CreateTaskModalProps {
  onClose: () => void
  onCreated?: () => void
  /** When provided, the linked loan is pre-filled and the field is locked. Use from the loan-detail Tasks tab. */
  defaultLoanId?: string
}

type Step = 0 | 1 | 2 | 3 | 4

interface ReminderRow {
  scheduledAt: string
  channel: string
}

const inputCls = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const selectCls = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function isoDatePlusDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function defaultReminderForDueDate(dueDate: string): string {
  if (!dueDate) return ''
  const d = new Date(dueDate)
  d.setDate(d.getDate() - 1)
  d.setHours(9, 0, 0, 0)
  return d.toISOString().slice(0, 16)
}

export function CreateTaskModal({ onClose, onCreated, defaultLoanId }: CreateTaskModalProps) {
  const createTask = useCreateTask()
  const addReminder = useAddReminder()
  const { can } = usePermissions()

  const canSeeLoans = can('loans', 'View List') || !!defaultLoanId
  const canSeePayments = can('payments', 'View')
  const canSeeLenders = can('lenders', 'View List')

  // ── Form state ─────────────────────────────────────────────
  const [step, setStep] = useState<Step>(0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(isoDatePlusDays(7))
  const [priority, setPriority] = useState('MEDIUM')
  const [category, setCategory] = useState('CUSTOM')
  const [assignedTo, setAssignedTo] = useState('')
  const [assignedRoles, setAssignedRoles] = useState<string[]>([])
  const [loanId, setLoanId] = useState(defaultLoanId ?? '')
  const [paymentId, setPaymentId] = useState('')
  const [lenderId, setLenderId] = useState('')
  // Pre-populate one reminder at 1-day-before the default due date.
  const [reminders, setReminders] = useState<ReminderRow[]>(() => [
    { scheduledAt: defaultReminderForDueDate(isoDatePlusDays(7)), channel: 'EMAIL' },
  ])

  const isLoanLocked = !!defaultLoanId

  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)

  // ── Data ───────────────────────────────────────────────────
  const { data: usersData } = useQuery({
    queryKey: queryKeys.users.list(),
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((r) => r.data),
  })
  const allUsers = usersData?.data ?? []

  const { data: rolesData } = useQuery({
    queryKey: ['portfolios', activePortfolioId, 'roles'],
    queryFn: () => portfoliosApi.listRoles(activePortfolioId!).then((r) => r.data),
    enabled: !!activePortfolioId,
  })
  const allRoles = rolesData?.data ?? []

  const { data: loansData } = useLoans({ page: 0, size: 100 })
  const allLoans = loansData?.data ?? []

  const { data: lendersData } = useLenders({ page: 0, size: 100 })
  const allLenders = lendersData?.data ?? []

  const { data: paymentsData } = useQuery({
    queryKey: ['payments-by-loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId).then((r) => r.data),
    enabled: !!loanId && canSeePayments,
  })
  const loanPayments = paymentsData?.data ?? []

  const lockedLoan = isLoanLocked ? allLoans.find((l: any) => l.id === defaultLoanId) : null

  // ── Derived ────────────────────────────────────────────────
  const categoryOptions = useMemo(() => {
    const options = [
      { value: 'CUSTOM', label: 'General' },
      { value: 'DOCUMENT', label: 'Document' },
    ]
    // REPAYMENT requires the user to actually be able to see payments — otherwise step 2's
    // payment picker is empty and the task becomes useless.
    if (canSeePayments) options.splice(1, 0, { value: 'REPAYMENT', label: 'Repayment' })
    return options
  }, [canSeePayments])

  const canSeeAnyRelated = canSeeLoans || canSeePayments || canSeeLenders

  const onCategoryChange = (next: string) => {
    setCategory(next)
  }

  // Re-pin the reminder to the new due date if the user only has the default row.
  const onDueDateChange = (next: string) => {
    setDueDate(next)
    setReminders((prev) => {
      if (prev.length === 1 && prev[0].channel === 'EMAIL' && prev[0].scheduledAt === defaultReminderForDueDate(dueDate)) {
        return [{ scheduledAt: defaultReminderForDueDate(next), channel: 'EMAIL' }]
      }
      return prev
    })
  }

  // ── Validation ─────────────────────────────────────────────
  const canAdvanceFromBasics = title.trim().length > 0
  const canSubmit = canAdvanceFromBasics && !createTask.isPending && !addReminder.isPending

  // ── Submit ─────────────────────────────────────────────────
  const handleSubmit = () => {
    if (!canSubmit) return
    createTask.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        dueDate: dueDate || undefined,
        priority,
        category,
        assignedTo: assignedTo || undefined,
        assignedRoles: assignedRoles.length > 0 ? assignedRoles : undefined,
        loanId: loanId || undefined,
        paymentId: paymentId || undefined,
        lenderId: lenderId || undefined,
      },
      {
        onSuccess: async (response) => {
          // tasksApi.create returns the raw Axios response; the task DTO sits at response.data.data.
          const taskId = response?.data?.data?.id
          // Fire reminder creates sequentially. Best-effort: task is already saved, so a
          // reminder failure shouldn't block close. The hook surfaces its own error toasts.
          if (taskId) {
            const valid = reminders.filter((r) => r.scheduledAt && r.channel)
            for (const r of valid) {
              try {
                await addReminder.mutateAsync({
                  taskId,
                  data: { scheduledAt: new Date(r.scheduledAt).toISOString(), channel: r.channel },
                })
              } catch { /* hook handles toast */ }
            }
          }
          onCreated?.()
          onClose()
        },
      },
    )
  }

  // ── UI ─────────────────────────────────────────────────────
  // Each step is its own page; all four steps after Basics are skippable. We only require
  // a title to advance from Basics — every other field has a sensible default or is genuinely
  // optional, so the user can Next-through-Submit in seconds for the simple case.
  const stepLabels = ['Basics', 'Related', 'Assignment', 'Reminders', 'Review']
  const totalSteps = stepLabels.length

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="relative my-12 w-full max-w-xl animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">New Task</h2>
            <p className="mt-1 text-sm text-muted-foreground">{stepLabels[step]} · step {step + 1} of {totalSteps}</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="mt-4 flex items-center gap-2">
          {stepLabels.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${
                i === step
                  ? 'bg-primary text-primary-foreground'
                  : i < step
                    ? 'bg-primary/20 text-primary'
                    : 'bg-muted text-muted-foreground'
              }`}>
                {i + 1}
              </div>
              <span className={`text-xs ${i === step ? 'font-medium' : 'text-muted-foreground'}`}>{label}</span>
              {i < stepLabels.length - 1 && <div className="mx-1 h-px w-6 bg-border" />}
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {step === 0 && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What needs to be done?"
                  autoFocus
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Description <span className="font-normal text-muted-foreground/60">(optional)</span></label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Add context or instructions…"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Category</label>
                  <select value={category} onChange={(e) => onCategoryChange(e.target.value)} className={selectCls}>
                    {categoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value)} className={selectCls}>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Due date</label>
                <input type="date" value={dueDate} onChange={(e) => onDueDateChange(e.target.value)} className={inputCls} />
                <p className="mt-1 text-[11px] text-muted-foreground">Defaults to one week from today.</p>
              </div>
            </>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Link this task to a loan, payment, or lender so it shows up in the right contexts. All optional.
              </p>
              {!canSeeAnyRelated ? (
                <p className="rounded-md border border-dashed bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
                  Nothing to link from your role — Next to continue.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {canSeeLoans && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">Linked loan {!isLoanLocked && <span className="font-normal text-muted-foreground/60">(optional)</span>}</label>
                      {isLoanLocked ? (
                        <input
                          type="text"
                          value={lockedLoan?.loanCode ?? defaultLoanId}
                          disabled
                          className="h-10 w-full rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground"
                        />
                      ) : (
                        <select
                          value={loanId}
                          onChange={(e) => { setLoanId(e.target.value); setPaymentId('') }}
                          className={selectCls}
                        >
                          <option value="">— None —</option>
                          {allLoans.map((l: any) => (
                            <option key={l.id} value={l.id}>{l.loanCode}{l.lenderCode ? ` · ${l.lenderCode}` : ''}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                  {canSeePayments && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">Linked payment <span className="font-normal text-muted-foreground/60">(optional)</span></label>
                      <select
                        value={paymentId}
                        onChange={(e) => setPaymentId(e.target.value)}
                        disabled={!loanId}
                        className={`${selectCls} disabled:opacity-50`}
                      >
                        <option value="">{loanId ? '— None —' : 'Pick a loan first'}</option>
                        {loanPayments.map((p: any) => (
                          <option key={p.id} value={p.id}>{formatDate(p.paymentDate)} · {p.amount} {p.currency}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {canSeeLenders && (
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium">Linked lender <span className="font-normal text-muted-foreground/60">(optional · use for lender-only tasks)</span></label>
                      <select
                        value={lenderId}
                        onChange={(e) => setLenderId(e.target.value)}
                        className={selectCls}
                      >
                        <option value="">— None —</option>
                        {allLenders.map((l: any) => {
                          const display = l.companyName?.trim()
                            || [l.firstName, l.surname].filter(Boolean).join(' ').trim()
                            || l.lenderCode
                          return <option key={l.id} value={l.id}>{display}{l.lenderCode ? ` · ${l.lenderCode}` : ''}</option>
                        })}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Pick someone to own this, or leave it for the team to claim. Optional.
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium">Assignee <span className="font-normal text-muted-foreground/60">(optional)</span></label>
                <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={selectCls}>
                  <option value="">— Unassigned —</option>
                  {allUsers.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Roles <span className="font-normal text-muted-foreground/60">(optional · any member can claim)</span></label>
                <div className="flex min-h-10 flex-wrap gap-1.5 rounded-md border border-input bg-background p-1.5">
                  {assignedRoles.map((role) => (
                    <span key={role} className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {role}
                      <button
                        type="button"
                        onClick={() => setAssignedRoles((prev) => prev.filter((r) => r !== role))}
                        className="rounded-full text-primary/70 hover:bg-primary/20 hover:text-primary"
                        title="Remove role"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <select
                    value=""
                    onChange={(e) => {
                      const v = e.target.value
                      if (v && !assignedRoles.includes(v)) setAssignedRoles((prev) => [...prev, v])
                    }}
                    className="h-7 min-w-[140px] flex-1 rounded border-none bg-transparent text-[12px] text-muted-foreground outline-none focus:ring-0"
                  >
                    <option value="">+ Add role…</option>
                    {allRoles.filter((g: any) => !assignedRoles.includes(g.name)).map((g: any) => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Schedule when the assignee gets nudged. Pre-set to one day before the due date — remove it if you don't want one.
              </p>
              {reminders.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={r.scheduledAt}
                    onChange={(e) => setReminders((prev) => prev.map((x, j) => j === i ? { ...x, scheduledAt: e.target.value } : x))}
                    className={`${inputCls} flex-1`}
                  />
                  <select
                    value={r.channel}
                    onChange={(e) => setReminders((prev) => prev.map((x, j) => j === i ? { ...x, channel: e.target.value } : x))}
                    className="h-10 w-28 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="EMAIL">Email</option>
                    <option value="SMS">SMS</option>
                    <option value="IN_APP">In-app</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setReminders((prev) => prev.filter((_, j) => j !== i))}
                    className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"
                    title="Remove reminder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setReminders((prev) => [...prev, { scheduledAt: defaultReminderForDueDate(dueDate), channel: 'EMAIL' }])}
                className="inline-flex items-center gap-1.5 rounded-md border border-dashed px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                <Plus className="h-3 w-3" /> Add reminder
              </button>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3 text-sm">
              <ReviewRow label="Title" value={title} />
              {description && <ReviewRow label="Description" value={description} />}
              <ReviewRow label="Category" value={categoryOptions.find((c) => c.value === category)?.label ?? category} />
              <ReviewRow label="Priority" value={priority.charAt(0) + priority.slice(1).toLowerCase()} />
              <ReviewRow label="Due date" value={dueDate ? formatDate(dueDate) : '—'} />
              {(loanId || paymentId || lenderId) && (
                <ReviewRow
                  label="Related"
                  value={[
                    loanId ? `Loan ${(allLoans.find((l: any) => l.id === loanId)?.loanCode) ?? loanId}` : null,
                    paymentId ? `Payment ${paymentId.slice(0, 8)}` : null,
                    lenderId ? `Lender ${(() => {
                      const l: any = allLenders.find((x: any) => x.id === lenderId)
                      return l?.companyName?.trim()
                        || [l?.firstName, l?.surname].filter(Boolean).join(' ').trim()
                        || l?.lenderCode
                        || lenderId.slice(0, 8)
                    })()}` : null,
                  ].filter(Boolean).join(' · ')}
                />
              )}
              <ReviewRow
                label="Assigned"
                value={
                  assignedTo
                    ? (() => {
                        const u: any = allUsers.find((x: any) => x.id === assignedTo)
                        return u ? `${u.firstName} ${u.lastName}` : assignedTo
                      })()
                    : assignedRoles.length > 0
                      ? `Roles: ${assignedRoles.join(', ')}`
                      : 'Unassigned'
                }
              />
              <ReviewRow
                label="Reminders"
                value={reminders.filter((r) => r.scheduledAt).length === 0
                  ? 'None'
                  : `${reminders.filter((r) => r.scheduledAt).length} scheduled`}
              />
            </div>
          )}
        </div>

        {/* Nav */}
        <div className="mt-6 flex items-center justify-between gap-2 border-t pt-4">
          <button
            type="button"
            onClick={() => step > 0 && setStep((step - 1) as Step)}
            disabled={step === 0}
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            Back
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            {step < (totalSteps - 1) ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 0 && !canAdvanceFromBasics) return
                  setStep((step + 1) as Step)
                }}
                disabled={step === 0 && !canAdvanceFromBasics}
                className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {createTask.isPending ? 'Creating…' : 'Create task'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b pb-2 last:border-b-0">
      <span className="w-24 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  )
}
