package com.credilink.specification

import com.credilink.entity.Task
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import org.springframework.data.jpa.domain.Specification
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
) : TenantSearchSpecification<Task>(tenantId, search) {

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
        assignedTo?.let { uid ->
            specs.add(Specification { root, _, cb -> cb.equal(root.get<UUID>("assignedTo"), uid) })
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

        return specs.reduceOrNull { a, b -> a.and(b) }
    }
}
