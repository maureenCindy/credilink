interface TableSkeletonProps {
  columns: number
  rows?: number
  /** When true, wraps rows in a full table with rounded border. When false, renders bare <tr> elements for use inside an existing <tbody>. */
  standalone?: boolean
}

function SkeletonRows({ columns, rows = 8 }: { columns: number; rows: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx} className="border-b last:border-0">
          {Array.from({ length: columns }).map((_, colIdx) => (
            <td key={colIdx} className="px-4 py-3">
              <div
                className="h-3.5 rounded bg-muted animate-pulse"
                style={{ width: `${50 + Math.random() * 40}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export function TableSkeleton({ columns, rows = 8, standalone = false }: TableSkeletonProps) {
  if (!standalone) {
    return <SkeletonRows columns={columns} rows={rows} />
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <tbody>
          <SkeletonRows columns={columns} rows={rows} />
        </tbody>
      </table>
    </div>
  )
}
