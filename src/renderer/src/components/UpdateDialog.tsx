import { useEffect, useState } from 'react'
import { ArrowSquareOutIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ipcErrorMessage } from '@/lib/format'
import { formatBytes } from '@shared/attachments'
import type { UpdateInfo, UpdateProgress } from '@shared/types'

/** Checks for an update on launch and offers to install it. */
export function UpdateDialog() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [open, setOpen] = useState(false)
  const [progress, setProgress] = useState<UpdateProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.api.checkForUpdate().then((info) => {
      if (!info) return
      setUpdate(info)
      setOpen(true)
    })
  }, [])

  const install = async () => {
    setError(null)
    setProgress({ phase: 'downloading', received: 0, total: 0 })
    const off = window.api.onUpdateProgress(setProgress)
    try {
      // The app quits and reopens on success, so the dialog stays up until then.
      await window.api.installUpdate()
    } catch (err) {
      const message = ipcErrorMessage(err)
      if (!/abort/i.test(message)) setError(message)
      setProgress(null)
    } finally {
      off()
    }
  }

  if (!update) return null
  const pct = progress?.phase === 'downloading' && progress.total ? (progress.received / progress.total) * 100 : 0

  return (
    <Dialog open={open} onOpenChange={(next) => !progress && setOpen(next)}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{error ? 'Could not install the update' : `Version ${update.version} is available`}</DialogTitle>
          <DialogDescription>
            {error ?? `You have version ${update.currentVersion}. MBOX Viewer will restart to finish updating.`}
          </DialogDescription>
        </DialogHeader>

        {progress ? (
          <div className="flex flex-col gap-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full bg-primary transition-[width] duration-150 ${progress.phase === 'installing' ? 'animate-pulse' : ''}`}
                style={{ width: progress.phase === 'installing' ? '100%' : `${pct}%` }}
              />
            </div>
            <div className="flex h-8 items-center justify-between text-xs tabular-nums text-muted-foreground">
              {progress.phase === 'installing' ? (
                <span>Installing…</span>
              ) : (
                <>
                  <span>
                    Downloading… {formatBytes(progress.received)}
                    {progress.total > 0 && ` / ${formatBytes(progress.total)}`}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => void window.api.cancelUpdate()}>
                    Cancel
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : (
          <DialogFooter className="sm:justify-between">
            <Button variant="ghost" asChild>
              <a href={update.releaseUrl} target="_blank" rel="noreferrer">
                {error ? 'Download manually' : "What's new"}
                <ArrowSquareOutIcon />
              </a>
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Later
              </Button>
              <Button onClick={() => void install()}>{error ? 'Try again' : 'Install and restart'}</Button>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
