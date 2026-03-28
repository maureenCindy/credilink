import { useState } from 'react'
import { X, Sparkles } from 'lucide-react'
import { useActivePortfolio } from '@/stores/portfolio.store'

export function SampleDataBanner() {
  const [dismissed, setDismissed] = useState(false)
  const portfolio = useActivePortfolio()

  if (!portfolio?.isSample || dismissed) return null

  return (
    <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
      <Sparkles className="h-4 w-4 shrink-0 text-primary" />
      <p className="text-foreground">
        <strong>This is a sample portfolio.</strong> Explore features with demo data, then create
        your own portfolio or delete this one when you&apos;re ready.
      </p>
      <button
        onClick={() => setDismissed(true)}
        className="ml-auto shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
