import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useCreateTask } from '@/hooks/useTasks'
import { useLoans } from '@/hooks/useLoans'
import { usersApi } from '@/api/users.api'
import { paymentsApi } from '@/api/payments.api'
import { portfoliosApi } from '@/api/portfolios.api'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { queryKeys } from '@/lib/query-keys'
import { formatDate } from '@/lib/date'
import { XCircle } from 'lucide-react'

interface CreateTaskModalProps {
  onClose: () => void
  onCreated?: () => void
  /** When provided, the linked loan is pre-filled and the field is locked. Use from the loan-detail Tasks tab. */
  defaultLoanId?: string
}

/**
 * Shared "create task" modal used by:
 *   - the standalone Tasks list page (no defaultLoanId — full picker)
 *   - the Tasks tab inside loan detail (defaultLoanId pre-filled and locked)
 *
 * All assignment + linking fields are optional. A truly free-floating task is allowed;
 * anyone with the claim permission can pick it up later.
 */
export function CreateTaskModal({ onClose, onCreated, defaultLoanId }: CreateTaskModalProps) {
  const createTask = useCreateTask()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState('MEDIUM')
  const [category, setCategory] = useState('CUSTOM')
  const [assignedTo, setAssignedTo] = useState('')
  const [assignedRoles, setAssignedRoles] = useState<string[]>([])
  const [loanId, setLoanId] = useState(defaultLoanId ?? '')
  const [paymentId, setPaymentId] = useState('')
  const isLoanLocked = !!defaultLoanId

  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)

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

  const { data: paymentsData } = useQuery({
    queryKey: ['payments-by-loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId).then((r) => r.data),
    enabled: !!loanId,
  })
  const loanPayments = paymentsData?.data ?? []

  const lockedLoan = isLoanLocked ? allLoans.find((l: any) => l.id === defaultLoanId) : null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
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
      },
      {
        onSuccess: () => {
          toast.success('Task created')
          onCreated?.()
          onClose()
        },
      },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="relative my-12 w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg">
        <h2 className="text-lg font-semibold">New Task</h2>
        <p className="mt-1 text-sm text-muted-foreground">Create a task for your team. All linking and assignment fields are optional.</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              autoFocus
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
              <label className="mb-1 block text-sm font-medium">Due date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="CUSTOM">General</option>
              <option value="REPAYMENT">Repayment</option>
              <option value="DOCUMENT">Document</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Linked loan {!isLoanLocked && <span className="font-normal text-muted-foreground/60">(optional)</span>}
              </label>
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
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">— None —</option>
                  {allLoans.map((l: any) => (
                    <option key={l.id} value={l.id}>{l.loanCode}{l.lenderCode ? ` · ${l.lenderCode}` : ''}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Linked payment <span className="font-normal text-muted-foreground/60">(optional)</span></label>
              <select
                value={paymentId}
                onChange={(e) => setPaymentId(e.target.value)}
                disabled={!loanId}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
              >
                <option value="">{loanId ? '— None —' : 'Pick a loan first'}</option>
                {loanPayments.map((p: any) => (
                  <option key={p.id} value={p.id}>{formatDate(p.paymentDate)} · {p.amount} {p.currency}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Assignee <span className="font-normal text-muted-foreground/60">(optional)</span></label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">— Unassigned —</option>
              {allUsers.map((u: any) => (
                <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Roles <span className="font-normal text-muted-foreground/60">(optional · any member can claim)</span></label>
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
                    <XCircle className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <select
                value=""
                onChange={(e) => {
                  const v = e.target.value
                  if (v && !assignedRoles.includes(v)) {
                    setAssignedRoles((prev) => [...prev, v])
                  }
                }}
                className="h-7 min-w-[140px] flex-1 rounded border-none bg-transparent text-[12px] text-muted-foreground outline-none focus:ring-0"
              >
                <option value="">+ Add role…</option>
                {allRoles
                  .filter((g: any) => !assignedRoles.includes(g.name))
                  .map((g: any) => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={!title.trim() || createTask.isPending} className="flex-1 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {createTask.isPending ? 'Creating...' : 'Create task'}
            </button>
            <button type="button" onClick={onClose} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}
