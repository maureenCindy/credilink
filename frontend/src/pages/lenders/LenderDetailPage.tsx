import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Can, usePermissions } from '@/providers/PermissionProvider'
import { useFieldVisibility, FieldGuard } from '@mpofusindie/iam-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Pencil, X, Plus, Trash2, ChevronLeft, Download, FileText, Landmark,
  Mail, Phone, MapPin, Building2, Smartphone, Banknote, Wallet,
  CreditCard, Bell, Shield, User, UserCircle, BadgeCheck, Hash, ChevronRight,
} from 'lucide-react'
import { useLender, useNextOfKin, useUpdateLender, usePaymentMethods, useCreatePaymentMethod, useDeletePaymentMethod, useLenderLoans } from '@/hooks/useLenders'
import { useKycDocuments, useUploadKycDocument, useDeleteKycDocument } from '@/hooks/useDocuments'
import { EditNextOfKinModal } from '@/components/lenders/EditNextOfKinModal'
import {
  LENDER_CURRENCIES as CURRENCIES,
  PAYMENT_METHODS,
  MOBILE_PROVIDERS,
} from '@/lib/constants'
import { inputClassName } from '@/lib/styles'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatDate } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { Lender, NextOfKin } from '@/types/lender.types'

const TABS = ['Overview', 'Loans', 'Documents', 'Payment Methods', 'Next of Kin'] as const
type Tab = (typeof TABS)[number]

const TAB_ICONS: Record<Tab, typeof UserCircle> = {
  'Overview': UserCircle,
  'Loans': Landmark,
  'Documents': BadgeCheck,
  'Payment Methods': CreditCard,
  'Next of Kin': Shield,
}

const methodIcons: Record<string, typeof Building2> = {
  BANK_TRANSFER: Building2,
  MOBILE_MONEY: Smartphone,
  CASH: Banknote,
  OTHER: Wallet,
}

/* ─── Shared helpers ─── */

function Field({ label, value, icon: Icon }: { label: string; value?: string | null; icon?: typeof Mail }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted mt-0.5">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      )}
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm font-medium truncate">{value || '-'}</dd>
      </div>
    </div>
  )
}

/** Three-state field: uses useFieldVisibility to show visible/masked/hidden */
function VisField({ resource, field, label, value, icon }: { resource: string; field: string; label: string; value?: string | null; icon?: typeof Mail }) {
  const { state } = useFieldVisibility(resource, field)
  if (state === 'hidden') return null
  if (state === 'masked') {
    const masked = value ? value.slice(0, 2) + '•'.repeat(Math.min(value.length - 2, 6)) : '•••'
    return <Field label={label} value={masked} icon={icon} />
  }
  return <Field label={label} value={value} icon={icon} />
}

/** Contact fields with three-state masking for email/phone/address */
function ContactFieldsView({ lender }: { lender: any }) {
  const { state: emailVis } = useFieldVisibility('lenders', 'email')
  const { state: phoneVis } = useFieldVisibility('lenders', 'phone')
  const { state: addressVis } = useFieldVisibility('lenders', 'address')

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {emailVis !== 'hidden' && (
        <Field
          label="Email"
          value={emailVis === 'masked' ? maskEmail(lender.email ?? '') : lender.email}
          icon={Mail}
        />
      )}
      {phoneVis !== 'hidden' && (
        <Field
          label="Phone"
          value={phoneVis === 'masked' ? maskPhone(lender.phone ?? '') : lender.phone}
          icon={Phone}
        />
      )}
      {addressVis !== 'hidden' && (
        <Field
          label="Address"
          value={addressVis === 'masked' ? (lender.address ? lender.address.slice(0, 5) + '•••' : '•••') : lender.address}
          icon={MapPin}
        />
      )}
    </div>
  )
}

