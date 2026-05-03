package com.credilink.specification

import com.credilink.entity.Loan
import com.credilink.entity.Task
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import jakarta.persistence.criteria.Subquery
import org.springframework.data.jpa.domain.Specification
import java.time.LocalDate
import java.util.UUID

class TaskSearchSpecification(
    tenantId: UUID,
    search: String?,
    private val status: TaskStatus? = null,
    private val priority: TaskPriority? = null,
    private val assignedTo: UUID? = null,
    private val loanId: UUID? = null,
    private val category: TaskCategory? = null,
    private val parentOnly: Boolean = false,
    private val assignedRole: String? = null,
    portfolioId: UUID? = null,
    private val includeUnassigned: Boolean = false,
    private val overdue: Boolean = false,
    /**
     * When true, restrict to active statuses (OPEN + IN_PROGRESS). Used by GET /tasks/my so the
     * My Tasks list aligns with the My Tasks pill count, which only sums myOpen + myInProgress.
     * A completed task assigned to the user belongs in the Completed pill, not the My Tasks list.
     */
    private val activeOnly: Boolean = false,
) : TenantSearchSpecification<Task>(tenantId, search, portfolioId) {

    /** Task has no direct portfolio FK — filter via loanId → Loan.portfolio.id */
    override fun portfolioFilter(portfolioId: UUID): Specification<Task> {
        return Specification { root, query, cb ->
            val subquery: Subquery<UUID> = query!!.subquery(UUID::class.java)
            val loan = subquery.from(Loan::class.java)
            subquery.select(loan.get("id"))
            subquery.where(cb.equal(loan.get<Any>("portfolio").get<UUID>("id"), portfolioId))
            cb.and(
                root.get<UUID>("loanId").`in`(subquery),
                cb.equal(root.get<UUID>("tenantId"), tenantId)
            )
        }
    }

    override fun searchFilter(): Specification<Task>? {
        if (search.isNullOrBlank()) return null
        val term = "%${search.lowercase()}%"
        return Specification { root, _, cb ->
            cb.or(
                cb.like(cb.lower(root.get("title")), term),
                cb.like(cb.lower(root.get("description")), term),
            )
        }
    }

    override fun additionalFilters(): Specification<Task>? {
        val specs = mutableListOf<Specification<Task>>()

        status?.let { s ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<TaskStatus>("status"), s) })
        }
        priority?.let { p ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<TaskPriority>("priority"), p) })
        }

        // Assignment scoping: user's own tasks, role tasks, and optionally unassigned
        if (assignedTo != null && includeUnassigned) {
            // Show tasks assigned to this user OR unassigned (workflow tasks anyone can claim)
            specs.add(Specification { root, _, cb ->
                cb.or(
                    cb.equal(root.get<UUID>("assignedTo"), assignedTo),
                    cb.isNull(root.get<UUID>("assignedTo"))
                )
            })
        } else if (assignedTo != null && assignedRole != null) {
            // User's tasks + tasks where the user's role is one of the assigned roles (unclaimed)
            specs.add(Specification { root, query, cb ->
                query?.distinct(true)
                val rolesJoin = root.joinList<Task, String>("assignedRoles", jakarta.persistence.criteria.JoinType.LEFT)
                cb.or(
                    cb.equal(root.get<UUID>("assignedTo"), assignedTo),
                    cb.and(
                        cb.equal(rolesJoin, assignedRole),
                        cb.isNull(root.get<UUID>("assignedTo"))
                    )
                )
            })
        } else if (assignedTo != null) {
            specs.add(Specification { root, _, cb -> cb.equal(root.get<UUID>("assignedTo"), assignedTo) })
        } else if (includeUnassigned) {
            specs.add(Specification { root, _, cb -> cb.isNull(root.get<UUID>("assignedTo")) })
        } else if (assignedRole != null) {
            specs.add(Specification { root, query, cb ->
                query?.distinct(true)
                val rolesJoin = root.joinList<Task, String>("assignedRoles", jakarta.persistence.criteria.JoinType.LEFT)
                cb.equal(rolesJoin, assignedRole)
            })
        }

        loanId?.let { lid ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<UUID>("loanId"), lid) })
        }
        category?.let { cat ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<TaskCategory>("category"), cat) })
        }
        if (parentOnly) {
            specs.add(Specification { root, _, cb -> cb.isNull(root.get<UUID>("parentTaskId")) })
        }
        if (overdue) {
            // Overdue = active (open / in-progress) AND past due. Excludes completed/cancelled
            // because a finished task can't be overdue retroactively.
            val activeStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
            val today = LocalDate.now()
            specs.add(Specification { root, _, cb ->
                cb.and(
                    root.get<TaskStatus>("status").`in`(activeStatuses),
                    cb.lessThan(root.get("dueDate"), today),
                )
            })
        }
        if (activeOnly) {
            val activeStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
            specs.add(Specification { root, _, cb ->
                root.get<TaskStatus>("status").`in`(activeStatuses)
            })
        }

        return specs.reduceOrNull { a, b -> a.and(b) }
    }
}
