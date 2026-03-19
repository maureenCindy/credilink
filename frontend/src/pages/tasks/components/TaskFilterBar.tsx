import { StatusFilter } from '@/components/common/StatusFilter'
import { SearchInput } from '@/components/common/SearchInput'
import { Filter } from 'lucide-react'
import { STATUS_OPTIONS, PRIORITY_FILTER_OPTIONS, CATEGORY_FILTER_OPTIONS } from './task-constants'

interface TaskFilterBarProps {
  status: string
  onStatusChange: (value: string) => void
  priority: string
  onPriorityChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
  search: string
  onSearchChange: (value: string) => void
  myTasksOnly: boolean
  onToggleMyTasks: () => void
  advancedFilterCount: number
  onShowAdvancedFilter: () => void
}

export function TaskFilterBar({
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  category,
  onCategoryChange,
  search,
  onSearchChange,
  myTasksOnly,
  onToggleMyTasks,
  advancedFilterCount,
  onShowAdvancedFilter,
}: TaskFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <StatusFilter
        value={status}
        onChange={onStatusChange}
        options={STATUS_OPTIONS}
        className="sm:w-44"
      />
      <StatusFilter
        value={priority}
        onChange={onPriorityChange}
        options={PRIORITY_FILTER_OPTIONS}
        className="sm:w-40"
      />
      <StatusFilter
        value={category}
        onChange={onCategoryChange}
        options={CATEGORY_FILTER_OPTIONS}
        className="sm:w-40"
      />
      <SearchInput
        value={search}
        onChange={onSearchChange}
        placeholder="Search by title..."
        className="sm:max-w-sm"
      />
      <button
        onClick={onToggleMyTasks}
        className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium whitespace-nowrap ${myTasksOnly ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
      >
        {myTasksOnly ? 'My Tasks' : 'All Tasks'}
      </button>
      <button
        onClick={onShowAdvancedFilter}
        aria-label="Open advanced filters"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted"
      >
        <Filter className="h-4 w-4" />
        {advancedFilterCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-white">
            {advancedFilterCount}
          </span>
        )}
      </button>
    </div>
  )
}
