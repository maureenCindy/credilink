import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlanLimitBannerProps {
  current: number;
  max: number;
  resourceName: string;
}

export function PlanLimitBanner({ current, max, resourceName }: PlanLimitBannerProps) {
  const percentage = max > 0 ? (current / max) * 100 : 0;
  const atLimit = current >= max;
  const nearLimit = percentage > 80;

  if (!atLimit && !nearLimit) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3 text-sm',
        atLimit
          ? 'border-red-200 bg-red-50 text-red-800'
          : 'border-yellow-200 bg-yellow-50 text-yellow-800',
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <p>
        {atLimit
          ? `You've reached your limit of ${max} ${resourceName}. Upgrade your plan to add more.`
          : `You're using ${current} of ${max} ${resourceName}.`}
      </p>
    </div>
  );
}