function NextOfKinDisplay({ nok }: { nok: NextOfKin }) {
  const { state: nameVis } = useFieldVisibility('lenders', 'nokName')
  const { state: phoneVis } = useFieldVisibility('lenders', 'nokPhone')
  const { state: emailVis } = useFieldVisibility('lenders', 'nokEmail')
  const { state: relVis } = useFieldVisibility('lenders', 'nokRelationship')
  const { state: addrVis } = useFieldVisibility('lenders', 'nokAddress')

  const maskedName = nameVis === 'masked' ? (nok.fullName?.[0] + '•••••') : nok.fullName
  const maskedPhone = phoneVis === 'masked' ? maskPhone(nok.phone ?? '') : nok.phone
  const maskedEmail = emailVis === 'masked' ? maskEmail(nok.email ?? '') : nok.email

  return (
    <div className="rounded-lg border p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="flex-1 space-y-4">
          <div>
            <div className="flex items-center gap-2">
              {nameVis !== 'hidden' && (
                <h4 className="text-sm font-semibold">{maskedName}</h4>
              )}
              {relVis !== 'hidden' && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {nok.relationship}
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {phoneVis !== 'hidden' && nok.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                {phoneVis === 'visible' ? (
                  <a href={`tel:${nok.phone}`} className="text-primary hover:underline">{nok.phone}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{maskedPhone}</span>
                )}
              </div>
            )}
            {emailVis !== 'hidden' && nok.email && (
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                {emailVis === 'visible' ? (
                  <a href={`mailto:${nok.email}`} className="text-primary hover:underline truncate">{nok.email}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{maskedEmail}</span>
                )}
              </div>
            )}
            {addrVis !== 'hidden' && nok.physicalAddress && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <span>{addrVis === 'masked' ? (nok.physicalAddress.slice(0, 5) + '•••') : nok.physicalAddress}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
    >
      <Pencil className="h-3 w-3" />
      Edit
    </button>
  )
}

function CancelButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
    >
      <X className="h-3 w-3" />
      Cancel
    </button>
  )
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!domain) return '•••@•••'
  return `${local[0]}${'•'.repeat(Math.min(local.length - 1, 4))}@${domain}`
}

function maskPhone(phone: string): string {
  return '•'.repeat(Math.max(phone.length - 4, 3)) + phone.slice(-4)
}

