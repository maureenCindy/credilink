/**
 * Client-side upload size limits. Mirror the server's caps in
 * `backend/src/main/kotlin/com/credilink/util/FileUploadLimits.kt`.
 *
 * The server is authoritative — never trust the client. These constants exist so we can
 * reject obviously-too-large files in the browser and toast a friendly message instead of
 * waiting for the round-trip to fail.
 */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024 // 10 MB

/** Bulk imports (CSV/XLSX) get a higher ceiling. */
export const MAX_BULK_IMPORT_BYTES = 20 * 1024 * 1024 // 20 MB

import { toast } from 'sonner'

/**
 * Validate a single file against the given byte cap. Returns `true` when the file is OK to
 * upload, `false` after toasting an error. Use as: `if (!checkFileSize(file)) return`.
 */
export function checkFileSize(file: File, maxBytes: number = MAX_DOCUMENT_BYTES): boolean {
  if (file.size > maxBytes) {
    const limitMb = maxBytes / (1024 * 1024)
    const actualMb = (file.size / (1024 * 1024)).toFixed(1)
    toast.error(`${file.name} is ${actualMb} MB — exceeds the ${limitMb} MB limit`)
    return false
  }
  return true
}
