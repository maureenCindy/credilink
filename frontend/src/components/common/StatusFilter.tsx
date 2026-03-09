interface StatusOption {
  label: string
  value: string
}

interface StatusFilterProps {
  value: string
  onChange: (value: string) => void
  options: readonly StatusOption[]
  className?: string
}

export function StatusFilter({ value, onChange, options, className = '' }: StatusFilterProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  )
}
