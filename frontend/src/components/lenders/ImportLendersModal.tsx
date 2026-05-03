import { useState, useRef } from 'react'
import { X, Upload, Download, FileText, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { useDownloadTemplate, useImportLenders } from '@/hooks/useImportExport'
import { checkFileSize, MAX_BULK_IMPORT_BYTES } from '@/lib/uploadLimits'
import type { ExportFormat, ImportResult } from '@/types/import-export.types'

interface ImportLendersModalProps {
  onClose: () => void
}

export function ImportLendersModal({ onClose }: ImportLendersModalProps) {
  const templateMutation = useDownloadTemplate()
  const importMutation = useImportLenders()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file && checkFileSize(file, MAX_BULK_IMPORT_BYTES)) {
      setSelectedFile(file)
      setResult(null)
    }
  }

  function handleUpload() {
    if (!selectedFile) return
    importMutation.mutate(selectedFile, {
      onSuccess: (data) => {
        setResult(data)
        setSelectedFile(null)
      },
    })
  }

  function handleDownloadTemplate(format: ExportFormat) {
    templateMutation.mutate(format)
  }

  const hasErrors = result && result.errorCount > 0
  const isSuccess = result && result.errorCount === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">Import Lenders</h2>
          <button onClick={onClose} disabled={importMutation.isPending} className="rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Step 1: Download Template */}
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">1. Download template</p>
              <p className="text-xs text-muted-foreground">
                The template includes only the fields you're allowed to import.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleDownloadTemplate('CSV')}
                disabled={templateMutation.isPending}
                className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                CSV Template
              </button>
              <button
                onClick={() => handleDownloadTemplate('XLSX')}
                disabled={templateMutation.isPending}
                className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Excel Template
              </button>
            </div>
          </div>

          {/* Step 2: Upload File */}
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">2. Upload filled file</p>
              <p className="text-xs text-muted-foreground">
                Accepted formats: .csv, .xlsx
              </p>
            </div>
            <div
              onClick={() => !importMutation.isPending && fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed py-8 transition-colors ${
                importMutation.isPending
                  ? 'pointer-events-none opacity-60'
                  : 'hover:border-primary hover:bg-muted/30'
              }`}
            >
              {importMutation.isPending ? (
                <>
                  <Loader2 className="mb-2 h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm font-medium text-primary">Importing...</p>
                </>
              ) : selectedFile ? (
                <>
                  <Upload className="mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">{selectedFile.name}</p>
                </>
              ) : (
                <>
                  <Upload className="mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to select a file</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Result */}
          {result && (
            <div className="space-y-3">
              <div
                className={`flex items-center gap-2 rounded-md border p-4 ${
                  isSuccess
                    ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
                    : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                )}
                <div className="text-sm">
                  <p className="font-medium">
                    {result.successCount} of {result.totalRows} imported
                  </p>
                  {hasErrors && (
                    <p className="text-muted-foreground">{result.errorCount} row(s) had errors</p>
                  )}
                </div>
              </div>

              {hasErrors && result.errors.length > 0 && (
                <div className="max-h-48 overflow-auto rounded-md border">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-3 py-2 text-left font-medium">Row</th>
                        <th className="px-3 py-2 text-left font-medium">Field</th>
                        <th className="px-3 py-2 text-left font-medium">Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.errors.map((err, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="px-3 py-2">{err.row}</td>
                          <td className="px-3 py-2">{err.field || '-'}</td>
                          <td className="px-3 py-2">{err.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            onClick={onClose}
            disabled={importMutation.isPending}
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            {result ? 'Close' : 'Cancel'}
          </button>
          {!result && (
            <button
              onClick={handleUpload}
              disabled={!selectedFile || importMutation.isPending}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {importMutation.isPending ? 'Importing...' : 'Upload & Import'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
