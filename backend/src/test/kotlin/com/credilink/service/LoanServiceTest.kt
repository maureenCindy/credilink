package com.credilink.service

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.entity.Investor
import com.credilink.entity.Loan
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanRepository
import com.credilink.tenant.PlanEnforcementService
import io.mockk.*
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK
import io.mockk.junit5.MockKExtension
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.math.BigDecimal
import java.time.Instant
import java.util.*

@ExtendWith(MockKExtension::class)
class LoanServiceTest {

    @MockK
    lateinit var loanRepository: LoanRepository

    @MockK
    lateinit var investorRepository: InvestorRepository

    @MockK
    lateinit var repaymentService: RepaymentService

    @MockK
    lateinit var planEnforcementService: PlanEnforcementService

    @MockK
    lateinit var auditService: AuditService

    @InjectMockKs
    lateinit var loanService: LoanService

    private val tenantId: UUID = UUID.randomUUID()
    private val createdBy: UUID = UUID.randomUUID()

    private fun createTestInvestor(investorId: UUID = UUID.randomUUID()): Investor {
        return Investor().apply {
            id = investorId
            tenantId = this@LoanServiceTest.tenantId
            firstName = "John"
            surname = "Doe"
            email = "john@example.com"
            phone = "+1234567890"
            investorCode = "INV-JD-001"
        }
    }

    @Test
    fun `createLoan with valid data returns LoanResponse with generated code`() {
        val investorId = UUID.randomUUID()
        val investor = createTestInvestor(investorId)

        val request = CreateLoanRequest(
            investorId = investorId.toString(),
            interestModel = InterestModel.NON_COMPOUND_MONTHLY,
            currency = "USD",
            proceeds = BigDecimal("100000"),
            principalAmount = BigDecimal("100000"),
            interestRate = BigDecimal("0.12"),
            disbursementDate = "2025-01-01",
            maturityDate = "2026-01-01",
            repaymentPeriods = 12
        )

        every { planEnforcementService.checkCanCreateLoan(tenantId) } just runs
        every { investorRepository.findByIdAndTenantId(investorId, tenantId) } returns investor
        every { loanRepository.existsByLoanCodeAndTenantId(any(), eq(tenantId)) } returns false
        every { loanRepository.save(any<Loan>()) } answers {
            firstArg<Loan>().apply {
                id = UUID.randomUUID()
                createdAt = Instant.now()
            }
        }
        every { auditService.log(any(), any(), any(), any(), any(), any()) } just runs

        val result = loanService.createLoan(tenantId, request, createdBy)

        assertNotNull(result.loanCode)
        assertTrue(result.loanCode.isNotBlank())
        assertEquals("USD", result.currency)
        assertEquals("100000", result.principalAmount)
        assertEquals("DRAFT", result.status)
        assertEquals(12, result.repaymentPeriods)

        verify { planEnforcementService.checkCanCreateLoan(tenantId) }
        verify { loanRepository.save(any<Loan>()) }
    }

    @Test
    fun `createLoan with maturity date before disbursement throws BadRequestException`() {
        val investorId = UUID.randomUUID()
        val investor = createTestInvestor(investorId)

        val request = CreateLoanRequest(
            investorId = investorId.toString(),
            interestModel = InterestModel.NON_COMPOUND_MONTHLY,
            currency = "USD",
            proceeds = BigDecimal("100000"),
            principalAmount = BigDecimal("100000"),
            interestRate = BigDecimal("0.12"),
            disbursementDate = "2026-01-01",
            maturityDate = "2025-01-01",
            repaymentPeriods = 12
        )

        every { planEnforcementService.checkCanCreateLoan(tenantId) } just runs
        every { investorRepository.findByIdAndTenantId(investorId, tenantId) } returns investor

        assertThrows(BadRequestException::class.java) {
            loanService.createLoan(tenantId, request, createdBy)
        }
    }

    @Test
    fun `activateLoan changes DRAFT to ACTIVE and generates repayment schedule`() {
        val loanId = UUID.randomUUID()
        val investor = createTestInvestor()
        val loan = Loan().apply {
            id = loanId
            tenantId = this@LoanServiceTest.tenantId
            loanCode = "LN-JD-001"
            this.investor = investor
            status = LoanStatus.DRAFT
            interestModel = InterestModel.NON_COMPOUND_MONTHLY
            currency = "USD"
            proceeds = BigDecimal("100000")
            principalAmount = BigDecimal("100000")
            interestRate = BigDecimal("0.12")
            repaymentPeriods = 12
            createdAt = Instant.now()
        }

        every { loanRepository.findByIdAndTenantId(loanId, tenantId) } returns loan
        every { loanRepository.save(any<Loan>()) } answers { firstArg() }
        every { repaymentService.generateSchedule(any()) } just runs

        // Mock SecurityContextHolder for audit logging
        mockkStatic(org.springframework.security.core.context.SecurityContextHolder::class)
        val mockContext = mockk<org.springframework.security.core.context.SecurityContext>()
        every { org.springframework.security.core.context.SecurityContextHolder.getContext() } returns mockContext
        every { mockContext.authentication } returns null

        val result = loanService.activateLoan(loanId, tenantId)

        assertEquals("ACTIVE", result.status)
        verify { repaymentService.generateSchedule(any()) }
        verify { loanRepository.save(match<Loan> { it.status == LoanStatus.ACTIVE }) }

        unmockkStatic(org.springframework.security.core.context.SecurityContextHolder::class)
    }

    @Test
    fun `activateLoan on already active loan throws BadRequestException`() {
        val loanId = UUID.randomUUID()
        val investor = createTestInvestor()
        val loan = Loan().apply {
            id = loanId
            tenantId = this@LoanServiceTest.tenantId
            loanCode = "LN-JD-001"
            this.investor = investor
            status = LoanStatus.ACTIVE
            interestModel = InterestModel.NON_COMPOUND_MONTHLY
            currency = "USD"
            proceeds = BigDecimal("100000")
            principalAmount = BigDecimal("100000")
            interestRate = BigDecimal("0.12")
            repaymentPeriods = 12
            createdAt = Instant.now()
        }

        every { loanRepository.findByIdAndTenantId(loanId, tenantId) } returns loan

        val exception = assertThrows(BadRequestException::class.java) {
            loanService.activateLoan(loanId, tenantId)
        }
        assertEquals("Only DRAFT loans can be activated", exception.message)
    }

    @Test
    fun `activateLoan on non-existent loan throws ResourceNotFoundException`() {
        val loanId = UUID.randomUUID()

        every { loanRepository.findByIdAndTenantId(loanId, tenantId) } returns null

        assertThrows(ResourceNotFoundException::class.java) {
            loanService.activateLoan(loanId, tenantId)
        }
    }
}
