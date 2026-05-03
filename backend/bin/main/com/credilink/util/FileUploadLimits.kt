package com.credilink.util

import com.credilink.exception.BadRequestException
import org.springframework.web.multipart.MultipartFile

/**
 * Centralised file-size cap for user uploads. Mirrors the public-facing UI hint
 * ("up to 10 MB") and matches the framework limit configured in `application.yml`'s
 * `spring.servlet.multipart.max-file-size`.
 *
 * Two layers protect us:
 *   1. Spring's multipart filter rejects oversized requests before any controller runs
 *      (returns 413 — generic, framework-styled). Acts as a backstop for memory safety.
 *   2. This service-level helper produces a friendly error in our normal exception flow
 *      so users see "File is too large (12.3 MB). Maximum allowed is 10 MB." instead of
 *      the framework's MultipartException.
 *
 * Different upload kinds (CSV imports vs document attachments vs profile pictures) may
 * eventually want different caps — the helper takes a custom limit so the call site can
 * override when justified.
 */
const val MAX_DOCUMENT_BYTES: Long = 10L * 1024 * 1024 // 10 MB

/** Bulk imports (CSV) get a higher ceiling — text is denser than binaries and a 10 MB CSV
 *  is plenty for thousands of rows. */
const val MAX_BULK_IMPORT_BYTES: Long = 20L * 1024 * 1024 // 20 MB

/**
 * Reject empty or oversized uploads with a friendly [BadRequestException]. Should be the
 * first thing called in any service method that accepts a [MultipartFile].
 */
fun assertFileWithinSizeLimit(file: MultipartFile, maxBytes: Long = MAX_DOCUMENT_BYTES) {
    if (file.isEmpty) {
        throw BadRequestException("File is empty.")
    }
    if (file.size > maxBytes) {
        val limitMb = maxBytes / (1024 * 1024)
        val actualMb = "%.1f".format(file.size.toDouble() / (1024 * 1024))
        throw BadRequestException("File is too large (${actualMb} MB). Maximum allowed is ${limitMb} MB.")
    }
}