function LenderProfileHeader({ lender }: { lender: any }) {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')
  const { state: emailVis } = useFieldVisibility('lenders', 'email')
  const { state: phoneVis } = useFieldVisibility('lenders', 'phone')

  const isCorporate = lender.lenderType === 'CORPORATE'

  // Corporate: company name is primary, contact person name is secondary
  // Individual: first + surname is primary
  let displayName: string
  let secondaryName: string | null = null
  let avatarText: string

  if (isCorporate) {
    displayName = lender.companyName || lender.lenderCode || 'Unnamed Company'
    avatarText = lender.companyName?.slice(0, 2)?.toUpperCase() ?? lender.lenderCode?.slice(0, 2)?.toUpperCase() ?? '??'
    // Show contact person if visible
    const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
    if (nameVisible) {
      const first = firstVis !== 'hidden' ? (lender.firstName ?? '') : ''
      const last = surnameVis !== 'hidden' ? (lender.surname ?? '') : ''
      const contactName = `${first} ${last}`.trim()
      if (contactName) secondaryName = `Contact: ${contactName}`
    }
  } else {
    const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
    const first = firstVis === 'visible' ? (lender.firstName ?? '') : firstVis === 'masked' ? (lender.firstName?.[0] + '•••') : ''
    const last = surnameVis === 'visible' ? (lender.surname ?? '') : surnameVis === 'masked' ? (lender.surname?.[0] + '•••') : ''
    displayName = nameVisible ? (`${first} ${last}`.trim() || 'Unnamed') : (lender.lenderCode || 'Lender')
    avatarText = nameVisible && (lender.firstName || lender.surname)
      ? `${firstVis !== 'hidden' ? lender.firstName?.charAt(0) ?? '' : ''}${surnameVis !== 'hidden' ? lender.surname?.charAt(0) ?? '' : ''}`
      : lender.lenderCode?.slice(0, 2)?.toUpperCase() ?? '??'
  }

  return (
    <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-6">
      <div className="flex items-start gap-5">
        <div className={cn(
          'flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold',
          isCorporate ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400' : 'bg-primary/15 text-primary'
        )}>
          {isCorporate ? <Building2 className="h-7 w-7" /> : avatarText}
        </div>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{displayName}</h1>
            <StatusBadge status={lender.status} variant="investor" />
            <span className={cn(
              'rounded-full px-2 py-0.5 text-[10px] font-medium',
              isCorporate
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
            )}>
              {isCorporate ? 'Corporate' : 'Individual'}
            </span>
          </div>
          {secondaryName && (
            <p className="mt-0.5 text-sm text-muted-foreground">{secondaryName}</p>
          )}
          <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="font-mono">{lender.lenderCode}</span>
            <FieldGuard resource="lenders" field="idNumber" fallback={null}>
              {lender.idNumber && (
                <>
                  <span className="text-border">|</span>
                  <span>{isCorporate ? 'Reg' : 'ID'}: {lender.idNumber}</span>
                </>
              )}
            </FieldGuard>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {emailVis !== 'hidden' && lender.email && (
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {emailVis === 'visible' ? (
                  <a href={`mailto:${lender.email}`} className="text-primary hover:underline">{lender.email}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{maskEmail(lender.email)}</span>
                )}
              </div>
            )}
            {phoneVis !== 'hidden' && lender.phone && (
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {phoneVis === 'visible' ? (
                  <a href={`tel:${lender.phone}`} className="text-primary hover:underline">{lender.phone}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{maskPhone(lender.phone)}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SaveButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
    >
      {loading ? 'Saving...' : 'Save'}
    </button>
  )
}


/* ─── Loading Skeleton ─── */

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-8">
          <div className="flex items-start gap-5">
            <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-48 rounded bg-muted animate-pulse" />
              <div className="h-4 w-32 rounded bg-muted animate-pulse" />
              <div className="flex gap-2 mt-3">
                <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
                <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="rounded-lg border bg-card p-6">
        <div className="space-y-4">
          <div className="h-5 w-32 rounded bg-muted animate-pulse" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                <div className="h-4 w-28 rounded bg-muted animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Tab: Overview (Personal + Contact + Preferences) ─── */

const identitySchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  surname: z.string().min(1, 'Surname is required'),
  companyName: z.string().optional(),
  idNumber: z.string().optional(),
})

const contactSchema = z.object({
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
})

const settingsSchema = z.object({
  preferredCurrency: z.string().min(1),
  notificationChannel: z.string().min(1),
})

function OverviewTab({ lender }: { lender: Lender }) {
  const [editingIdentity, setEditingIdentity] = useState(false)
  const [editingContact, setEditingContact] = useState(false)
  const [editingSettings, setEditingSettings] = useState(false)
  const updateLender = useUpdateLender(lender.id)

  const isCorporate = lender.lenderType === 'CORPORATE'

  const identityForm = useForm({
    resolver: zodResolver(identitySchema),
    values: {
      firstName: lender.firstName ?? '',
      surname: lender.surname ?? '',
      companyName: lender.companyName ?? '',
      idNumber: lender.idNumber ?? '',
    },
  })

  const contactForm = useForm({
    resolver: zodResolver(contactSchema),
    values: { email: lender.email ?? '', phone: lender.phone ?? '', address: lender.address ?? '' },
  })

  const settingsForm = useForm({
    resolver: zodResolver(settingsSchema),
    values: {
      preferredCurrency: lender.preferredCurrency ?? 'USD',
      notificationChannel: lender.notificationChannel ?? 'email',
    },
  })

  const onIdentitySubmit = (data: z.infer<typeof identitySchema>) => {
    updateLender.mutate(data as any, { onSuccess: () => setEditingIdentity(false) })
  }

  const onContactSubmit = (data: z.infer<typeof contactSchema>) => {
    updateLender.mutate(data as any, { onSuccess: () => setEditingContact(false) })
  }

  const onSettingsSubmit = (data: z.infer<typeof settingsSchema>) => {
    updateLender.mutate(data as any, { onSuccess: () => setEditingSettings(false) })
  }

  return (
    <div className="space-y-6">
      {/* Identity */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isCorporate ? <Building2 className="h-4 w-4 text-muted-foreground" /> : <BadgeCheck className="h-4 w-4 text-muted-foreground" />}
            <h3 className="text-sm font-semibold">{isCorporate ? 'Company Identity' : 'Identity'}</h3>
          </div>
          {editingIdentity ? <CancelButton onClick={() => setEditingIdentity(false)} /> : <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditingIdentity(true)} /></Can>}
        </div>

        {editingIdentity ? (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-muted-foreground">Lender Code</label>
                <p className="flex h-10 items-center rounded-md border border-input bg-muted/50 px-3 text-sm text-muted-foreground font-mono">{lender.lenderCode}</p>
              </div>
              <div>
                <label className="mb-1 block text-sm text-muted-foreground">Type</label>
                <p className="flex h-10 items-center rounded-md border border-input bg-muted/50 px-3 text-sm text-muted-foreground">{isCorporate ? 'Corporate' : 'Individual'}</p>
              </div>
              {isCorporate && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Company Name</label>
                  <input type="text" {...identityForm.register('companyName')} className={inputClassName} />
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium">{isCorporate ? 'Contact First Name' : 'First Name'} <span className="text-destructive">*</span></label>
                <input type="text" {...identityForm.register('firstName')} className={inputClassName} />
                {identityForm.formState.errors.firstName && <p className="text-xs text-destructive">{identityForm.formState.errors.firstName.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{isCorporate ? 'Contact Surname' : 'Surname'} <span className="text-destructive">*</span></label>
                <input type="text" {...identityForm.register('surname')} className={inputClassName} />
                {identityForm.formState.errors.surname && <p className="text-xs text-destructive">{identityForm.formState.errors.surname.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{isCorporate ? 'Registration Number' : 'ID Number'}</label>
                <input type="text" {...identityForm.register('idNumber')} className={inputClassName} />
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={() => setEditingIdentity(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
              <SaveButton onClick={identityForm.handleSubmit(onIdentitySubmit)} loading={updateLender.isPending} />
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Lender Code" value={lender.lenderCode} icon={Hash} />
            <Field label="Type" value={isCorporate ? 'Corporate' : 'Individual'} icon={isCorporate ? Building2 : User} />
            {isCorporate && (
              <FieldGuard resource="lenders" field="companyName">
                <Field label="Company Name" value={lender.companyName} icon={Building2} />
              </FieldGuard>
            )}
            <VisField resource="lenders" field="firstName" label={isCorporate ? 'Contact First Name' : 'First Name'} value={lender.firstName} icon={User} />
            <VisField resource="lenders" field="surname" label={isCorporate ? 'Contact Surname' : 'Surname'} value={lender.surname} icon={User} />
            <VisField resource="lenders" field="idNumber" label={isCorporate ? 'Registration Number' : 'ID Number'} value={lender.idNumber} icon={BadgeCheck} />
          </div>
        )}
      </div>

      {/* Contact */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Contact Information</h3>
          </div>
          {editingContact ? <CancelButton onClick={() => setEditingContact(false)} /> : <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditingContact(true)} /></Can>}
        </div>

        {editingContact ? (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <input type="email" {...contactForm.register('email')} className={inputClassName} />
                {contactForm.formState.errors.email && <p className="text-xs text-destructive">{contactForm.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Phone</label>
                <input type="tel" {...contactForm.register('phone')} className={inputClassName} />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Address</label>
              <input type="text" {...contactForm.register('address')} className={inputClassName} />
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={() => setEditingContact(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
              <SaveButton onClick={contactForm.handleSubmit(onContactSubmit)} loading={updateLender.isPending} />
            </div>
          </form>
        ) : (
          <ContactFieldsView lender={lender} />
        )}
      </div>

      {/* Settings */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Settings</h3>
          </div>
          {editingSettings ? <CancelButton onClick={() => setEditingSettings(false)} /> : <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditingSettings(true)} /></Can>}
        </div>

        {editingSettings ? (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Preferred Currency</label>
                <select {...settingsForm.register('preferredCurrency')} className={inputClassName}>
                  {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Notification Channel</label>
                <select {...settingsForm.register('notificationChannel')} className={inputClassName}>
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                  <option value="both">Email + SMS</option>
                  <option value="in_app">In-App Only</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={() => setEditingSettings(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
              <SaveButton onClick={settingsForm.handleSubmit(onSettingsSubmit)} loading={updateLender.isPending} />
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Preferred Currency" value={lender.preferredCurrency ?? 'USD'} icon={Hash} />
            <Field label="Notification Channel" value={lender.notificationChannel ?? 'email'} icon={Bell} />
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Tab: Payment Methods ─── */

const addMethodSchema = z.object({
  method: z.string().min(1),
  label: z.string().min(1, 'Label is required'),
  accountName: z.string().optional(),
  accountNumber: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  mobileProvider: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  isDefault: z.boolean().default(false),
})

/* ─── Tab: Documents (KYC) ─── */

const KYC_DOC_TYPES = [
  { value: 'NATIONAL_ID', label: 'National ID' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'PROOF_OF_ADDRESS', label: 'Proof of Address' },
  { value: 'OTHER', label: 'Other' },
]

/* ─── Tab: Loans ─── */

function LoansTab({ lenderId, currency }: { lenderId: string; currency: string }) {
  const [page, setPage] = useState(0)
  const navigate = useNavigate()
  const { data, isLoading } = useLenderLoans(lenderId, page)

  const loans = data?.data ?? []
  const pagination = data?.pagination

  const fmt = (val: string) => {
    const num = parseFloat(val)
    return isNaN(num) ? val : num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/30" />)}
      </div>
    )
  }

  if (loans.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12 text-center">
        <Landmark className="mx-auto h-8 w-8 text-muted-foreground/40" />
        <p className="mt-3 text-sm font-medium">No loans</p>
        <p className="mt-1 text-xs text-muted-foreground">This lender has no loans in this portfolio yet.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Loans ({pagination?.totalElements ?? loans.length})</h3>
      </div>

      <div className="space-y-2">
        {loans.map((loan) => (
          <button
            key={loan.id}
            onClick={() => navigate(`/loans/${loan.id}`)}
            className="flex w-full items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:bg-muted/30"
          >
            {/* Left: code + status */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-medium text-primary">{loan.loanCode}</span>
                <span className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-medium',
                  loan.status === 'ACTIVE' && 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
                  loan.status === 'MATURED' && 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
                  loan.status === 'DEFAULTED' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
                  loan.status === 'CLOSED' && 'bg-muted text-muted-foreground',
                  loan.status === 'DRAFT' && 'bg-muted text-muted-foreground',
                  !['ACTIVE', 'MATURED', 'DEFAULTED', 'CLOSED', 'DRAFT'].includes(loan.status) && 'bg-yellow-100 text-yellow-800',
                )}>
                  {loan.status.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-4 text-xs text-muted-foreground">
                <span>{loan.interestRate}% · {loan.totalPeriods}mo</span>
                <span>Matures {new Date(loan.maturityDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </div>
            </div>

            {/* Middle: financial summary */}
            <div className="hidden gap-6 text-right sm:flex">
              <div>
                <p className="text-[10px] text-muted-foreground">Principal</p>
                <p className="text-sm font-semibold">{currency} {fmt(loan.principalAmount)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Repaid</p>
                <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">{currency} {fmt(loan.totalRepaid)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Balance</p>
                <p className="text-sm font-medium">{currency} {fmt(loan.outstandingBalance)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Periods Left</p>
                <p className="text-sm font-medium">{loan.periodsRemaining}/{loan.totalPeriods}</p>
              </div>
            </div>

            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </div>

      {/* Mobile summary cards */}
      <div className="sm:hidden space-y-2">
        {loans.map((loan) => (
          <div key={`mobile-${loan.id}`} className="grid grid-cols-2 gap-2 rounded-lg border p-3 text-xs">
            <div><span className="text-muted-foreground">Repaid</span><p className="font-medium text-emerald-600">{currency} {fmt(loan.totalRepaid)}</p></div>
            <div><span className="text-muted-foreground">Balance</span><p className="font-medium">{currency} {fmt(loan.outstandingBalance)}</p></div>
            <div><span className="text-muted-foreground">Periods Left</span><p className="font-medium">{loan.periodsRemaining}/{loan.totalPeriods}</p></div>
            <div><span className="text-muted-foreground">Monthly</span><p className="font-medium">{loan.monthlyRepayment ? `${currency} ${fmt(loan.monthlyRepayment)}` : '-'}</p></div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-3">
          <p className="text-xs text-muted-foreground">Page {pagination.page + 1} of {pagination.totalPages}</p>
          <div className="flex gap-2">
            <button disabled={pagination.isFirst} onClick={() => setPage((p) => Math.max(0, p - 1))} className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Previous</button>
            <button disabled={pagination.isLast} onClick={() => setPage((p) => p + 1)} className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Documents ─── */

function DocumentsTab({ lenderId }: { lenderId: string }) {
  const { can } = usePermissions()
  const { data: docsResponse } = useKycDocuments(lenderId)
  const uploadDoc = useUploadKycDocument(lenderId)
  const deleteDoc = useDeleteKycDocument(lenderId)

  const documents = docsResponse?.data ?? []
  const canView = can('lenders', 'View Documents')
  const canUpload = can('lenders', 'Upload Documents')
  const canDelete = can('lenders', 'Delete Documents')

  if (!canView) {
    return (
      <div className="rounded-lg border border-dashed py-10 text-center">
        <FileText className="mx-auto h-8 w-8 text-muted-foreground/40" />
        <p className="mt-2 text-sm text-muted-foreground">You don't have permission to view documents</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">KYC Documents</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Identity verification and compliance documents. {!canUpload && 'Upload requires permission.'}
          </p>
        </div>
      </div>

      {/* Upload form — only if role can upload */}
      {canUpload && (
        <div className="space-y-4 rounded-lg border p-4">
          <UploadForm
            documentTypeOptions={KYC_DOC_TYPES}
            uploading={uploadDoc.isPending}
            onUpload={(file, documentType) => uploadDoc.mutate({ file, documentType })}
          />
        </div>
      )}

      {/* Document list */}
      {documents.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-2 text-sm text-muted-foreground">No documents uploaded yet</p>
          {canUpload && <p className="mt-1 text-xs text-muted-foreground">Upload KYC documents above</p>}
        </div>
      ) : (
        <div className="space-y-2">
          {documents.map((doc: any) => (
            <div key={doc.id} className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{doc.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {KYC_DOC_TYPES.find((t) => t.value === doc.documentType)?.label ?? doc.documentType}
                  {doc.fileSize != null && <> &middot; {(doc.fileSize / 1024).toFixed(1)} KB</>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(doc.uploadedAt).toLocaleDateString()}
                </span>
                <button
                  onClick={() => downloadKycDocumentHelper(lenderId, doc.id, doc.fileName)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
                {canDelete && (
                  <button
                    onClick={() => deleteDoc.mutate(doc.id)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function UploadForm({ documentTypeOptions, uploading, onUpload }: {
  documentTypeOptions: { value: string; label: string }[]
  uploading: boolean
  onUpload: (file: File, documentType: string) => void
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedType, setSelectedType] = useState(documentTypeOptions[0]?.value ?? '')

  return (
    <>
      <div>
        <label className="mb-1 block text-sm font-medium">Document Type</label>
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          {documentTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">File</label>
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-muted-foreground file:mr-4 file:rounded-md file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary hover:file:bg-primary/20"
        />
        <p className="mt-1 text-xs text-muted-foreground">PDF, JPG, PNG, DOC — max 10MB</p>
      </div>
      <button
        onClick={() => {
          if (selectedFile && selectedType) {
            onUpload(selectedFile, selectedType)
            setSelectedFile(null)
          }
        }}
        disabled={!selectedFile || uploading}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {uploading ? 'Uploading...' : 'Upload'}
      </button>
    </>
  )
}

async function downloadKycDocumentHelper(lenderId: string, documentId: string, fileName: string) {
  const { downloadKycDocument: dl } = await import('@/hooks/useDocuments')
  dl(lenderId, documentId, fileName)
}

/* ─── Tab: Payment Methods ─── */

function PaymentMethodsTab({ lender }: { lender: Lender }) {
  const [adding, setAdding] = useState(false)
  const { data: methodsData, isLoading } = usePaymentMethods(lender.id)
  const createMethod = useCreatePaymentMethod(lender.id)
  const deleteMethod = useDeletePaymentMethod(lender.id)
  const methods = methodsData?.data ?? []

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({
    resolver: zodResolver(addMethodSchema),
    defaultValues: { method: 'BANK_TRANSFER', label: '', accountName: '', accountNumber: '', bankName: '', branchCode: '', mobileProvider: '', currency: 'KES', isDefault: false },
  })

  const selectedMethod = watch('method')

  const onSubmit = (data: z.infer<typeof addMethodSchema>) => {
    createMethod.mutate(data, {
      onSuccess: () => { setAdding(false); reset() },
    })
  }

  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Payment Methods</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Manage how this lender receives payments</p>
        </div>
        {adding ? (
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
          >
            <X className="h-3 w-3" /> Cancel
          </button>
        ) : (
          <Can entity="lenders" action="Edit">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-3 w-3" /> Add Method
            </button>
          </Can>
        )}
      </div>

      {/* Add form */}
      {adding && (
        <form onSubmit={(e) => e.preventDefault()} className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
          <p className="text-xs font-medium text-primary mb-2">New Payment Method</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Type</label>
              <select {...register('method')} className={inputClassName}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Label <span className="text-destructive">*</span></label>
              <input type="text" {...register('label')} className={inputClassName} placeholder="e.g. KCB Current Account" />
              {errors.label && <p className="text-xs text-destructive">{errors.label.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Currency <span className="text-destructive">*</span></label>
              <select {...register('currency')} className={inputClassName}>
                {CURRENCIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedMethod === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Bank Name</label>
                <input type="text" {...register('bankName')} className={inputClassName} placeholder="Bank name" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Account Number</label>
                <input type="text" {...register('accountNumber')} className={inputClassName} placeholder="Account number" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Branch Code</label>
                <input type="text" {...register('branchCode')} className={inputClassName} placeholder="Branch code" />
              </div>
            </div>
          )}

          {selectedMethod === 'MOBILE_MONEY' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Provider</label>
                <select {...register('mobileProvider')} className={inputClassName}>
                  <option value="">Select provider...</option>
                  {MOBILE_PROVIDERS.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Phone Number</label>
                <input type="text" {...register('accountNumber')} className={inputClassName} placeholder="+254700000000" />
              </div>
            </div>
          )}

          {(selectedMethod === 'BANK_TRANSFER' || selectedMethod === 'MOBILE_MONEY') && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Account Name</label>
              <input type="text" {...register('accountName')} className={inputClassName} placeholder="Account holder name" />
            </div>
          )}

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" {...register('isDefault')} className="rounded border-input" />
              Set as default
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-primary/10 pt-3">
            <button type="button" onClick={() => { setAdding(false); reset() }} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <SaveButton onClick={handleSubmit(onSubmit)} loading={createMethod.isPending} />
          </div>
        </form>
      )}

      {/* Methods list */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : methods.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <CreditCard className="h-5 w-5 text-muted-foreground/60" />
          </div>
          <p className="mt-3 text-sm font-medium">No payment methods</p>
          <p className="mt-1 text-xs text-muted-foreground">Add a payment method to get started</p>
          {!adding && (
            <Can entity="lenders" action="Edit">
              <button
                onClick={() => setAdding(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3 w-3" />
                Add Method
              </button>
            </Can>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {methods.map((pm) => {
            const Icon = methodIcons[pm.method] ?? Wallet
            return (
              <div
                key={pm.id}
                className={cn(
                  'group rounded-lg border p-4 transition-colors',
                  pm.isDefault ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/30'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Icon className="h-4.5 w-4.5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate">{pm.label}</span>
                        {pm.isDefault && (
                          <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{methodLabel(pm.method)}</span>
                        {pm.currency && (
                          <>
                            <span className="text-border">·</span>
                            <span>{pm.currency}</span>
                          </>
                        )}
                      </div>
                      {(pm.bankName || pm.mobileProvider || pm.accountNumber) && (
                        <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                          {pm.bankName && <p>{pm.bankName}{pm.branchCode ? ` (${pm.branchCode})` : ''}</p>}
                          {pm.mobileProvider && <p>{pm.mobileProvider}</p>}
                          {pm.accountNumber && (
                            <p className="font-mono">····{pm.accountNumber.slice(-4)}</p>
                          )}
                          {pm.accountName && <p>{pm.accountName}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                  <Can entity="lenders" action="Edit">
                    <button
                      onClick={() => deleteMethod.mutate(pm.id)}
                      disabled={deleteMethod.isPending}
                      className="rounded-md p-1.5 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-red-600 hover:bg-red-50 transition-all"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Can>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Next of Kin ─── */

function NextOfKinTab({ lenderId, nextOfKin, loading }: { lenderId: string; nextOfKin: NextOfKin | null; loading: boolean }) {
  const [editOpen, setEditOpen] = useState(false)
  const { state: nokNameVis } = useFieldVisibility('lenders', 'nokName')
  const { state: nokPhoneVis } = useFieldVisibility('lenders', 'nokPhone')
  const { state: nokEmailVis } = useFieldVisibility('lenders', 'nokEmail')
  const { state: nokRelVis } = useFieldVisibility('lenders', 'nokRelationship')
  const { state: nokAddrVis } = useFieldVisibility('lenders', 'nokAddress')

  const allHidden = nokNameVis === 'hidden' && nokPhoneVis === 'hidden' && nokEmailVis === 'hidden' && nokRelVis === 'hidden' && nokAddrVis === 'hidden'

  if (allHidden) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        You do not have permission to view next of kin details
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-5 w-32 rounded bg-muted animate-pulse" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-20 rounded bg-muted animate-pulse" />
              <div className="h-4 w-28 rounded bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Next of Kin</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Emergency contact and beneficiary information</p>
        </div>
        {nextOfKin && <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditOpen(true)} /></Can>}
      </div>

      {nextOfKin ? (
        <NextOfKinDisplay nok={nextOfKin} />
      ) : (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Shield className="h-5 w-5 text-muted-foreground/60" />
          </div>
          <p className="mt-3 text-sm font-medium">No next of kin on file</p>
          <p className="mt-1 text-xs text-muted-foreground">Add emergency contact and beneficiary information</p>
          <Can entity="lenders" action="Edit">
            <button
              onClick={() => setEditOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-3 w-3" />
              Add Next of Kin
            </button>
          </Can>
        </div>
      )}

      <EditNextOfKinModal
        lenderId={lenderId}
        nextOfKin={nextOfKin}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}

/* ─── Page ─── */

export default function LenderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: lenderData, isLoading: lenderLoading } = useLender(id!)
  const { data: nokData, isLoading: nokLoading } = useNextOfKin(id!)
  const { data: methodsData } = usePaymentMethods(id!)
  const { data: loansData } = useLenderLoans(id!, 0)
  const { data: docsData } = useKycDocuments(id!)
  const [activeTab, setActiveTab] = useState<Tab>('Overview')

  const lender = lenderData?.data
  const nextOfKin = nokData?.data ?? null
  const methodsCount = methodsData?.data?.length ?? 0
  const loansCount = loansData?.pagination?.totalElements ?? 0
  const docsCount = docsData?.data?.length ?? 0

  if (lenderLoading) {
    return (
      <div className="space-y-6">
        <Link to="/lenders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="h-4 w-4" />
          Back to lenders
        </Link>
        <DetailSkeleton />
      </div>
    )
  }

  if (!lender) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <User className="h-7 w-7 text-muted-foreground/60" />
        </div>
        <p className="mt-4 text-lg font-medium">Lender not found</p>
        <p className="mt-1 text-sm text-muted-foreground">This lender may have been removed or doesn't exist</p>
        <Link
          to="/lenders"
          className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to lenders
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/lenders"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to lenders
      </Link>

      {/* Profile Header Card */}
      <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
        <LenderProfileHeader lender={lender} />

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-2 divide-x border-t sm:grid-cols-4">
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Type</p>
            <p className="mt-1 text-sm font-medium">{lender.lenderType === 'CORPORATE' ? 'Corporate' : 'Individual'}</p>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Currency</p>
            <p className="mt-1 text-sm font-medium">{lender.preferredCurrency ?? 'USD'}</p>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Payment Methods</p>
            <p className="mt-1 text-lg font-semibold">{methodsCount}</p>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Joined</p>
            <p className="mt-1 text-sm font-medium">{formatDate(lender.createdAt)}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => {
          const Icon = TAB_ICONS[tab]
          const count = tab === 'Loans' ? loansCount : tab === 'Documents' ? docsCount : tab === 'Payment Methods' ? methodsCount : null
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                activeTab === tab
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              {tab}
              {count != null && count > 0 && (
                <span className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none',
                  activeTab === tab
                    ? 'bg-primary/15 text-primary'
                    : 'bg-muted text-muted-foreground'
                )}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        {activeTab === 'Overview' && <OverviewTab lender={lender} />}
        {activeTab === 'Loans' && <LoansTab lenderId={lender.id} currency={lender.preferredCurrency ?? 'USD'} />}
        {activeTab === 'Documents' && <DocumentsTab lenderId={lender.id} />}
        {activeTab === 'Payment Methods' && <PaymentMethodsTab lender={lender} />}
        {activeTab === 'Next of Kin' && (
          <NextOfKinTab lenderId={lender.id} nextOfKin={nextOfKin} loading={nokLoading} />
        )}
      </div>
    </div>
  )
}
