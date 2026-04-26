import { Fragment, useState } from 'react'
import { toast } from 'sonner'
import { Download } from 'lucide-react'
import apiClient from '@/api/client'
import { useAuditLogs } from '@/hooks/useAuditLogs'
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

function todayStr() { return new Date().toISOString().slice(0, 10) }
function monthsAgoStr(n: number) {
  const d = new Date()
  d.setMonth(d.getMonth() - n)
  return d.toISOString().slice(0, 10)
}

export function AuditLogReportTab() {
  const [page, setPage] = useState(0)
  const [entityType, setEntityType] = useState('')
  const [action, setAction] = useState('')
  const [dateFrom, setDateFrom] = useState(monthsAgoStr(1))
  const [dateTo, setDateTo] = useState(todayStr())
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const validDateRange = !!dateFrom && !!dateTo && dateFrom <= dateTo

  const { data, isLoading, isError } = useAuditLogs({
    page,
    size: 20,
    entityType: entityType || undefined,
    action: action || undefined,
    dateFrom: validDateRange ? dateFrom : undefined,
    dateTo: validDateRange ? dateTo : undefined,
  })

  const logs = data?.data ?? []
  const pagination = data?.pagination

  async function handleExport() {
    setExporting(true)
    try {
      const params = new URLSearchParams()
      if (entityType) params.set('entityType', entityType)
      if (action) params.set('action', action)
      if (validDateRange) {
        params.set('dateFrom', dateFrom)
        params.set('dateTo', dateTo)
      }
      const url = `/audit-logs/export.csv${params.toString() ? `?${params.toString()}` : ''}`
      const res = await apiClient.get<Blob>(url, { responseType: 'blob' })
      const cd = res.headers['content-disposition']
      const fileName = cd?.split('filename=')[1]?.replace(/"/g, '') ?? `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(blobUrl)
      toast.success('Audit log exported')
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to export audit log')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Audit Log</h2>
          <p className="text-xs text-muted-foreground">All system activity and changes for this tenant.</p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting || logs.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">Entity</label>
          <select
            value={entityType}
            onChange={(e) => { setEntityType(e.target.value); setPage(0) }}
            className="block rounded-md border bg-background px-3 py-2 text-sm"
          >
            {ENTITY_TYPES.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">Action</label>
          <select
            value={action}
            onChange={(e) => { setAction(e.target.value); setPage(0) }}
            className="block rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="">All Actions</option>
            {ACTIONS.filter(Boolean).map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">From</label>
          <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(e) => { setDateFrom(e.target.value); setPage(0) }}
            className="block rounded-md border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">To</label>
          <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            max={todayStr()}
            onChange={(e) => { setDateTo(e.target.value); setPage(0) }}
            className="block rounded-md border bg-background px-3 py-2 text-sm"
          />
        </div>

        {(entityType || action || dateFrom !== monthsAgoStr(1) || dateTo !== todayStr()) && (
          <button
            onClick={() => {
              setEntityType('')
              setAction('')
              setDateFrom(monthsAgoStr(1))
              setDateTo(todayStr())
              setPage(0)
            }}
            className="self-end rounded-md border bg-background px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
          >
            Clear filters
          </button>
        )}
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
                    onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setExpandedId(expandedId === entry.id ? null : entry.id)
                      }
                    }}
                  >
                    <td className="whitespace-nowrap px-4 py-3">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{entry.userEmail ?? entry.userId}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">{entry.entityType}</td>
                    <td className="px-4 py-3 text-muted-foreground">{entry.description}</td>
                  </tr>
                  {expandedId === entry.id && (entry.beforeState || entry.afterState) && (
                    <tr key={`${entry.id}-detail`}>
                      <td colSpan={5} className="bg-muted/20 px-4 py-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          {entry.beforeState && (
                            <div>
                              <p className="mb-2 text-xs font-medium text-muted-foreground">Before</p>
                              <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs">{formatJson(entry.beforeState)}</pre>
                            </div>
                          )}
                          {entry.afterState && (
                            <div>
                              <p className="mb-2 text-xs font-medium text-muted-foreground">After</p>
                              <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs">{formatJson(entry.afterState)}</pre>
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
