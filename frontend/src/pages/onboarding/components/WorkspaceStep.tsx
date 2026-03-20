import type { ReactNode } from 'react'
import { Mail, MessageSquare, Palette } from 'lucide-react'
import { useOnboardingStore } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'

const BRAND_COLORS = [
  { color: '#18181b', label: 'Default' },
  { color: '#1A4FBB', label: 'Blue' },
  { color: '#059669', label: 'Green' },
  { color: '#7c3aed', label: 'Purple' },
  { color: '#dc2626', label: 'Red' },
  { color: '#d97706', label: 'Amber' },
  { color: '#0891b2', label: 'Teal' },
  { color: '#be185d', label: 'Pink' },
]

const CURRENCIES = [
  { code: 'USD', label: 'US Dollar' },
  { code: 'ZAR', label: 'Rand' },
  { code: 'GBP', label: 'Pound' },
  { code: 'EUR', label: 'Euro' },
  { code: 'ZWG', label: 'ZW Gold' },
]

const CHANNELS: { value: string; icon: ReactNode; label: string; sub: string }[] = [
  { value: 'email', icon: <Mail size={18} />, label: 'Email', sub: 'All notifications' },
  { value: 'sms', icon: <MessageSquare size={18} />, label: 'SMS', sub: 'Text messages only' },
]

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  saving?: boolean
}

