import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { updateNextOfKinSchema, type UpdateNextOfKinFormData } from '@/schemas/investor.schema'
import { useUpdateNextOfKin } from '@/hooks/useInvestors'
import type { NextOfKin } from '@/types/investor.types'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

interface EditNextOfKinModalProps {
  investorId: string
  nextOfKin: NextOfKin | null
  open: boolean
  onClose: () => void
}

export function EditNextOfKinModal({ investorId, nextOfKin, open, onClose }: EditNextOfKinModalProps) {
  const updateNok = useUpdateNextOfKin(investorId)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateNextOfKinFormData>({
    resolver: zodResolver(updateNextOfKinSchema),
    defaultValues: {
      fullName: nextOfKin?.fullName ?? '',
      relationship: nextOfKin?.relationship ?? '',
      phone: nextOfKin?.phone ?? '',
      email: nextOfKin?.email ?? '',
      physicalAddress: nextOfKin?.physicalAddress ?? '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        fullName: nextOfKin?.fullName ?? '',
        relationship: nextOfKin?.relationship ?? '',
        phone: nextOfKin?.phone ?? '',
        email: nextOfKin?.email ?? '',
        physicalAddress: nextOfKin?.physicalAddress ?? '',
      })
    }
  }, [open, nextOfKin, reset])

  const onSubmit = (data: UpdateNextOfKinFormData) => {
    updateNok.mutate(data, { onSuccess: () => onClose() })
  }

  if (!open) return null

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50" onClick={onClose} />
      <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-background shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">Edit Next of Kin</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={(e) => e.preventDefault()} className="space-y-4 px-6 py-5">
          <div className="space-y-2">
            <label htmlFor="nok-fullName" className="text-sm font-medium">
              Full Name <span className="text-destructive">*</span>
            </label>
            <input id="nok-fullName" type="text" {...register('fullName')} className={inputClassName} />
            {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="nok-relationship" className="text-sm font-medium">
              Relationship <span className="text-destructive">*</span>
            </label>
            <input id="nok-relationship" type="text" {...register('relationship')} className={inputClassName} />
            {errors.relationship && <p className="text-sm text-destructive">{errors.relationship.message}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="nok-phone" className="text-sm font-medium">
              Phone <span className="text-destructive">*</span>
            </label>
            <input id="nok-phone" type="tel" {...register('phone')} className={inputClassName} />
            {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="nok-email" className="text-sm font-medium">Email</label>
            <input id="nok-email" type="email" {...register('email')} className={inputClassName} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="nok-address" className="text-sm font-medium">Physical Address</label>
            <input id="nok-address" type="text" {...register('physicalAddress')} className={inputClassName} />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={updateNok.isPending}
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {updateNok.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </>
  )
}
