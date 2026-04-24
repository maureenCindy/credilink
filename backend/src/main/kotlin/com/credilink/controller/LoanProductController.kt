package com.credilink.controller

import com.credilink.dto.request.CreateLoanProductRequest
import com.credilink.dto.request.UpdateLoanProductRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LoanProductResponse
import com.credilink.iam.AuthContext
import com.credilink.service.LoanProductService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/loan-products")
class LoanProductController(
    private val service: LoanProductService
) {

    @GetMapping
    fun list(@PathVariable portfolioId: UUID, @RequestParam(required = false) active: Boolean?): ResponseEntity<ApiResponse<List<LoanProductResponse>>> {
        val auth = AuthContext.current()
        val products = if (active == true) {
            service.listActive(portfolioId, auth.tenantId)
        } else {
            service.list(portfolioId, auth.tenantId)
        }
        return ResponseEntity.ok(ApiResponse(data = products, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    fun getById(@PathVariable portfolioId: UUID, @PathVariable id: UUID): ResponseEntity<ApiResponse<LoanProductResponse>> {
        val auth = AuthContext.current()
        val product = service.getById(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = product, message = "Success", status = 200))
    }

    @PostMapping
    fun create(@PathVariable portfolioId: UUID, @Valid @RequestBody request: CreateLoanProductRequest): ResponseEntity<ApiResponse<LoanProductResponse>> {
        val auth = AuthContext.current()
        val product = service.create(portfolioId, auth.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse(data = product, message = "Loan product created", status = 201))
    }

    @PatchMapping("/{id}")
    fun update(@PathVariable portfolioId: UUID, @PathVariable id: UUID, @Valid @RequestBody request: UpdateLoanProductRequest): ResponseEntity<ApiResponse<LoanProductResponse>> {
        val auth = AuthContext.current()
        val product = service.update(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = product, message = "Loan product updated", status = 200))
    }

    @PatchMapping("/{id}/activate")
    fun activate(@PathVariable portfolioId: UUID, @PathVariable id: UUID): ResponseEntity<ApiResponse<LoanProductResponse>> {
        val auth = AuthContext.current()
        val product = service.activate(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = product, message = "Loan product activated", status = 200))
    }

    @PatchMapping("/{id}/deactivate")
    fun deactivate(@PathVariable portfolioId: UUID, @PathVariable id: UUID): ResponseEntity<ApiResponse<LoanProductResponse>> {
        val auth = AuthContext.current()
        val product = service.deactivate(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = product, message = "Loan product deactivated", status = 200))
    }

    @DeleteMapping("/{id}")
    fun delete(@PathVariable portfolioId: UUID, @PathVariable id: UUID): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        service.delete(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Loan product deleted", status = 200))
    }
}