export default function WorkspaceStep({ active, onNext, onBack, saving }: Props) {
  const { workspace, setWorkspace } = useOnboardingStore()

  return (
    <StepPanel active={active}>
      <div className="ob-panel-body">
        <div className="ob-panel-eyebrow">Step 1 of 4 &middot; Required</div>
        <div className="ob-panel-title">Set up your workspace</div>
        <div className="ob-panel-desc">
          Tell us about your organisation. This information appears on loan agreements,
          statements, and notifications sent to investors.
        </div>

        <div className="ob-section-title">Organisation Details</div>
        <div className="ob-form-group">
          <label className="ob-form-label">Workspace / Organisation Name</label>
          <div className="ob-form-sublabel">Displayed on all agreements and investor-facing documents</div>
          <input
            className="ob-form-input"
            type="text"
            placeholder="e.g. Moyo Capital (Pvt) Ltd"
            value={workspace.organisationName}
            onChange={(e) => setWorkspace({ organisationName: e.target.value })}
          />
        </div>

        <div className="ob-form-row" style={{ marginBottom: 18 }}>
          <div className="ob-form-group" style={{ marginBottom: 0 }}>
            <label className="ob-form-label">Country</label>
            <select
              className="ob-form-select"
              value={workspace.country}
              onChange={(e) => setWorkspace({ country: e.target.value })}
            >
              <option>Zimbabwe</option>
              <option>South Africa</option>
              <option>United Kingdom</option>
              <option>United States</option>
              <option>Other</option>
            </select>
          </div>
          <div className="ob-form-group" style={{ marginBottom: 0 }}>
            <label className="ob-form-label">Time Zone</label>
            <select
              className="ob-form-select"
              value={workspace.timezone}
              onChange={(e) => setWorkspace({ timezone: e.target.value })}
            >
              <option value="Africa/Harare">Africa/Harare (CAT, UTC+2)</option>
              <option value="Africa/Johannesburg">Africa/Johannesburg (SAST, UTC+2)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
            </select>
          </div>
        </div>

        <div className="ob-divider" />
        <div className="ob-section-title">Default Currency</div>
        <div className="ob-currency-grid">
          {CURRENCIES.map((c) => (
            <div
              key={c.code}
              className={`ob-currency-opt ${workspace.currency === c.code ? 'selected' : ''}`}
              onClick={() => setWorkspace({ currency: c.code })}
            >
              {c.code}
              <small>{c.label}</small>
            </div>
          ))}
        </div>

        <div className="ob-divider" />
        <div className="ob-section-title">Default Notification Channel</div>
        <div className="ob-channel-grid">
          {CHANNELS.map((ch) => {
            const selected = workspace.notificationChannel.split(',').map((s) => s.trim()).filter(Boolean)
            const isActive = selected.includes(ch.value)
            return (
              <div
                key={ch.value}
                className={`ob-channel-opt ${isActive ? 'selected' : ''}`}
                onClick={() => {
                  const next = isActive ? selected.filter((v) => v !== ch.value) : [...selected, ch.value]
                  setWorkspace({ notificationChannel: next.join(',') })
                }}
              >
                <span className="ob-channel-opt-icon">{ch.icon}</span>
                <div>
                  <div className="ob-channel-opt-label">{ch.label}</div>
                  <div className="ob-channel-opt-sub">{ch.sub}</div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="ob-divider" />
        <div className="ob-section-title">Date &amp; Number Format</div>
        <div className="ob-form-row">
          <div className="ob-form-group" style={{ marginBottom: 0 }}>
            <label className="ob-form-label">Date Format</label>
            <select
              className="ob-form-select"
              value={workspace.dateFormat}
              onChange={(e) => setWorkspace({ dateFormat: e.target.value })}
            >
              <option>DD/MM/YYYY</option>
              <option>MM/DD/YYYY</option>
              <option>YYYY-MM-DD</option>
            </select>
          </div>
          <div className="ob-form-group" style={{ marginBottom: 0 }}>
            <label className="ob-form-label">Number Format</label>
            <select
              className="ob-form-select"
              value={workspace.numberFormat}
              onChange={(e) => setWorkspace({ numberFormat: e.target.value })}
            >
              <option>1,234.56 (comma thousands)</option>
              <option>1 234.56 (space thousands)</option>
              <option>1.234,56 (period thousands)</option>
            </select>
          </div>
        </div>

        <div className="ob-divider" />
        <div className="ob-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Palette size={16} /> Brand Appearance
        </div>
        <div className="ob-form-sublabel" style={{ marginBottom: 16 }}>
          Customise the look of emails and documents sent to your investors.
        </div>

        <div className="ob-form-group">
          <label className="ob-form-label">Brand Colour</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {BRAND_COLORS.map((bc) => (
              <div
                key={bc.color}
                title={bc.label}
                onClick={() => setWorkspace({ brandColor: bc.color })}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  backgroundColor: bc.color,
                  cursor: 'pointer',
                  border: workspace.brandColor === bc.color
                    ? '2.5px solid var(--ob-eyebrow, #1A4FBB)'
                    : '2px solid var(--ob-input-border, #e4e4e7)',
                  outline: workspace.brandColor === bc.color ? '2px solid var(--ob-eyebrow, #1A4FBB)' : 'none',
                  outlineOffset: 2,
                  transition: 'all 0.15s',
                }}
              />
            ))}
            <div style={{ position: 'relative' }}>
              <input
                type="color"
                value={workspace.brandColor}
                onChange={(e) => setWorkspace({ brandColor: e.target.value })}
                title="Pick custom colour"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  border: '2px dashed var(--ob-input-border, #e4e4e7)',
                  cursor: 'pointer',
                  padding: 0,
                  background: 'transparent',
                }}
              />
            </div>
          </div>
        </div>

        <div className="ob-form-group">
          <label className="ob-form-label">Logo URL <span style={{ fontWeight: 400, color: 'var(--ob-text-muted)' }}>(optional)</span></label>
          <div className="ob-form-sublabel">A URL to your company logo. Used in email headers. Recommended max height: 40px.</div>
          <input
            className="ob-form-input"
            type="url"
            placeholder="https://example.com/logo.png"
            value={workspace.logoUrl}
            onChange={(e) => setWorkspace({ logoUrl: e.target.value })}
          />
          {workspace.logoUrl && (
            <div style={{ marginTop: 8, padding: '12px 16px', borderRadius: 8, background: 'var(--ob-surface-1)', border: '1px solid var(--ob-surface-border)' }}>
              <div style={{ fontSize: 12, color: 'var(--ob-text-muted)', marginBottom: 6 }}>Preview</div>
              <img
                src={workspace.logoUrl}
                alt="Logo preview"
                style={{ maxHeight: 40, maxWidth: 200 }}
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            </div>
          )}
        </div>
      </div>

      <StepFooter onBack={onBack} onNext={onNext} saving={saving} />
    </StepPanel>
  )
}
