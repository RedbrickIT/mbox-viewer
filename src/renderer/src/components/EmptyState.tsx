import { useEffect, useState } from 'react'
import { ClockCounterClockwiseIcon, FolderOpenIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { AppLogo } from './AppLogo'
import { ThemeToggle } from './ThemeToggle'

export function EmptyState({ onBrowse, onOpen }: { onBrowse: () => void; onOpen: (path: string) => void }) {
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => {
    void window.api.recent().then(setRecent)
  }, [])
  const mod = window.api.platform === 'darwin' ? '⌘' : 'Ctrl'

  return (
    <div className="relative flex h-full flex-col">
      <div className="drag flex h-11 shrink-0 items-center justify-end px-3" style={{ paddingRight: window.api.platform === 'darwin' ? 12 : 150 }}>
        <ThemeToggle />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-8 pb-16">
        <div className="flex flex-col items-center gap-4">
          <AppLogo className="size-20 drop-shadow-lg" />
          <h1 className="text-xl font-semibold tracking-tight">MBOX Viewer</h1>
        </div>
        <Button size="lg" onClick={onBrowse} className="gap-2.5 pr-3">
          <FolderOpenIcon weight="bold" />
          Open mailbox
          <Kbd className="ml-1 bg-primary-foreground/15 text-primary-foreground">{mod} O</Kbd>
        </Button>
        {recent.length > 0 && (
          <div className="w-full max-w-md">
            <div className="mb-2 flex items-center gap-1.5 px-3 text-xs font-medium text-muted-foreground">
              <ClockCounterClockwiseIcon className="size-3.5" />
              Recent
            </div>
            <div className="flex flex-col">
              {recent.map((p) => {
                const name = p.split(/[\\/]/).pop()
                return (
                  <button
                    key={p}
                    onClick={() => onOpen(p)}
                    className="group flex flex-col items-start rounded-md px-3 py-2 text-left transition-colors hover:bg-accent"
                  >
                    <span className="text-sm font-medium">{name}</span>
                    <span className="w-full truncate text-xs text-muted-foreground">{p}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
