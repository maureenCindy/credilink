package com.credilink.dto.response

data class ApiResponse<T>(
    val data: T?,
    val message: String,
    val status: Int,
    val errors: Map<String, List<String>>? = null,
    val pagination: PaginationInfo? = null
)

data class PaginationInfo(
    val page: Int,
    val size: Int,
    val totalElements: Long,
    val totalPages: Int,
    val isFirst: Boolean,
    val isLast: Boolean
)
