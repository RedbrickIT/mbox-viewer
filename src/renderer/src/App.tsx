import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { LoadProgress, MboxInfo } from '@shared/types'
import { MailProvider } from './state'
import { EmptyState } from './components/EmptyState'
import { LoadingState } from './components/LoadingState'
import { MailLayout } from './components/MailLayout'
import { DropOverlay } from './components/DropOverlay'
import { UpdateDialog } from './components/UpdateDialog'
import { ipcErrorMessage } from './lib/format'

type Phase =
  | { kind: 'empty' }
  | { kind: 'loading'; path: string; progress: LoadProgress | null }
  | { kind: 'ready'; info: MboxInfo }

export default function App() {
  const [phase, setPhase] = useState<Phase>({ kind: 'empty' })
  // The mailbox that was open before a new load started, restored if that load fails.
  const previous = useRef<MboxInfo | null>(null)

  const open = useCallback(async (path: string) => {
    setPhase((p) => {
      if (p.kind === 'ready') previous.current = p.info
      else if (p.kind === 'empty') previous.current = null
      return { kind: 'loading', path, progress: null }
    })
    const off = window.api.onProgress((progress) =>
      setPhase((p) => (p.kind === 'loading' && p.path === path ? { ...p, progress } : p))
    )
    try {
      const info = await window.api.load(path)
      previous.current = null
      setPhase({ kind: 'ready', info })
      if (info.messages.length === 0) toast.warning('No messages found in this file')
    } catch (err) {
      const msg = ipcErrorMessage(err)
      if (!msg.includes('aborted')) toast.error('Could not open file', { description: msg })
      const prev = previous.current
      setPhase((p) =>
        p.kind === 'loading' && p.path === path ? (prev ? { kind: 'ready', info: prev } : { kind: 'empty' }) : p
      )
    } finally {
      off()
    }
  }, [])

  const browse = useCallback(async () => {
    const path = await window.api.openDialog()
    if (path) void open(path)
  }, [open])

  useEffect(() => window.api.onOpenFile((p) => void open(p)), [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        void browse()
      }
    }
    // The macOS menu handles ⌘O itself; on Windows the menu bar is hidden.
    if (window.api.platform !== 'darwin') {
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
    return undefined
  }, [browse])

  const cancel = () => {
    void window.api.cancelLoad()
  }

  return (
    <>
      {phase.kind === 'empty' && <EmptyState onBrowse={browse} onOpen={open} />}
      {phase.kind === 'loading' && <LoadingState path={phase.path} progress={phase.progress} onCancel={cancel} />}
      {phase.kind === 'ready' && (
        <MailProvider key={phase.info.path + phase.info.messages.length} info={phase.info}>
          <MailLayout onBrowse={browse} onClose={() => setPhase({ kind: 'empty' })} />
        </MailProvider>
      )}
      <DropOverlay onDrop={open} />
      <UpdateDialog />
    </>
  )
}
