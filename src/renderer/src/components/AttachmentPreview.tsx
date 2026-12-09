import { useEffect, useState } from 'react'
import {
  ArrowSquareOutIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
  DownloadSimpleIcon,
  XIcon
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { AttachmentMeta } from '@shared/types'
import { categorize, extensionOf, formatBytes } from '@shared/attachments'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { AttachmentIcon, CATEGORY_COLORS } from './AttachmentIcon'

type Loaded =
  | { kind: 'url'; url: string; type: 'image' | 'pdf' | 'audio' | 'video' }
  | { kind: 'text'; text: string }
  | { kind: 'html'; html: string }
  | { kind: 'ics'; events: IcsEvent[]; text: string }
  | { kind: 'none' }

interface IcsEvent {
  summary?: string
  start?: string
  end?: string
  location?: string
  organizer?: string
  description?: string
  attendees: string[]
}

const TEXT_EXT = new Set(['txt', 'md', 'json', 'xml', 'log', 'csv', 'tsv', 'js', 'ts', 'css', 'py', 'yml', 'yaml', 'sh', 'vcf', 'eml', 'ini', 'conf'])
const IMG_OK = /^image\/(png|jpe?g|gif|webp|svg\+xml|bmp|avif|x-icon|vnd\.microsoft\.icon)$/i

export async function saveAttachment(messageId: number, index: number) {
  try {
    const path = await window.api.saveAttachment(messageId, index)
    if (path) toast.success('Saved', { action: { label: 'Show', onClick: () => void window.api.reveal(path) } })
  } catch (e) {
    toast.error('Could not save attachment', { description: String(e) })
  }
}

export async function openAttachment(messageId: number, index: number) {
  try {
    await window.api.openAttachment(messageId, index)
  } catch (e) {
    toast.error('No app available to open this file', { description: String(e) })
  }
}

export function AttachmentPreview({
  messageId,
  attachments,
  index,
  onIndexChange,
  onClose
}: {
  messageId: number
  attachments: AttachmentMeta[]
  index: number | null
  onIndexChange: (i: number) => void
  onClose: () => void
}) {
  const pos = attachments.findIndex((a) => a.index === index)
  const att = pos >= 0 ? attachments[pos] : null
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!att) return
    let cancelled = false
    let url: string | null = null
    setLoaded(null)
    void window.api.attachment(messageId, att.index).then(({ data, mimeType }) => {
      if (cancelled) return
      const cat = categorize(mimeType, att.filename)
      const ext = extensionOf(att.filename)
      const blobType = cat === 'pdf' ? 'application/pdf' : mimeType
      const asUrl = (type: 'image' | 'pdf' | 'audio' | 'video') => {
        url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: blobType }))
        setLoaded({ kind: 'url', url, type })
      }
      const text = () => new TextDecoder().decode(data.subarray(0, 2_000_000))
      if (cat === 'image' && (IMG_OK.test(mimeType) || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)))
        asUrl('image')
      else if (cat === 'pdf') asUrl('pdf')
      else if (cat === 'audio') asUrl('audio')
      else if (cat === 'video') asUrl('video')
      else if (cat === 'calendar') {
        const t = text()
        setLoaded({ kind: 'ics', events: parseIcs(t), text: t })
      } else if (mimeType === 'text/html' || ext === 'html' || ext === 'htm') setLoaded({ kind: 'html', html: text() })
      else if (cat === 'text' || cat === 'email' || mimeType.startsWith('text/') || TEXT_EXT.has(ext))
        setLoaded({ kind: 'text', text: text() })
      else setLoaded({ kind: 'none' })
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [messageId, att])

  const go = (d: number) => {
    const next = attachments[(pos + d + attachments.length) % attachments.length]
    if (next) onIndexChange(next.index)
  }

  return (
    <Dialog open={!!att} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[86vh] w-[min(1120px,92vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        onKeyDown={(e) => {
          if (attachments.length < 2) return
          if (e.key === 'ArrowRight') go(1)
          if (e.key === 'ArrowLeft') go(-1)
        }}
      >
        {att && (
          <>
            <div className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
              <AttachmentIcon
                mimeType={att.mimeType}
                filename={att.filename}
                className={`size-6 ${CATEGORY_COLORS[categorize(att.mimeType, att.filename)]}`}
              />
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate text-sm font-medium">{att.filename}</DialogTitle>
                <DialogDescription className="text-xs">
                  {formatBytes(att.size)} · {att.mimeType}
                </DialogDescription>
              </div>
              {attachments.length > 1 && (
                <div className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                  <Button variant="ghost" size="icon-sm" onClick={() => go(-1)}>
                    <CaretLeftIcon />
                  </Button>
                  {pos + 1} / {attachments.length}
                  <Button variant="ghost" size="icon-sm" onClick={() => go(1)}>
                    <CaretRightIcon />
                  </Button>
                </div>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-sm" onClick={() => saveAttachment(messageId, att.index)}>
                    <DownloadSimpleIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Save…</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-sm" onClick={() => openAttachment(messageId, att.index)}>
                    <ArrowSquareOutIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Open in default app</TooltipContent>
              </Tooltip>
              <Button variant="ghost" size="icon-sm" onClick={onClose}>
                <XIcon />
              </Button>
            </div>
            <div className="min-h-0 flex-1 bg-muted/40">
              <PreviewBody loaded={loaded} onOpen={() => openAttachment(messageId, att.index)} att={att} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PreviewBody({ loaded, att, onOpen }: { loaded: Loaded | null; att: AttachmentMeta; onOpen: () => void }) {
  if (!loaded)
    return (
      <div className="flex h-full items-center justify-center">
        <CircleNotchIcon className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  switch (loaded.kind) {
    case 'url':
      if (loaded.type === 'image')
        return (
          <div className="checkerboard flex h-full items-center justify-center overflow-auto p-6">
            <img src={loaded.url} alt={att.filename} className="max-h-full max-w-full rounded object-contain shadow-sm" />
          </div>
        )
      if (loaded.type === 'pdf') return <iframe title={att.filename} src={loaded.url} className="h-full w-full border-0" />
      if (loaded.type === 'audio')
        return (
          <div className="flex h-full items-center justify-center">
            <audio src={loaded.url} controls />
          </div>
        )
      return (
        <div className="flex h-full items-center justify-center bg-black">
          <video src={loaded.url} controls className="max-h-full max-w-full" />
        </div>
      )
    case 'text':
      return (
        <pre className="selectable h-full overflow-auto p-5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
          {loaded.text}
        </pre>
      )
    case 'html':
      return (
        <iframe
          title={att.filename}
          sandbox=""
          srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">${loaded.html}`}
          className="h-full w-full border-0 bg-white"
        />
      )
    case 'ics':
      return <IcsView events={loaded.events} raw={loaded.text} />
    default:
      return (
        <div className="flex h-full flex-col items-center justify-center gap-4">
          <AttachmentIcon
            mimeType={att.mimeType}
            filename={att.filename}
            className={`size-16 ${CATEGORY_COLORS[categorize(att.mimeType, att.filename)]}`}
          />
          <Button variant="outline" onClick={onOpen} className="gap-2">
            <ArrowSquareOutIcon /> Open in default app
          </Button>
        </div>
      )
  }
}

function IcsView({ events, raw }: { events: IcsEvent[]; raw: string }) {
  const [showRaw, setShowRaw] = useState(events.length === 0)
  if (showRaw)
    return (
      <pre className="selectable h-full overflow-auto p-5 font-mono text-xs leading-relaxed whitespace-pre-wrap">{raw}</pre>
    )
  return (
    <div className="h-full overflow-auto p-8">
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        {events.map((ev, i) => (
          <div key={i} className="selectable rounded-xl border bg-card p-5 shadow-xs">
            <div className="text-lg font-semibold">{ev.summary || 'Event'}</div>
            <dl className="mt-3 grid grid-cols-[88px_1fr] gap-x-3 gap-y-1.5 text-sm">
              {ev.start && (
                <>
                  <dt className="text-muted-foreground">When</dt>
                  <dd>
                    {ev.start}
                    {ev.end && ` – ${ev.end}`}
                  </dd>
                </>
              )}
              {ev.location && (
                <>
                  <dt className="text-muted-foreground">Where</dt>
                  <dd className="break-words">{ev.location}</dd>
                </>
              )}
              {ev.organizer && (
                <>
                  <dt className="text-muted-foreground">Organizer</dt>
                  <dd className="break-all">{ev.organizer}</dd>
                </>
              )}
              {ev.attendees.length > 0 && (
                <>
                  <dt className="text-muted-foreground">Guests</dt>
                  <dd className="break-all">{ev.attendees.join(', ')}</dd>
                </>
              )}
            </dl>
            {ev.description && (
              <p className="mt-4 border-t pt-3 text-sm whitespace-pre-wrap text-muted-foreground">{ev.description}</p>
            )}
          </div>
        ))}
        <button onClick={() => setShowRaw(true)} className="self-center text-xs text-muted-foreground hover:text-foreground">
          View source
        </button>
      </div>
    </div>
  )
}

function parseIcsDate(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v)
  if (!m) return v
  if (!m[4]) return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(undefined, { dateStyle: 'full' })
  const d = m[7]
    ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]))
    : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function parseIcs(text: string): IcsEvent[] {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const events: IcsEvent[] = []
  let cur: IcsEvent | null = null
  const unescape = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')
  const person = (key: string, value: string) => {
    const cn = /CN="?([^";:]+)"?/i.exec(key)?.[1]
    const mail = value.replace(/^mailto:/i, '')
    return cn && cn !== mail ? `${cn} <${mail}>` : mail
  }
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = { attendees: [] }
    else if (line === 'END:VEVENT' && cur) {
      events.push(cur)
      cur = null
    } else if (cur) {
      const i = line.indexOf(':')
      if (i < 0) continue
      const key = line.slice(0, i)
      const value = line.slice(i + 1)
      const name = key.split(';')[0].toUpperCase()
      if (name === 'SUMMARY') cur.summary = unescape(value)
      else if (name === 'DTSTART') cur.start = parseIcsDate(value)
      else if (name === 'DTEND') cur.end = parseIcsDate(value)
      else if (name === 'LOCATION') cur.location = unescape(value)
      else if (name === 'DESCRIPTION') cur.description = unescape(value).slice(0, 2000)
      else if (name === 'ORGANIZER') cur.organizer = person(key, value)
      else if (name === 'ATTENDEE') cur.attendees.push(person(key, value))
    }
  }
  return events
}
