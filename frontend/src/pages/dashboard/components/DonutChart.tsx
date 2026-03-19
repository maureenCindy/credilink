export function DonutChart({ segments, size = 180 }: { segments: { amount: number; color: string }[]; size?: number }) {
  const total = segments.reduce((s, seg) => s + seg.amount, 0)
  if (total === 0) return <div style={{ width: size, height: size }} className="flex items-center justify-center text-sm text-muted-foreground">No data</div>

  const r = size / 2
  const strokeWidth = size * 0.15
  const radius = r - strokeWidth / 2
  const circumference = 2 * Math.PI * radius
  let offset = circumference * 0.25

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {segments.map((seg, i) => {
        const pct = seg.amount / total
        const dashLength = pct * circumference
        const dashArray = `${dashLength} ${circumference - dashLength}`
        const el = (
          <circle
            key={i}
            cx={r}
            cy={r}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
            strokeDashoffset={offset}
            strokeLinecap="butt"
          />
        )
        offset -= dashLength
        return el
      })}
    </svg>
  )
}
