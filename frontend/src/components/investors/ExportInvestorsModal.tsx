import { useState } from 'react'
import { X, FileSpreadsheet, FileText } from 'lucide-react'
import { useAllowedSections, useExportInvestors } from '@/hooks/useImportExport'
import type { DataSection, ExportFormat } from '@/types/import-export.types'

interface ExportInvestorsModalProps {
  onClose: () => void
  filters?: {
    status?: string
    search?: string
    nationality?: string
  }
}

export function ExportInvestorsModal({ onClose, filters }: ExportInvestorsModalProps) {
  const { data: sections, isLoading } = useAllowedSections()
  const exportMutation = useExportInvestors()
  const [selectedSections, setSelectedSections] = useState<Set<DataSection>>(new Set())
  const [format, setFormat] = useState<ExportFormat>('CSV')
  const [initialized, setInitialized] = useState(false)

  // Pre-select all sections on load
  if (sections && !initialized) {
    setSelectedSections(new Set(sections.map((s) => s.key)))
    setInitialized(true)
  }

  function toggleSection(key: DataSection) {
    setSelectedSections((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function handleExport() {
    if (selectedSections.size === 0) return
    exportMutation.mutate(
      {
        sections: Array.from(selectedSections),
        format,
        filters: filters
          ? {
              status: filters.status || undefined,
              search: filters.search || undefined,
              nationality: filters.nationality || undefined,
            }
          : undefined,
      },
      { onSuccess: () => onClose() }
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">Export Investors</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Data Sections */}
          <div className="space-y-3">
            <label className="text-sm font-medium">Select data to export</label>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading available sections...</p>
            ) : (
              <div className="space-y-2">
                {sections?.map((section) => (
                  <label
                    key={section.key}
                    className="flex items-start gap-3 rounded-md border px-4 py-3 hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSections.has(section.key)}
                      onChange={() => toggleSection(section.key)}
                      className="mt-0.5 h-4 w-4 rounded border-input"
                    />
                    <div>
                      <p className="text-sm font-medium">{section.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {section.fields.map((f) => f.header).join(', ')}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Format */}
          <div className="space-y-3">
            <label className="text-sm font-medium">Export format</label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setFormat('CSV')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-3 text-sm font-medium transition-colors ${
                  format === 'CSV'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'hover:bg-muted'
                }`}
              >
                <FileText className="h-4 w-4" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => setFormat('XLSX')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-3 text-sm font-medium transition-colors ${
                  format === 'XLSX'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'hover:bg-muted'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Excel (XLSX)
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={selectedSections.size === 0 || exportMutation.isPending}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {exportMutation.isPending ? 'Exporting...' : 'Export'}
          </button>
        </div>
      </div>
    </div>
  )
}
