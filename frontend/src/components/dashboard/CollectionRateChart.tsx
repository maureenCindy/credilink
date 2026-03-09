import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'

interface CollectionRateChartProps {
  collectionRate: number
}

export function CollectionRateChart({ collectionRate }: CollectionRateChartProps) {
  const rate = Math.min(100, Math.max(0, collectionRate))
  const data = [
    { name: 'Collected', value: rate },
    { name: 'Remaining', value: 100 - rate },
  ]

  const COLORS = ['#0D4F5C', '#B8972E']

  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="text-sm font-medium text-muted-foreground">
        Collection Rate
      </h3>
      <div className="mt-3 flex items-center gap-4">
        <div className="h-24 w-24">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={28}
                outerRadius={40}
                startAngle={90}
                endAngle={-270}
                dataKey="value"
                strokeWidth={0}
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div>
          <p className="text-3xl font-bold tracking-tight">{rate.toFixed(1)}%</p>
          <p className="mt-1 text-sm text-muted-foreground">of expected payments</p>
        </div>
      </div>
    </div>
  )
}
