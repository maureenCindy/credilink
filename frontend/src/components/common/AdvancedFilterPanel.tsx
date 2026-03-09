import { useState } from 'react'
import { Filter, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FilterOption {
  value: string
  label: string
}

export interface FilterSection {
  key: string
  label: string
  icon?: React.ReactNode
  type: 'single-select' | 'multi-select'
  options: FilterOption[]
}

export type FilterValues = Record<string, string | string[]>

interface AdvancedFilterPanelProps {
  sections: FilterSection[]
  values: FilterValues
  onApply: (values: FilterValues) => void
  onClose: () => void
}

export function AdvancedFilterPanel({
  sections,
  values,
  onApply,
  onClose,
}: AdvancedFilterPanelProps) {
  const [draft, setDraft] = useState<FilterValues>({ ...values })
  const [activeSection, setActiveSection] = useState(sections[0]?.key ?? '')

  function toggleArrayItem(key: string, value: string) {
    setDraft((prev) => {
      const arr = (prev[key] as string[]) || []
      return {
        ...prev,
        [key]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value],
      }
    })
  }

  function clearAll() {
    const cleared: FilterValues = {}
    sections.forEach((s) => {
      cleared[s.key] = s.type === 'single-select' ? '' : []
    })
    setDraft(cleared)
  }

  function getCount(section: FilterSection): number {
    const val = draft[section.key]
    if (section.type === 'single-select') return val ? 1 : 0
    return Array.isArray(val) ? val.length : 0
  }

  const appliedCount = sections.reduce((sum, s) => sum + getCount(s), 0)

  // Build applied tags
  const allAppliedTags: { label: string; onRemove: () => void }[] = []
  sections.forEach((section) => {
    const val = draft[section.key]
    if (section.type === 'single-select' && val) {
      const optLabel = section.options.find((o) => o.value === val)?.label ?? val
      allAppliedTags.push({
        label: `${section.label}: ${optLabel}`,
        onRemove: () => setDraft((d) => ({ ...d, [section.key]: '' })),
      })
    } else if (section.type === 'multi-select' && Array.isArray(val)) {
      val.forEach((v) => {
        const optLabel = section.options.find((o) => o.value === v)?.label ?? v
        allAppliedTags.push({
          label: `${section.label}: ${optLabel}`,
          onRemove: () => toggleArrayItem(section.key, v),
        })
      })
    }
  })

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative flex h-full w-full max-w-2xl flex-col bg-card shadow-xl sm:max-h-full max-sm:mt-auto max-sm:max-h-[85vh] max-sm:rounded-t-xl sm:rounded-l-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            <h2 className="text-lg font-semibold">Filters & Sort</h2>
            {appliedCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
                {appliedCount}
              </span>
            )}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left — section nav */}
          <div className="w-48 shrink-0 overflow-y-auto border-r bg-muted/30">
            <div className="space-y-0.5 p-2">
              {sections.map((s) => {
                const count = getCount(s)
                return (
                  <button
                    key={s.key}
                    onClick={() => setActiveSection(s.key)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm transition-colors',
                      activeSection === s.key
                        ? 'bg-card font-medium text-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-card hover:text-foreground'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {s.icon}
                      {s.label}
                    </span>
                    {count > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right — content + summary */}
          <div className="flex flex-1 flex-col overflow-y-auto">
            <div className="flex-1 p-5">
              {sections.map((section) => {
                if (section.key !== activeSection) return null

                if (section.type === 'single-select') {
                  return (
                    <div key={section.key} className="space-y-1">
                      {section.options.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              [section.key]: d[section.key] === opt.value ? '' : opt.value,
                            }))
                          }
                          className={cn(
                            'flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm transition-colors',
                            draft[section.key] === opt.value
                              ? 'bg-primary/10 font-medium text-primary'
                              : 'text-foreground hover:bg-muted'
                          )}
                        >
                          {opt.label}
                          {draft[section.key] === opt.value && <Check className="h-4 w-4" />}
                        </button>
                      ))}
                    </div>
                  )
                }

                const selected = (draft[section.key] as string[]) || []
                return (
                  <div key={section.key} className="space-y-1">
                    {section.options.map((opt) => (
                      <label
                        key={opt.value}
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={selected.includes(opt.value)}
                          onChange={() => toggleArrayItem(section.key, opt.value)}
                          className="h-4 w-4 rounded border-input"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                )
              })}
            </div>

            {allAppliedTags.length > 0 && (
              <div className="border-t bg-muted/20 px-5 py-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Applied Filters
                </p>
                <div className="flex flex-wrap gap-2">
                  {allAppliedTags.map((tag) => (
                    <span
                      key={tag.label}
                      className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1 text-xs font-medium"
                    >
                      {tag.label}
                      <button onClick={tag.onRemove} className="ml-0.5 rounded-full p-0.5 hover:bg-muted">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t px-5 py-4">
          <button
            onClick={clearAll}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Clear All
          </button>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onApply(draft)
                onClose()
              }}
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
