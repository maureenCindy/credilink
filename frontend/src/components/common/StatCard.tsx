import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: React.ReactNode
  icon: LucideIcon
  color?: string
  bg?: string
  subtitle?: string
  onClick?: () => void
}

export function StatCard({ label, value, icon: Icon, color = 'text-foreground', bg = 'bg-primary/10', subtitle, onClick }: StatCardProps) {
  return (
    <div
      onClick={onClick}
      className={`rounded-lg border bg-card p-4 shadow-sm transition-colors ${onClick ? 'cursor-pointer hover:bg-muted/30' : ''}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${bg}`}>
          <Icon className={`h-4 w-4 ${color}`} />
        </div>
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

/** Pre-defined color combos that work in both light & dark mode */
export const STAT_COLORS = {
  emerald: { color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
  amber:   { color: 'text-amber-600 dark:text-amber-400',     bg: 'bg-amber-500/10' },
  red:     { color: 'text-red-600 dark:text-red-400',         bg: 'bg-red-500/10' },
  blue:    { color: 'text-blue-600 dark:text-blue-400',       bg: 'bg-blue-500/10' },
  orange:  { color: 'text-orange-600 dark:text-orange-400',   bg: 'bg-orange-500/10' },
  slate:   { color: 'text-slate-500 dark:text-slate-400',     bg: 'bg-slate-500/10' },
  gray:    { color: 'text-gray-500 dark:text-gray-400',       bg: 'bg-gray-500/10' },
  yellow:  { color: 'text-yellow-600 dark:text-yellow-400',   bg: 'bg-yellow-500/10' },
  primary: { color: 'text-primary',                            bg: 'bg-primary/10' },
} as const
