import { useEffect, useMemo, useState } from 'react'
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  CircleNotchIcon,
  CodeIcon,
  DownloadSimpleIcon,
  EnvelopeOpenIcon,
  ExportIcon,
  FileHtmlIcon,
  FileTxtIcon,
  ImageBrokenIcon,
  ImageIcon,
  PaperclipIcon,
  StarIcon
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { Address, AttachmentMeta, ExportFormat, MessageFull } from '@shared/types'
import { categorize, formatBytes } from '@shared/attachments'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { displayName, formatFullDate } from '@/lib/format'
import { useMail } from '@/state'
import { Avatar } from './Avatar'
import { ThemeToggle } from './ThemeToggle'
import { EmailFrame, PlainText, REMOTE_RE, replaceCids } from './EmailFrame'
import { AttachmentIcon, CATEGORY_COLORS } from './AttachmentIcon'
import { AttachmentPreview, openAttachment, saveAttachment } from './AttachmentPreview'

const HIDDEN_LABELS = new Set(['opened', 'unread', 'starred'])

export function MessageView() {
  const { selected, byId } = useMail()
  const [msg, setMsg] = useState<MessageFull | null>(null)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'html' | 'text'>('html')
  const [remote, setRemote] = useState(false)
  const [preview, setPreview] = useState<number | null>(null)
  const [headersOpen, setHeadersOpen] = useState(false)
  const isMac = window.api.platform === 'darwin'

  useEffect(() => {
    if (selected == null) {
      setMsg(null)
      return
    }
    let cancelled = false
    setLoading(true)
    const t = setTimeout(() => !cancelled && setMsg(null), 150)
    window.api
      .message(selected)
      .then((m) => {
        if (cancelled) return
        setMsg(m)
        setRemote(false)
        setMode(m.html ? 'html' : 'text')
      })
      .catch((e) => !cancelled && toast.error('Could not read message', { description: String(e) }))
      .finally(() => {
        clearTimeout(t)
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [selected])

  const html = useMemo(() => (msg?.html ? replaceCids(msg.html, msg.inlineImages) : null), [msg])
  const hasRemote = useMemo(() => !!html && REMOTE_RE.test(html), [html])
  const meta = selected != null ? byId[selected] : null
  const files = msg?.attachments.filter((a) => !a.inline) ?? []

  const exportAs = async (format: ExportFormat) => {
    if (!msg) return
    try {
      const path = await window.api.exportOne(msg.id, format)
      if (path) toast.success('Exported', { action: { label: 'Show', onClick: () => void window.api.reveal(path) } })
    } catch (e) {
      toast.error('Export failed', { description: String(e) })
    }
  }

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="drag flex h-11 shrink-0 items-center justify-end gap-1 px-2" style={{ paddingRight: isMac ? 8 : 146 }}>
        {loading && msg && <CircleNotchIcon className="mr-1 size-4 animate-spin text-muted-foreground" />}
        {msg && (
          <>
            {msg.html && msg.text?.trim() && (
              <ToggleGroup
                type="single"
                size="sm"
                value={mode}
                onValueChange={(v) => v && setMode(v as 'html' | 'text')}
                className="no-drag mr-1"
              >
                <ToggleGroupItem value="html" className="h-7 px-2.5 text-xs">
                  HTML
                </ToggleGroupItem>
                <ToggleGroupItem value="text" className="h-7 px-2.5 text-xs">
                  Text
                </ToggleGroupItem>
              </ToggleGroup>
            )}
            {hasRemote && mode === 'html' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setRemote(!remote)}
                    className={cn('no-drag text-muted-foreground', remote && 'bg-accent text-foreground')}
                  >
                    {remote ? <ImageIcon /> : <ImageBrokenIcon />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{remote ? 'Block remote images' : 'Load remote images'}</TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="no-drag text-muted-foreground" onClick={() => setHeadersOpen(true)}>
                  <CodeIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Headers</TooltipContent>
            </Tooltip>
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" className="no-drag text-muted-foreground">
                      <ExportIcon />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>Export</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => exportAs('html')}>
                  <FileHtmlIcon /> HTML
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportAs('text')}>
                  <FileTxtIcon /> Plain text
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => exportAs('eml')}>
                  <EnvelopeOpenIcon /> Original (.eml)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="mx-1 h-4 w-px bg-border" />
          </>
        )}
        <ThemeToggle />
      </div>

      {!msg ? (
        <div className="flex flex-1 items-center justify-center pb-16">
          {loading ? (
            <CircleNotchIcon className="size-6 animate-spin text-muted-foreground" />
          ) : (
            <EnvelopeOpenIcon className="size-12 text-muted-foreground/25" weight="thin" />
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <article className="mx-auto flex max-w-[980px] flex-col gap-5 px-8 pt-3 pb-10">
            <header className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <h1 className={cn('selectable flex-1 text-xl leading-snug font-semibold tracking-tight', !msg.subject && 'text-muted-foreground italic')}>
                  {msg.subject || 'No subject'}
                </h1>
                {meta?.starred && <StarIcon weight="fill" className="mt-1.5 size-4 shrink-0 text-amber-400" />}
              </div>
              {meta && meta.labels.filter((l) => !HIDDEN_LABELS.has(l.toLowerCase())).length > 0 && (
                <div className="-mt-2 flex flex-wrap gap-1">
                  {meta.labels
                    .filter((l) => !HIDDEN_LABELS.has(l.toLowerCase()))
                    .map((l) => (
                      <Badge key={l} variant="secondary" className="font-normal">
                        {l}
                      </Badge>
                    ))}
                </div>
              )}
              <Participants msg={msg} />
            </header>

            {files.length > 0 && (
              <Attachments messageId={msg.id} files={files} onPreview={setPreview} />
            )}

            <div className={cn(mode === 'html' && html && 'overflow-hidden rounded-xl border bg-white shadow-xs')}>
              {mode === 'html' && html ? (
                <EmailFrame html={html} allowRemote={remote} />
              ) : msg.text?.trim() ? (
                <PlainText text={msg.text} />
              ) : (
                <div className="py-10 text-center text-sm text-muted-foreground italic">Empty message</div>
              )}
            </div>
          </article>
        </div>
      )}

      {msg && (
        <>
          <AttachmentPreview
            messageId={msg.id}
            attachments={files}
            index={preview}
            onIndexChange={setPreview}
            onClose={() => setPreview(null)}
          />
          <HeadersDialog msg={msg} open={headersOpen} onOpenChange={setHeadersOpen} />
        </>
      )}
    </div>
  )
}

function AddressList({ list }: { list: Address[] }) {
  return (
    <span className="selectable">
      {list.map((a, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {a.name ? (
            <>
              <span className="text-foreground">{a.name}</span> <span className="text-muted-foreground">&lt;{a.address}&gt;</span>
            </>
          ) : (
            <span className="text-foreground">{a.address}</span>
          )}
        </span>
      ))}
    </span>
  )
}

function Participants({ msg }: { msg: MessageFull }) {
  const [open, setOpen] = useState(false)
  const recipients = [...msg.to, ...msg.cc]
  const summary =
    recipients.length === 0
      ? ''
      : recipients
          .slice(0, 3)
          .map((a) => a.name || a.address)
          .join(', ') + (recipients.length > 3 ? ` +${recipients.length - 3}` : '')

  return (
    <div className="flex gap-3">
      <Avatar address={msg.from} className="size-10 text-sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-2">
          <span className="selectable min-w-0 truncate text-sm">
            <span className="font-semibold">{displayName(msg.from)}</span>
            {msg.from.name && msg.from.address && (
              <span className="ml-1.5 text-muted-foreground">{msg.from.address}</span>
            )}
          </span>
          <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">{formatFullDate(msg.date)}</span>
        </div>
        {!open ? (
          <button
            onClick={() => setOpen(true)}
            className="group flex min-w-0 items-center gap-1 self-start text-left text-xs text-muted-foreground hover:text-foreground"
          >
            <span className="truncate">{summary ? `to ${summary}` : 'details'}</span>
            <CaretDownIcon className="size-3 shrink-0 opacity-60" />
          </button>
        ) : (
          <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>From</span>
            <AddressList list={[msg.from]} />
            {msg.to.length > 0 && (
              <>
                <span>To</span>
                <AddressList list={msg.to} />
              </>
            )}
            {msg.cc.length > 0 && (
              <>
                <span>Cc</span>
                <AddressList list={msg.cc} />
              </>
            )}
            {msg.bcc.length > 0 && (
              <>
                <span>Bcc</span>
                <AddressList list={msg.bcc} />
              </>
            )}
            {msg.replyTo.length > 0 && (
              <>
                <span>Reply-To</span>
                <AddressList list={msg.replyTo} />
              </>
            )}
            <span>Date</span>
            <span className="selectable text-foreground">
              {msg.date != null ? new Date(msg.date).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' }) : '—'}
            </span>
            <button onClick={() => setOpen(false)} className="col-span-2 mt-0.5 justify-self-start hover:text-foreground">
              Hide
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Attachments({
  messageId,
  files,
  onPreview
}: {
  messageId: number
  files: AttachmentMeta[]
  onPreview: (index: number) => void
}) {
  const total = files.reduce((n, f) => n + f.size, 0)
  const saveAll = async () => {
    try {
      const res = await window.api.saveAllAttachments(messageId)
      if (res) toast.success(`Saved ${res.count} files`, { action: { label: 'Show', onClick: () => void window.api.reveal(res.dir) } })
    } catch (e) {
      toast.error('Could not save attachments', { description: String(e) })
    }
  }
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <PaperclipIcon className="size-3.5" />
        <span className="tabular-nums">
          {files.length} {files.length === 1 ? 'attachment' : 'attachments'} · {formatBytes(total)}
        </span>
        {files.length > 1 && (
          <button onClick={saveAll} className="ml-auto rounded px-1.5 py-0.5 hover:bg-accent hover:text-foreground">
            Save all
          </button>
        )}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2">
        {files.map((a) => {
          const cat = categorize(a.mimeType, a.filename)
          return (
            <div
              key={a.index}
              className="group relative flex items-center gap-2.5 rounded-lg border bg-card p-2 pr-2 transition-colors hover:border-ring/40 hover:bg-accent/40"
            >
              <button onClick={() => onPreview(a.index)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                  <AttachmentIcon mimeType={a.mimeType} filename={a.filename} className={cn('size-5', CATEGORY_COLORS[cat])} />
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-medium" title={a.filename}>
                    {a.filename}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatBytes(a.size)}</span>
                </div>
              </button>
              <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon-xs" className="size-7" onClick={() => saveAttachment(messageId, a.index)}>
                      <DownloadSimpleIcon className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Save…</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon-xs" className="size-7" onClick={() => openAttachment(messageId, a.index)}>
                      <ArrowSquareOutIcon className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Open in default app</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function HeadersDialog({ msg, open, onOpenChange }: { msg: MessageFull; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] w-[min(900px,90vw)] max-w-none flex-col gap-3 sm:max-w-none">
        <DialogHeader>
          <DialogTitle>Headers</DialogTitle>
          <DialogDescription className="truncate">{msg.subject || 'No subject'}</DialogDescription>
        </DialogHeader>
        <div className="selectable min-h-0 flex-1 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs leading-relaxed">
          {msg.headers.map((h, i) => (
            <div key={i} className="break-all">
              <span className="font-semibold text-primary">{h.key}:</span> <span>{h.value}</span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
