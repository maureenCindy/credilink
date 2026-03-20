import { useState, useCallback } from 'react'
import { useOnboardingStore } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'
import { ShieldCheck, X, UserPlus } from 'lucide-react'

const AVATAR_COLORS = ['#1A4FBB', '#0F7A52', '#f59e0b', '#0f2347', '#7c3aed']

function getInitials(name: string, email: string): string {
  const source = name || email
  return source
    .split(/[\s@]/)
    .map((w) => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase()
}

function getAvatarColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  onSkip: () => void
  saving?: boolean
}

export default function InviteStaffStep({ active, onNext, onBack, onSkip, saving }: Props) {
  const { invitees, staffGroups, addInvitee, removeInvitee } = useOnboardingStore()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [group, setGroup] = useState(staffGroups[0]?.name || 'Loan Officer')

  const handleAdd = useCallback(() => {
    if (!email.trim()) return
    addInvitee({
      id: crypto.randomUUID(),
      email: email.trim(),
      fullName: fullName.trim(),
      group,
    })
    setEmail('')
    setFullName('')
  }, [email, fullName, group, addInvitee])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAdd()
    }
  }, [handleAdd])

  return (
    <StepPanel active={active}>
      <div className="ob-panel-body">
        <div className="ob-panel-eyebrow">Step 4 of 4 &middot; Optional</div>
        <div className="ob-panel-title">Invite your team</div>
        <div className="ob-panel-desc">
          Add staff members to your workspace. They'll receive an email invitation with a
          secure sign-in link. You can always invite more people from Settings.
        </div>

        <div className="ob-info-box">
          <ShieldCheck size={16} style={{ flexShrink: 0, color: 'var(--ob-blue-600)' }} />
          <span>Staff will only see data allowed by their permission group. You configured these in the previous step.</span>
        </div>

        <div className="ob-info-box" style={{ background: 'var(--ob-amber-50, rgba(245,158,11,0.06))', borderColor: 'var(--ob-amber-200, rgba(245,158,11,0.2))' }}>
          <span style={{ fontSize: 14, flexShrink: 0 }}>&#9432;</span>
          <span>Invitations require email (SMTP) to be configured in <strong>Settings</strong>. You can skip this step and invite staff later from <strong>Settings &gt; Staff</strong>.</span>
        </div>

        <div className="ob-invite-form-card">
          <div className="ob-section-title" style={{ marginBottom: 16 }}>Add a team member</div>
          <div className="ob-invite-row" onKeyDown={handleKeyDown}>
            <div className="ob-form-group">
              <label className="ob-form-label">Email Address</label>
              <input
                className="ob-form-input"
                type="email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="ob-form-group">
              <label className="ob-form-label">Full Name</label>
              <input
                className="ob-form-input"
                type="text"
                placeholder="Lisa Karimi"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="ob-form-group">
              <label className="ob-form-label">Permission Group</label>
              <select
                className="ob-form-select"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                {staffGroups.map((g) => (
                  <option key={g.name} value={g.name}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>
          <button className="ob-btn ob-btn-primary ob-btn-sm" onClick={handleAdd} style={{ marginTop: 12 }}>
            <UserPlus size={14} /> Add to invite list
          </button>
        </div>

        {invitees.length > 0 && (
          <div className="ob-invitee-list">
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ob-text-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              To be invited ({invitees.length})
            </div>
            {invitees.map((inv) => (
              <div key={inv.id} className="ob-invitee-item">
                <div className="ob-invitee-avatar" style={{ background: getAvatarColor(inv.email) }}>
                  {getInitials(inv.fullName, inv.email)}
                </div>
                <div className="ob-invitee-info">
                  <div className="ob-invitee-email">{inv.email}</div>
                  <div className="ob-invitee-role">{inv.group}</div>
                </div>
                <span className={`ob-badge ${inv.group === 'Finance' ? 'ob-badge-amber' : 'ob-badge-slate'}`}>
                  {inv.group}
                </span>
                <button className="ob-invitee-remove" onClick={() => removeInvitee(inv.id)}><X size={14} /></button>
              </div>
            ))}
          </div>
        )}

        <div className="ob-divider" />
        <div style={{ color: 'var(--ob-text-muted)', fontSize: '12.5px', fontWeight: 300, lineHeight: 1.7 }}>
          Staff receive a welcome email prompting them to sign in via OTP. They won't have
          access until sign-in is complete.
        </div>
      </div>

      <StepFooter
        onBack={onBack}
        onSkip={onSkip}
        onNext={onNext}
        nextLabel={invitees.length > 0 ? 'Send Invites & Finish \u2192' : 'Finish \u2192'}
        nextVariant={invitees.length > 0 ? 'emerald' : 'primary'}
        saving={saving}
      />
    </StepPanel>
  )
}
