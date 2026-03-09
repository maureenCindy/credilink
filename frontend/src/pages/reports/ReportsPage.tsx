import { useState } from 'react'
import { useReportTypes, useGenerateReport } from '@/hooks/useReports'
import { FileSpreadsheet, FileText, Download, Loader2 } from 'lucide-react'

const FORMAT_LABELS: Record<string, { label: string; icon: typeof FileText }> = {
  CSV: { label: 'CSV', icon: FileText },
  XLSX: { label: 'Excel', icon: FileSpreadsheet },
  PDF: { label: 'PDF', icon: FileText },
}

export default function ReportsPage() {
  const { data, isLoading } = useReportTypes()
  const generateReport = useGenerateReport()
  const [selectedType, setSelectedType] = useState('')
  const [selectedFormat, setSelectedFormat] = useState('')

  const reportTypes = data?.data?.reportTypes ?? []
  const allowedFormats = data?.data?.allowedFormats ?? []

  function handleGenerate() {
    if (!selectedType || !selectedFormat) return
    generateReport.mutate({ type: selectedType, format: selectedFormat })
  }

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Generate and download reports for your portfolio</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading report options...</p>
          </div>
        ) : (
          <>
            {/* Report Type Selection */}
            <div>
              <h2 className="text-sm font-semibold">Select Report Type</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {reportTypes.map((rt) => (
                  <button
                    key={rt.type}
                    onClick={() => setSelectedType(rt.type)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      selectedType === rt.type
                        ? 'border-primary bg-primary/5'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <p className="text-sm font-medium">{rt.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{rt.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Format Selection */}
            {selectedType && (
              <div>
                <h2 className="text-sm font-semibold">Select Format</h2>
                <div className="mt-3 flex gap-3">
                  {allowedFormats.map((fmt) => {
                    const info = FORMAT_LABELS[fmt]
                    return (
                      <button
                        key={fmt}
                        onClick={() => setSelectedFormat(fmt)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                          selectedFormat === fmt
                            ? 'border-primary bg-primary/5'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        {info && <info.icon className="h-4 w-4" />}
                        {info?.label ?? fmt}
                      </button>
                    )
                  })}
                </div>
                {allowedFormats.length < 3 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Upgrade your plan to unlock additional export formats (Excel, PDF).
                  </p>
                )}
              </div>
            )}

            {/* Generate Button */}
            {selectedType && selectedFormat && (
              <div className="flex items-center gap-4">
                <button
                  onClick={handleGenerate}
                  disabled={generateReport.isPending}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {generateReport.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Generate & Download
                </button>
                <span className="text-sm text-muted-foreground">
                  {reportTypes.find((r) => r.type === selectedType)?.label} as {FORMAT_LABELS[selectedFormat]?.label ?? selectedFormat}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
