package com.credilink.service

import com.credilink.exception.BadRequestException
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.ByteArrayResource
import org.springframework.core.io.Resource
import org.springframework.stereotype.Service
import org.springframework.web.multipart.MultipartFile
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider
import software.amazon.awssdk.core.sync.RequestBody
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest
import software.amazon.awssdk.services.s3.model.GetObjectRequest
import software.amazon.awssdk.services.s3.model.PutObjectRequest
import java.net.URI
import java.util.UUID

@Service
class FileStorageService(
    @Value("\${app.r2.access-key-id:}") private val accessKeyId: String,
    @Value("\${app.r2.secret-access-key:}") private val secretAccessKey: String,
    @Value("\${app.r2.endpoint:}") private val endpoint: String,
    @Value("\${app.r2.bucket:}") private val bucket: String
) {
    private val log = LoggerFactory.getLogger(javaClass)

    private val allowedMimeTypes = setOf(
        "image/jpeg", "image/png", "image/gif",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    private val maxFileSize = 10 * 1024 * 1024L // 10MB

    private val s3: S3Client by lazy {
        if (endpoint.isBlank()) throw IllegalStateException("R2_ENDPOINT is not configured — set app.r2.endpoint or R2_ENDPOINT env var")
        S3Client.builder()
            .endpointOverride(URI.create(endpoint))
            .credentialsProvider(
                StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKeyId, secretAccessKey))
            )
            .region(Region.of("auto"))
            .forcePathStyle(true)
            .build()
    }

    fun store(file: MultipartFile, tenantId: UUID, subDir: String): String {
        if (file.isEmpty) throw BadRequestException("File is empty")
        if (file.size > maxFileSize) throw BadRequestException("File exceeds 10MB limit")

        val mimeType = file.contentType ?: throw BadRequestException("Unknown file type")
        if (!allowedMimeTypes.contains(mimeType)) {
            throw BadRequestException("File type not allowed: $mimeType")
        }

        val key = "$tenantId/$subDir/${UUID.randomUUID()}_${file.originalFilename}"

        s3.putObject(
            PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(mimeType)
                .build(),
            RequestBody.fromInputStream(file.inputStream, file.size)
        )

        return key
    }

    fun storeBytes(bytes: ByteArray, tenantId: UUID, subDir: String, originalFilename: String): String {
        val key = "$tenantId/$subDir/${UUID.randomUUID()}_$originalFilename"

        s3.putObject(
            PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .build(),
            RequestBody.fromBytes(bytes)
        )

        return key
    }

    fun loadBytes(key: String): ByteArray {
        try {
            val response = s3.getObject(
                GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build()
            )
            return response.readAllBytes()
        } catch (e: Exception) {
            log.error("Failed to load file from R2: {}", key, e)
            throw BadRequestException("File not found")
        }
    }

    fun loadAsResource(key: String): Resource {
        val bytes = loadBytes(key)
        return object : ByteArrayResource(bytes) {
            override fun getFilename(): String = key.substringAfterLast("/").substringAfter("_")
        }
    }

    fun delete(key: String) {
        try {
            s3.deleteObject(
                DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build()
            )
        } catch (e: Exception) {
            log.warn("Failed to delete file from R2: {}", key, e)
        }
    }
}
