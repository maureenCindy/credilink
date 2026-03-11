import type { ReactNode } from 'react'
import { Mail, MessageSquare, BellRing } from 'lucide-react'
import { useOnboardingStore } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'

const CURRENCIES = [
  { code: 'USD', label: 'US Dollar' },
  { code: 'ZAR', label: 'Rand' },
  { code: 'GBP', label: 'Pound' },
  { code: 'EUR', label: 'Euro' },
  { code: 'ZWG', label: 'ZW Gold' },
]

const CHANNELS: { value: 'email' | 'sms' | 'both'; icon: ReactNode; label: string; sub: string }[] = [
  { value: 'email', icon: <Mail size={18} />, label: 'Email', sub: 'All notifications' },
  { value: 'sms', icon: <MessageSquare size={18} />, label: 'SMS', sub: 'Text messages only' },
  { value: 'both', icon: <BellRing size={18} />, label: 'Both', sub: 'Email and SMS' },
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
          {CHANNELS.map((ch) => (
            <div
              key={ch.value}
              className={`ob-channel-opt ${workspace.notificationChannel === ch.value ? 'selected' : ''}`}
              onClick={() => setWorkspace({ notificationChannel: ch.value })}
            >
              <span className="ob-channel-opt-icon">{ch.icon}</span>
              <div>
                <div className="ob-channel-opt-label">{ch.label}</div>
                <div className="ob-channel-opt-sub">{ch.sub}</div>
              </div>
            </div>
          ))}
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
      </div>

      <StepFooter onBack={onBack} onNext={onNext} saving={saving} />
    </StepPanel>
  )
}
