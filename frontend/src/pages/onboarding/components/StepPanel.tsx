import type { ReactNode } from 'react'

interface Props {
  active: boolean
  children: ReactNode
}

export default function StepPanel({ active, children }: Props) {
  return (
    <div className={`ob-step-panel ${active ? 'active' : ''}`}>
      {children}
    </div>
  )
}

interface FooterProps {
  onBack?: () => void
  onSkip?: () => void
  onNext: () => void
  nextLabel?: string
  nextVariant?: 'primary' | 'emerald'
  nextSize?: 'lg' | ''
  showBack?: boolean
  saving?: boolean
}

export function StepFooter({
  onBack,
  onSkip,
  onNext,
  nextLabel = 'Save & Continue \u2192',
  nextVariant = 'primary',
  nextSize = '',
  showBack = true,
  saving = false,
}: FooterProps) {
  return (
    <div className="ob-panel-footer">
      <div className="ob-panel-footer-left">
        {showBack && onBack && (
          <button className="ob-btn ob-btn-outline" onClick={onBack} disabled={saving}>&larr; Back</button>
        )}
        {onSkip && (
          <button className="ob-btn ob-btn-ghost" onClick={onSkip} disabled={saving}>Skip for now</button>
        )}
      </div>
      <div className="ob-panel-footer-right">
        <button
          className={`ob-btn ob-btn-${nextVariant} ${nextSize ? `ob-btn-${nextSize}` : ''}`}
          onClick={onNext}
          disabled={saving}
        >
          {saving ? 'Saving…' : nextLabel}
        </button>
      </div>
    </div>
  )
}
