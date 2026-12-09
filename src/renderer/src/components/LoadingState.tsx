import { Button } from '@/components/ui/button'
import { formatBytes } from '@shared/attachments'
import type { LoadProgress } from '@shared/types'
import { AppLogo } from './AppLogo'

export function LoadingState({
  path,
  progress,
  onCancel
}: {
  path: string
  progress: LoadProgress | null
  onCancel: () => void
}) {
  const pct = progress && progress.total ? Math.min(100, (progress.bytes / progress.total) * 100) : 0
  const name = path.split(/[\\/]/).pop()
  return (
    <div className="flex h-full flex-col">
      <div className="drag h-11 shrink-0" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-16">
        <AppLogo className="size-14 animate-pulse" />
        <div className="flex w-80 flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="truncate font-medium">{name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{Math.round(pct)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width] duration-150" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{(progress?.count ?? 0).toLocaleString()} messages</span>
            <span>
              {formatBytes(progress?.bytes ?? 0)} / {formatBytes(progress?.total ?? 0)}
            </span>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
