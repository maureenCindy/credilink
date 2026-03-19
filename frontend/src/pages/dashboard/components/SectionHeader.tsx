import { InfoTip } from './InfoTip'
import { SECTION_SUBTITLE } from './dashboard-constants'

export function SectionHeader({ label }: { label: string }) {
  const subtitle = SECTION_SUBTITLE[label]
  return (
    <div className="mb-2.5">
      <p className="flex items-center text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        {label}
        <InfoTip label={label} />
      </p>
      {subtitle && (
        <p className="mt-0.5 text-[11px] text-muted-foreground/70">{subtitle}</p>
      )}
    </div>
  )
}
