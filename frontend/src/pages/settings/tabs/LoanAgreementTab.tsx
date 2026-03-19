import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { cn } from '@/lib/utils'
import { syncAuthStoreTenant } from '../settings-utils'
import { X, Eye, FileText, Upload, Download, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import type { Tenant } from '@/types/tenant.types'
import type { TagAnalysis } from '@/stores/onboarding.store'

export function LoanAgreementTab({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const [editingMode, setEditingMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [confirmModal, setConfirmModal] = useState(false)
  const [form, setForm] = useState({
    agreementMode: tenant.agreementMode ?? '',
  })
  const [tagAnalysis, setTagAnalysis] = useState<TagAnalysis | null>(null)
  const fileInputRef = useCallback((node: HTMLInputElement | null) => { if (node) node.value = '' }, [])

  const agreementModes = [
    { value: 'NONE', label: 'No document management', description: 'Loans are activated immediately upon creation. No document upload required.' },
    { value: 'TEMPLATE', label: 'Use a template with placeholders', description: 'Upload your agreement template. The system auto-fills loan details for each new loan. Signed copy required before activation.' },
    { value: 'UPLOAD', label: 'Upload signed documents per loan', description: 'A signed agreement document must be uploaded for each loan before it can be activated. No template needed.' },
  ]

  const currentModeLabel = agreementModes.find((m) => m.value === tenant.agreementMode)?.label ?? tenant.agreementMode ?? 'Not set'

  const handleSaveMode = async () => {
    if (form.agreementMode !== tenant.agreementMode) {
      setConfirmModal(true)
      return
    }
    doSave()
  }

  const doSave = async () => {
    setSaving(true)
    setConfirmModal(false)
    try {
      await tenantApi.update({ agreementMode: form.agreementMode || undefined })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Document workflow updated')
      setEditingMode(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({ agreementMode: tenant.agreementMode ?? '' })
    setEditingMode(false)
  }

  const downloadPlaceholderTags = useCallback(() => {
    const tags = [
      ['Tag', 'Category', 'Description'],
      ['{{INVESTOR_FULL_NAME}}', 'Investor', 'Full name of the investor'],
      ['{{INVESTOR_CODE}}', 'Investor', 'Unique investor code'],
      ['{{INVESTOR_ID_NUMBER}}', 'Investor', 'National ID or passport number'],
      ['{{INVESTOR_EMAIL}}', 'Investor', 'Email address'],
      ['{{INVESTOR_PHONE}}', 'Investor', 'Phone number'],
      ['{{INVESTOR_ADDRESS}}', 'Investor', 'Physical address'],
      ['{{INVESTOR_NATIONALITY}}', 'Investor', 'Nationality'],
      ['{{LOAN_CODE}}', 'Loan', 'Unique loan reference code'],
      ['{{LOAN_CURRENCY}}', 'Loan', 'Loan currency (e.g. USD, KES)'],
      ['{{LOAN_PRINCIPAL_AMOUNT}}', 'Loan', 'Principal amount invested'],
      ['{{LOAN_PROCEEDS}}', 'Loan', 'Net proceeds after fees'],
      ['{{LOAN_INTEREST_RATE}}', 'Loan', 'Nominal interest rate'],
      ['{{LOAN_EFFECTIVE_RATE}}', 'Loan', 'Effective annual rate'],
      ['{{LOAN_DISBURSEMENT_DATE}}', 'Loan', 'Date of disbursement'],
      ['{{LOAN_MATURITY_DATE}}', 'Loan', 'Maturity / end date'],
      ['{{LOAN_TENOR_MONTHS}}', 'Loan', 'Tenor in months'],
      ['{{LOAN_TENOR_DAYS}}', 'Loan', 'Tenor in days'],
      ['{{LOAN_TOTAL_INTEREST}}', 'Loan', 'Total interest amount'],
      ['{{LOAN_MATURITY_AMOUNT}}', 'Loan', 'Amount at maturity'],
      ['{{LOAN_MONTHLY_REPAYMENT}}', 'Loan', 'Monthly repayment amount'],
      ['{{LOAN_REPAYMENT_PERIODS}}', 'Loan', 'Number of repayment periods'],
      ['{{LOAN_INTEREST_MODEL}}', 'Loan', 'Interest calculation model'],
      ['{{LOAN_ASSET_CLASS}}', 'Loan', 'Asset class / product type'],
      ['{{ORG_NAME}}', 'Organisation', 'Organisation name'],
      ['{{ORG_ADDRESS}}', 'Organisation', 'Organisation address'],
      ['{{ORG_REG_NUMBER}}', 'Organisation', 'Registration number'],
      ['{{AGREEMENT_DATE}}', 'Date', 'Date the agreement is generated'],
      ['{{AGREEMENT_YEAR}}', 'Date', 'Year the agreement is generated'],
    ]
    const csv = tags.map(row => row.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'supported_placeholder_tags.csv'
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  const handlePreviewTemplate = async () => {
    setPreviewing(true)
    try {
      const res = await tenantApi.downloadAgreementTemplate()
      const blob = new Blob([res.data], { type: res.headers['content-type'] || 'application/octet-stream' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      // Revoke after a delay to allow the new tab to load
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch {
      toast.error('Failed to load template preview')
    } finally {
      setPreviewing(false)
    }
  }

  const handleTemplateUpload = async (file: File) => {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!allowedTypes.includes(file.type)) {
      toast.error('Only .docx and .pdf files are supported')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be under 10MB')
      return
    }

    setUploading(true)
    try {
      const res = await tenantApi.uploadAgreementTemplate(file)
      setTagAnalysis(res.data.data!)
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Template uploaded successfully')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to upload template')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Document Workflow Mode */}
      <div className="rounded-lg border bg-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Loan Agreement Document Workflow</h3>
            <p className="mt-1 text-xs text-muted-foreground">Controls how loan agreement documents are handled across your workspace. Changes apply to new loans only.</p>
          </div>
          {!editingMode ? (
            <button onClick={() => setEditingMode(true)} className="rounded-md px-3 py-1.5 text-xs font-medium border border-input hover:bg-accent">Edit Mode</button>
          ) : (
            <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <hr className="mt-3 mb-4 border-border" />

        {!editingMode ? (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Current Mode</p>
              <p className="mt-0.5 text-sm font-semibold">{currentModeLabel}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {agreementModes.map((mode) => (
                <label
                  key={mode.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors',
                    form.agreementMode === mode.value ? 'border-primary bg-primary/5' : 'border-input hover:bg-accent/50'
                  )}
                >
                  <input
                    type="radio"
                    name="agreementMode"
                    value={mode.value}
                    checked={form.agreementMode === mode.value}
                    onChange={(e) => setForm((f) => ({ ...f, agreementMode: e.target.value }))}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <div>
                    <p className="text-sm font-medium">{mode.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{mode.description}</p>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSaveMode} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* Mode change confirmation modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setConfirmModal(false)}>
          <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold">Change Document Workflow</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              You are changing the document workflow from <strong>{currentModeLabel}</strong> to <strong>{agreementModes.find(m => m.value === form.agreementMode)?.label}</strong>.
              This will apply to all new loans. Loans already in progress will not be affected.
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => setConfirmModal(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
              <button onClick={doSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agreement Template (shown when mode is TEMPLATE) */}
      {tenant.agreementMode === 'TEMPLATE' && (
        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-semibold">Agreement Template</h3>
          <hr className="mt-2 mb-4 border-border" />

          {tenant.agreementTemplateFileName ? (
            <div className="space-y-4">
              <div className="rounded-md border px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{tenant.agreementTemplateFileName}</p>
                    <p className="text-xs text-muted-foreground">
                      Uploaded: {tenant.agreementTemplateUploadedAt ? new Date(tenant.agreementTemplateUploadedAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    onClick={handlePreviewTemplate}
                    disabled={previewing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                    {previewing ? 'Loading\u2026' : 'Preview'}
                  </button>
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
                    <input
                      type="file"
                      accept=".docx,.pdf"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleTemplateUpload(f); e.target.value = '' }}
                      disabled={uploading}
                    />
                    {uploading ? 'Uploading...' : 'Replace Template'}
                  </label>
                </div>
              </div>

              {/* Show tag analysis after a new upload */}
              {tagAnalysis && (
                <div className="rounded-md border p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span><strong>{tagAnalysis.recognizedTags.length}</strong> of {tagAnalysis.totalSupported} supported tags found</span>
                  </div>
                  {tagAnalysis.recognizedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tagAnalysis.recognizedTags.map(tag => (
                        <span key={tag} className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-medium text-emerald-600 dark:text-emerald-400">
                          {`{{${tag}}}`}
                        </span>
                      ))}
                    </div>
                  )}
                  {tagAnalysis.unrecognizedTags.length > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-600">
                        <AlertTriangle className="h-3 w-3" />
                        {tagAnalysis.unrecognizedTags.length} unrecognized tag(s)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tagAnalysis.unrecognizedTags.map(tag => (
                          <span key={tag} className="rounded bg-amber-500/10 px-2 py-0.5 text-xs font-mono font-medium text-amber-600 dark:text-amber-400">
                            {`{{${tag}}}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <label className={cn(
                'flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:border-primary hover:bg-primary/5',
                uploading && 'opacity-60 pointer-events-none'
              )}>
                <input
                  type="file"
                  accept=".docx,.pdf"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleTemplateUpload(f); e.target.value = '' }}
                  disabled={uploading}
                />
                <Upload className="h-6 w-6 text-muted-foreground" />
                <p className="text-sm font-medium">{uploading ? 'Uploading...' : 'Upload Template'}</p>
                <p className="text-xs text-muted-foreground">Drag &amp; drop or click &middot; .docx, .pdf — Max 10MB</p>
              </label>
            </div>
          )}

          <div className="mt-4">
            <button onClick={downloadPlaceholderTags} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
              <Download className="h-3.5 w-3.5" />
              Download supported placeholder tags
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
