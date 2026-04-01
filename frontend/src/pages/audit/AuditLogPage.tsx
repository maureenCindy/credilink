import { Fragment, useState } from 'react'
import { useAuditLogs } from '@/hooks/useAuditLogs'
import { PageHeader } from '@/components/common/PageHeader'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { formatDateTime } from '@/lib/date'

const formatJson = (value: string | null | undefined): string => {
  if (!value) return ''
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

const ENTITY_TYPES = [
  { value: '', label: 'All Entity Types' },
  { value: 'Loan', label: 'Loan' },
  { value: 'Lender', label: 'Lender' },
  { value: 'Payment', label: 'Payment' },
  { value: 'Task', label: 'Task' },
  { value: 'Report', label: 'Report' },
  { value: 'ReportJob', label: 'Report Job' },
  { value: 'Portfolio', label: 'Portfolio' },
  { value: 'Tenant', label: 'Tenant' },
  { value: 'ExchangeRate', label: 'Exchange Rate' },
  { value: 'NextOfKin', label: 'Next of Kin' },
  { value: 'User', label: 'User' },
] as const
const ACTIONS = [
  '', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT',
  'APPROVE', 'REJECT', 'EXPORT', 'IMPORT', 'VIEW',
  'REASSIGN', 'STATUS_CHANGE', 'CLAIM', 'TIER_UPGRADE',
] as const

export default function AuditLogPage() {
  const [page, setPage] = useState(0)
  const [entityType, setEntityType] = useState('')
  const [action, setAction] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const { data, isLoading, isError } = useAuditLogs({
    page,
    size: 20,
    entityType: entityType || undefined,
    action: action || undefined,
  })

  const logs = data?.data ?? []
  const pagination = data?.pagination

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="View all system activity and changes"
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value)
            setPage(0)
          }}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        >
          {ENTITY_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>

        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value)
            setPage(0)
          }}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="">All Actions</option>
          {ACTIONS.filter(Boolean).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load audit logs.
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          No audit log entries found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Date</th>
                <th className="px-4 py-3 text-left font-medium">User</th>
                <th className="px-4 py-3 text-left font-medium">Action</th>
                <th className="px-4 py-3 text-left font-medium">Entity Type</th>
                <th className="px-4 py-3 text-left font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((entry) => (
                <Fragment key={entry.id}>
                  <tr
                    className="cursor-pointer hover:bg-muted/30"
                    tabIndex={0}
                    role="button"
                    onClick={() =>
                      setExpandedId(expandedId === entry.id ? null : entry.id)
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setExpandedId(expandedId === entry.id ? null : entry.id)
                      }
                    }}
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{entry.userEmail ?? entry.userId}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">{entry.entityType}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {entry.description}
                    </td>
                  </tr>
                  {expandedId === entry.id &&
                    (entry.beforeState || entry.afterState) && (
                      <tr key={`${entry.id}-detail`}>
                        <td colSpan={5} className="bg-muted/20 px-4 py-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            {entry.beforeState && (
                              <div>
                                <p className="mb-2 text-xs font-medium text-muted-foreground">
                                  Before
                                </p>
                                <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs">
                                  {formatJson(entry.beforeState)}
                                </pre>
                              </div>
                            )}
                            {entry.afterState && (
                              <div>
                                <p className="mb-2 text-xs font-medium text-muted-foreground">
                                  After
                                </p>
                                <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs">
                                  {formatJson(entry.afterState)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} entries)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={pagination.isFirst}
              className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={pagination.isLast}
              className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
