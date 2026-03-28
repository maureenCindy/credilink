import { useState } from 'react'
import { X, Users, Palette, FileText, Shield, Plus, Copy, Trash2 } from 'lucide-react'
import { useActivePortfolio } from '@/stores/portfolio.store'

interface PortfolioSettingsDrawerProps {
  isOpen: boolean
  onClose: () => void
}

// Tabs for the settings drawer
type SettingsTab = 'members' | 'roles' | 'branding' | 'agreement'

const TABS: { key: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { key: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
  { key: 'roles', label: 'Roles', icon: <Shield className="h-4 w-4" /> },
  { key: 'branding', label: 'Branding', icon: <Palette className="h-4 w-4" /> },
  { key: 'agreement', label: 'Agreement', icon: <FileText className="h-4 w-4" /> },
]

export function PortfolioSettingsDrawer({ isOpen, onClose }: PortfolioSettingsDrawerProps) {
  const portfolio = useActivePortfolio()
  const [activeTab, setActiveTab] = useState<SettingsTab>('members')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('FINANCE')

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col bg-card border-r border-border shadow-xl animate-in slide-in-from-left duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Portfolio Settings</h2>
            <p className="text-xs text-muted-foreground">{portfolio?.name || 'No portfolio selected'}</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-border px-2">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">

          {/* Members Tab */}
          {activeTab === 'members' && (
            <div className="space-y-5">
              {/* Invite form */}
              <div className="rounded-lg border border-border bg-background p-4 space-y-3">
                <h3 className="text-sm font-medium text-foreground">Invite a team member</h3>
                <div>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="FINANCE">Finance</option>
                    <option value="LOAN_OFFICER">Loan Officer</option>
                    <option value="AUDITOR">Auditor</option>
                    <option value="VIEWER">Viewer</option>
                    <option value="LENDER">Lender</option>
                  </select>
                  <button
                    disabled={!inviteEmail.includes('@')}
                    className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Invite
                  </button>
                </div>
              </div>

              {/* Current members (placeholder) */}
              <div>
                <h3 className="mb-2 text-sm font-medium text-foreground">Current members</h3>
                <div className="rounded-lg border border-border divide-y divide-border">
                  <MemberRow name="You" email="(owner)" role="Admin" isOwner />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Invite team members to collaborate on this portfolio.
                </p>
              </div>
            </div>
          )}

          {/* Roles Tab */}
          {activeTab === 'roles' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                System roles are pre-configured. Custom roles available on Enterprise plan.
              </p>
              <div className="space-y-2">
                {[
                  { name: 'Admin', desc: 'Full control: settings, members, all data', system: true },
                  { name: 'Finance', desc: 'Payments, reports, exports', system: true },
                  { name: 'Loan Officer', desc: 'Loans, lenders, tasks', system: true },
                  { name: 'Auditor', desc: 'Read-only: all data, audit trail', system: true },
                  { name: 'Viewer', desc: 'Read-only: dashboard, loans', system: true },
                ].map((role) => (
                  <div key={role.name} className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{role.name}</p>
                      <p className="text-xs text-muted-foreground">{role.desc}</p>
                    </div>
                    {role.system && <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">System</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Branding Tab */}
          {activeTab === 'branding' && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Portfolio name</label>
                <input
                  type="text"
                  defaultValue={portfolio?.name || ''}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Brand color</label>
                <div className="flex gap-2">
                  {['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#18181b'].map((c) => (
                    <button key={c} className="h-8 w-8 rounded-full border-2 border-border hover:scale-110 transition-transform" style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Logo</label>
                <div className="flex h-20 items-center justify-center rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground hover:border-primary cursor-pointer">
                  Click to upload logo
                </div>
              </div>
              <button className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                Save Changes
              </button>
            </div>
          )}

          {/* Agreement Tab */}
          {activeTab === 'agreement' && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Agreement mode</label>
                <select className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary">
                  <option value="NONE">No agreement required</option>
                  <option value="UPLOAD">Upload signed agreement</option>
                  <option value="TEMPLATE">Generate from template</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Agreement template</label>
                <div className="flex h-20 items-center justify-center rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground hover:border-primary cursor-pointer">
                  Upload DOCX template
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Use placeholders like {'{{LENDER_NAME}}'}, {'{{LOAN_AMOUNT}}'} in your template.
                </p>
              </div>
              <button className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                Save Changes
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-5 py-3 flex justify-between">
          <button className="flex items-center gap-1.5 text-xs text-red-600 hover:underline">
            <Trash2 className="h-3.5 w-3.5" />
            Delete portfolio
          </button>
          <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:underline">
            <Copy className="h-3.5 w-3.5" />
            Clone portfolio
          </button>
        </div>
      </div>
    </>
  )
}

function MemberRow({ name, email, role, isOwner }: { name: string; email: string; role: string; isOwner?: boolean }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
          {name[0].toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{name}</p>
          <p className="text-xs text-muted-foreground">{email}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">{role}</span>
        {isOwner && <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Owner</span>}
      </div>
    </div>
  )
}
