package com.credilink.service

import com.credilink.exception.BadRequestException
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.Paths
import java.util.UUID

@Service
class FileStorageService(
    @Value("\${app.file-storage.path:./uploads}") private val storagePath: String
) {
    private val allowedMimeTypes = setOf(
        "image/jpeg", "image/png", "image/gif",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    private val maxFileSize = 10 * 1024 * 1024L // 10MB

    fun store(file: MultipartFile, tenantId: UUID, subDir: String): String {
        if (file.isEmpty) throw BadRequestException("File is empty")
        if (file.size > maxFileSize) throw BadRequestException("File exceeds 10MB limit")

        val mimeType = file.contentType ?: throw BadRequestException("Unknown file type")
        if (!allowedMimeTypes.contains(mimeType)) {
            throw BadRequestException("File type not allowed: $mimeType")
        }

        val dir = Paths.get(storagePath, tenantId.toString(), subDir).toAbsolutePath()
        Files.createDirectories(dir)

        val fileName = "${UUID.randomUUID()}_${file.originalFilename}"
        val filePath = dir.resolve(fileName)
        file.transferTo(filePath.toFile())

        return filePath.toString()
    }

    fun storeBytes(bytes: ByteArray, tenantId: UUID, subDir: String, originalFilename: String): String {
        val dir = Paths.get(storagePath, tenantId.toString(), subDir).toAbsolutePath()
        Files.createDirectories(dir)

        val fileName = "${UUID.randomUUID()}_$originalFilename"
        val filePath = dir.resolve(fileName)
        Files.write(filePath, bytes)

        return filePath.toString()
    }

    fun load(filePath: String): Path {
        val path = Paths.get(filePath)
        if (!Files.exists(path)) throw BadRequestException("File not found")
        return path
    }

    fun delete(filePath: String) {
        val path = Paths.get(filePath)
        if (Files.exists(path)) {
            Files.delete(path)
        }
    }
}
