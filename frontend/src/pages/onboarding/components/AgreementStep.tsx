import { useState, useCallback, useRef, useEffect } from 'react'
import { FileText, Upload, X, CheckCircle2, AlertTriangle, Download, FolderOpen, FileUp, Shield, Eye } from 'lucide-react'
import { useOnboardingStore, type AgreementMode, type TagAnalysis } from '@/stores/onboarding.store'
import { onboardingApi } from '@/api/onboarding.api'
import mammoth from 'mammoth'
import StepPanel, { StepFooter } from './StepPanel'

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  saving?: boolean
}

export default function AgreementStep({ active, onNext, onBack, saving }: Props) {
  const { agreement, setAgreement } = useOnboardingStore()
  const [selectedMode, setSelectedMode] = useState<AgreementMode | ''>(agreement.agreementMode)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewType, setPreviewType] = useState<'pdf' | 'docx' | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleModeSelect = useCallback((mode: AgreementMode) => {
    setSelectedMode(mode)
    setAgreement({ agreementMode: mode })
    // Reset template data if switching away from TEMPLATE
    if (mode !== 'TEMPLATE') {
      setAgreement({ templateFile: null, templateFileName: null, tagAnalysis: null })
      setUploadError(null)
    }
  }, [setAgreement])

  const handleFileSelect = useCallback(async (file: File) => {
    setUploadError(null)

    // Client-side validation
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Only .docx and .pdf files are supported')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File size must be under 10MB')
      return
    }

    setUploading(true)
    try {
      // Upload and analyze on the server
      const res = await onboardingApi.uploadTemplate(file)
      const analysis: TagAnalysis = res.data.data!
      setAgreement({
        templateFile: file,
        templateFileName: file.name,
        tagAnalysis: analysis,
      })

      // Generate client-side preview
      await generatePreview(file)
    } catch (err: any) {
      setUploadError(err?.response?.data?.message || 'Failed to upload template')
    } finally {
      setUploading(false)
    }
  }, [setAgreement])

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }, [handleFileSelect])

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFileSelect(file)
    // Reset input so same file can be re-selected
    e.target.value = ''
  }, [handleFileSelect])

  const generatePreview = useCallback(async (file: File) => {
    const isPdf = file.type === 'application/pdf'
    if (isPdf) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      setPreviewType('pdf')
      setPreviewHtml(null)
    } else {
      // DOCX → HTML via mammoth
      const arrayBuffer = await file.arrayBuffer()
      const result = await mammoth.convertToHtml({ arrayBuffer })
      setPreviewHtml(result.value)
      setPreviewType('docx')
      setPreviewUrl(null)
    }
  }, [])

  // Cleanup blob URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  // Restore preview if returning to this step with an existing file
  useEffect(() => {
    if (agreement.templateFile && !previewHtml && !previewUrl) {
      generatePreview(agreement.templateFile)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleRemoveFile = useCallback(() => {
    setAgreement({ templateFile: null, templateFileName: null, tagAnalysis: null })
    setUploadError(null)
    setPreviewHtml(null)
    setPreviewType(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
  }, [setAgreement, previewUrl])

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

  const canProceed =
    selectedMode === 'NONE' ||
    selectedMode === 'UPLOAD' ||
    (selectedMode === 'TEMPLATE' && agreement.tagAnalysis !== null)

  const handleNext = useCallback(() => {
    if (!canProceed) return
    onNext()
  }, [canProceed, onNext])

  const hasPreview = previewHtml !== null || previewUrl !== null

  if (!active) return <StepPanel active={active}><div /></StepPanel>

  return (
    <StepPanel active={active}>
      <div className={`agr-step-layout${hasPreview ? ' agr-step-layout--split' : ''}`}>
        <div className="ob-panel-body" style={{ maxWidth: hasPreview ? undefined : 640 }}>
          <div className="s2-form-eyebrow">Step 3 of 6 &middot; Required</div>
          <div className="ob-panel-title">Loan Agreement Documents</div>
          <div className="ob-panel-desc">
            How would you like to handle loan agreement documents?
            This setting applies to all loans in your workspace.
            You can change it later in Settings.
          </div>

          <div className="mode-grid">
            {/* Mode: NONE */}
            <div
              className={`mode-card${selectedMode === 'NONE' ? ' selected' : ''}`}
              onClick={() => handleModeSelect('NONE')}
            >
              <div className="mode-card-icon"><FolderOpen size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">We manage agreements outside the system</div>
                <div className="mode-card-desc">
                  Loans will be activated without document upload.
                  Agreement handling stays entirely in your hands.
                </div>
              </div>
            </div>

            {/* Mode: TEMPLATE */}
            <div
              className={`mode-card${selectedMode === 'TEMPLATE' ? ' selected' : ''}`}
              onClick={() => handleModeSelect('TEMPLATE')}
            >
              <div className="mode-card-icon"><FileText size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">
                  Use a template with placeholders
                  <span className="mode-badge mode-badge-blue">Recommended</span>
                </div>
                <div className="mode-card-desc">
                  Upload your agreement template. The system will auto-fill
                  loan details for each new loan.
                </div>
              </div>
            </div>

            {/* Mode: UPLOAD */}
            <div
              className={`mode-card${selectedMode === 'UPLOAD' ? ' selected' : ''}`}
              onClick={() => handleModeSelect('UPLOAD')}
            >
              <div className="mode-card-icon"><FileUp size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">Upload signed documents per loan</div>
                <div className="mode-card-desc">
                  We&apos;ll prompt for a signed upload before each loan can be activated.
                  No template needed.
                </div>
              </div>
            </div>
          </div>

          {/* TEMPLATE mode: File upload zone */}
          {selectedMode === 'TEMPLATE' && (
            <div className="agr-template-section">
              {!agreement.tagAnalysis ? (
                <>
                  <div
                    className={`agr-upload-zone${uploading ? ' uploading' : ''}`}
                    onDrop={handleFileDrop}
                    onDragOver={(e) => e.preventDefault()}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleFileInputChange}
                      style={{ display: 'none' }}
                    />
                    <Upload size={24} className="agr-upload-icon" />
                    <div className="agr-upload-label">
                      {uploading ? 'Analyzing template...' : 'Upload Template'}
                    </div>
                    <div className="agr-upload-hint">
                      Drag &amp; drop or click to upload &middot; .docx, .pdf &mdash; Max 10MB
                    </div>
                  </div>
                  {uploadError && (
                    <div className="agr-upload-error">
                      <AlertTriangle size={14} />
                      {uploadError}
                    </div>
                  )}
                </>
              ) : (
                <TemplatePreview
                  analysis={agreement.tagAnalysis}
                  onRemove={handleRemoveFile}
                />
              )}

              <button
                className="agr-placeholder-link"
                onClick={downloadPlaceholderTags}
                type="button"
              >
                <Download size={14} />
                Download supported placeholder tags
              </button>
            </div>
          )}

          {/* UPLOAD mode: info note */}
          {selectedMode === 'UPLOAD' && (
            <div className="mode-privacy-note">
              <Shield size={14} />
              <span>
                A signed agreement document must be uploaded for each loan before it can be activated.
              </span>
            </div>
          )}

          {/* NONE mode: info note */}
          {selectedMode === 'NONE' && (
            <div className="mode-privacy-note">
              <Shield size={14} />
              <span>
                Loans will be activated immediately upon creation. No document management required.
              </span>
            </div>
          )}
        </div>

        {/* Document Preview Panel */}
        {hasPreview && (
          <div className="agr-doc-preview-panel">
            <div className="agr-doc-preview-header">
              <div className="agr-doc-preview-title">
                <Eye size={14} />
                Document Preview
              </div>
              <div className="agr-doc-preview-filename">
                {agreement.templateFileName}
              </div>
            </div>
            <div className="agr-doc-preview-body">
              {previewType === 'pdf' && previewUrl && (
                <iframe
                  src={previewUrl}
                  className="agr-doc-preview-iframe"
                  title="Template preview"
                />
              )}
              {previewType === 'docx' && previewHtml && (
                <div
                  className="agr-doc-preview-docx"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <StepFooter
        onBack={onBack}
        onNext={handleNext}
        nextLabel={saving ? 'Saving…' : 'Save & Continue →'}
        saving={saving || !canProceed}
      />
    </StepPanel>
  )
}

/* ── Template Preview (after upload) ── */
function TemplatePreview({
  analysis,
  onRemove,
}: {
  analysis: TagAnalysis
  onRemove: () => void
}) {
  const fileSizeStr = analysis.fileSize < 1024 * 1024
    ? `${(analysis.fileSize / 1024).toFixed(1)} KB`
    : `${(analysis.fileSize / (1024 * 1024)).toFixed(1)} MB`

  const fileExt = analysis.fileName.split('.').pop()?.toUpperCase() || 'FILE'

  return (
    <div className="agr-preview">
      <div className="agr-preview-header">
        <div className="agr-preview-file">
          <div className="agr-preview-file-icon">
            <FileText size={18} />
          </div>
          <div className="agr-preview-file-info">
            <div className="agr-preview-file-name">{analysis.fileName}</div>
            <div className="agr-preview-file-meta">{fileExt} &middot; {fileSizeStr}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {analysis.recognizedTags.length > 0 ? (
            <span className="agr-tag-summary-badge agr-tag-summary-ok">
              <CheckCircle2 size={12} />
              {analysis.recognizedTags.length}/{analysis.totalSupported} tags
            </span>
          ) : (
            <span className="agr-tag-summary-badge agr-tag-summary-warn">
              <AlertTriangle size={12} />
              No tags found
            </span>
          )}
          {analysis.unrecognizedTags.length > 0 && (
            <span className="agr-tag-summary-badge agr-tag-summary-warn">
              <AlertTriangle size={12} />
              {analysis.unrecognizedTags.length} unknown
            </span>
          )}
          <button className="agr-preview-remove" onClick={onRemove} title="Remove template">
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
