import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X } from 'lucide-react'
import { useUpdateInvestor } from '@/hooks/useInvestors'
import { CURRENCIES, CHANNELS } from '@/components/investors/InvestorForm'
import type { Investor } from '@/types/investor.types'

const editSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(1, 'Required'),
  physicalAddress: z.string().optional(),
  bankName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankBranchCode: z.string().optional(),
  taxId: z.string().optional(),
  preferredCurrencies: z.array(z.string()).min(1),
  preferredChannels: z.array(z.string()).min(1),
})

type EditFormData = z.infer<typeof editSchema>

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

interface EditInvestorModalProps {
  investor: Investor
  onClose: () => void
}

export function EditInvestorModal({ investor, onClose }: EditInvestorModalProps) {
  const updateMutation = useUpdateInvestor(investor.id)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      email: investor.email,
      phone: investor.phone,
      physicalAddress: investor.physicalAddress ?? '',
      bankName: investor.bankName ?? '',
      bankAccountNumber: investor.bankAccountNumber ?? '',
      bankBranchCode: investor.bankBranchCode ?? '',
      taxId: investor.taxId ?? '',
      preferredCurrencies: investor.preferredCurrencies,
      preferredChannels: investor.preferredChannels,
    },
  })

  function onSubmit(data: EditFormData) {
    updateMutation.mutate(data, { onSuccess: () => onClose() })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">
            Edit — {investor.firstName} {investor.surname}
          </h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-6 px-6 py-5">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Contact Info</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Email</label>
                  <input {...register('email')} className={inputClassName} />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Phone</label>
                  <input {...register('phone')} className={inputClassName} />
                  {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-sm font-medium">Address</label>
                  <input {...register('physicalAddress')} className={inputClassName} />
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Payment Details</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Bank Name</label>
                  <input {...register('bankName')} className={inputClassName} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Account Number</label>
                  <input {...register('bankAccountNumber')} className={inputClassName} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Branch Code</label>
                  <input {...register('bankBranchCode')} className={inputClassName} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Tax ID</label>
                  <input {...register('taxId')} className={inputClassName} />
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Preferences</h3>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Currencies</label>
                  <div className="space-y-1.5">
                    {CURRENCIES.map((c) => (
                      <label key={c.value} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={watch('preferredCurrencies').includes(c.value)}
                          onChange={(e) => {
                            const current = watch('preferredCurrencies')
                            const next = e.target.checked
                              ? [...current, c.value]
                              : current.filter((v) => v !== c.value)
                            setValue('preferredCurrencies', next, { shouldValidate: true })
                          }}
                          className="h-4 w-4 rounded border-input"
                        />
                        {c.label}
                      </label>
                    ))}
                    {errors.preferredCurrencies && (
                      <p className="text-xs text-destructive">{errors.preferredCurrencies.message}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Notification Channels</label>
                  <div className="space-y-1.5">
                    {CHANNELS.map((c) => (
                      <label key={c.value} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={watch('preferredChannels').includes(c.value)}
                          onChange={(e) => {
                            const current = watch('preferredChannels')
                            const next = e.target.checked
                              ? [...current, c.value]
                              : current.filter((v) => v !== c.value)
                            setValue('preferredChannels', next, { shouldValidate: true })
                          }}
                          className="h-4 w-4 rounded border-input"
                        />
                        {c.label}
                      </label>
                    ))}
                    {errors.preferredChannels && (
                      <p className="text-xs text-destructive">{errors.preferredChannels.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
