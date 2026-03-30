import { Eye, X } from 'lucide-react'
import { usePortfolioStore } from '@/stores/portfolio.store'

export function RoleSimulationBanner() {
  const viewingAsRole = usePortfolioStore((s) => s.viewingAsRole)
  const setViewingAsRole = usePortfolioStore((s) => s.setViewingAsRole)

  if (!viewingAsRole) return null

  return (
    <div className="flex items-center justify-between bg-amber-500 px-4 py-1.5 text-xs font-medium text-white">
      <div className="flex items-center gap-2">
        <Eye className="h-3.5 w-3.5" />
        <span>
          Previewing as <strong>{viewingAsRole}</strong> — navigation and actions reflect this role's permissions
        </span>
      </div>
      <button
        onClick={() => setViewingAsRole(null)}
        className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-600 transition-colors"
      >
        <X className="h-3 w-3" />
        Exit preview
      </button>
    </div>
  )
}
