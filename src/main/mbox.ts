import { createReadStream } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import PostalMime, { type Address as PMAddress, type Email } from 'postal-mime'
import type { Address, AttachmentMeta, LoadProgress, MboxInfo, MessageFull, MessageMeta } from '@shared/types'
import type { IndexedMessage } from '@shared/filter'
import { htmlToText } from './text'

const CHUNK = 4 * 1024 * 1024
const BODY_INDEX_LIMIT = 64 * 1024
const FROM_LINE = Buffer.from('\nFrom ')
const GT_FROM = Buffer.from('>From ')
const NL = 0x0a
const CR = 0x0d

interface Entry extends IndexedMessage {
  offset: number
  length: number
}

export class Mailbox {
  readonly path: string
  readonly entries: Entry[] = []
  private cache = new Map<number, Email>()

  constructor(path: string) {
    this.path = path
  }

  get(id: number): Entry | undefined {
    return this.entries[id]
  }

  async load(onProgress: (p: LoadProgress) => void, signal: AbortSignal): Promise<MboxInfo> {
    const { size } = await stat(this.path)
    let lastReport = 0
    for await (const { raw, offset, length, position } of readMessages(this.path)) {
      if (signal.aborted) throw new Error('aborted')
      const id = this.entries.length
      let email: Email
      try {
        email = await PostalMime.parse(raw, { attachmentEncoding: 'arraybuffer' })
      } catch {
        email = { headers: [], headerLines: [], attachments: [], text: raw.toString('utf8') }
      }
      this.entries.push(indexMessage(id, email, offset, length))
      if (id % 200 === 0) await new Promise((r) => setImmediate(r))
      const now = Date.now()
      if (now - lastReport > 100) {
        lastReport = now
        onProgress({ bytes: position, total: size, count: this.entries.length })
      }
    }
    onProgress({ bytes: size, total: size, count: this.entries.length })
    return {
      path: this.path,
      name: basename(this.path),
      size,
      messages: this.entries.map((e) => e.meta)
    }
  }

  async raw(id: number): Promise<Buffer> {
    const e = this.entries[id]
    if (!e) throw new Error(`No message ${id}`)
    const fh = await open(this.path, 'r')
    try {
      const buf = Buffer.alloc(e.length)
      await fh.read(buf, 0, e.length, e.offset)
      return cleanRaw(buf)
    } finally {
      await fh.close()
    }
  }

  async parsed(id: number): Promise<Email> {
    const hit = this.cache.get(id)
    if (hit) return hit
    const email = await PostalMime.parse(await this.raw(id), { attachmentEncoding: 'arraybuffer' })
    this.cache.set(id, email)
    if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value!)
    return email
  }

  async full(id: number): Promise<MessageFull> {
    const email = await this.parsed(id)
    const meta = this.entries[id].meta
    const inlineImages: Record<string, string> = {}
    for (const a of email.attachments) {
      if (a.contentId && a.mimeType.startsWith('image/')) {
        const cid = a.contentId.replace(/^<|>$/g, '')
        inlineImages[cid] = `data:${a.mimeType};base64,${Buffer.from(a.content as ArrayBuffer).toString('base64')}`
      }
    }
    return {
      id,
      from: meta.from,
      to: meta.to,
      cc: meta.cc,
      bcc: flatten(email.bcc),
      replyTo: flatten(email.replyTo),
      subject: meta.subject,
      date: meta.date,
      html: email.html ?? null,
      text: email.text ?? null,
      attachments: meta.attachments,
      headers: email.headers.map((h) => ({ key: h.originalKey || h.key, value: h.value })),
      inlineImages
    }
  }

  async attachment(id: number, index: number) {
    const email = await this.parsed(id)
    const a = email.attachments[index]
    if (!a) throw new Error('Attachment not found')
    const meta = this.entries[id].meta.attachments.find((m) => m.index === index)
    return {
      filename: meta?.filename ?? a.filename ?? `attachment-${index}`,
      mimeType: a.mimeType,
      data: toBuffer(a.content)
    }
  }
}

function toBuffer(content: ArrayBuffer | Uint8Array | string): Buffer {
  if (typeof content === 'string') return Buffer.from(content, 'utf8')
  if (content instanceof ArrayBuffer) return Buffer.from(content)
  return Buffer.from(content.buffer, content.byteOffset, content.byteLength)
}

/**
 * Streams an mbox file and yields each message's raw bytes plus its location.
 * A message starts at a "From " line that is at the start of the file or follows a blank line.
 */
async function* readMessages(path: string) {
  const held: { buf: Buffer; abs: number }[] = []
  let chunkAbs = 0
  let msgStart = -1
  let tail = Buffer.alloc(0)

  const slice = (start: number, end: number): Buffer => {
    const parts: Buffer[] = []
    for (const { buf, abs } of held) {
      const s = Math.max(start, abs)
      const e = Math.min(end, abs + buf.length)
      if (s < e) parts.push(buf.subarray(s - abs, e - abs))
    }
    return parts.length === 1 ? parts[0] : Buffer.concat(parts)
  }

  const emit = (end: number) => {
    const raw = slice(msgStart, end)
    return { raw: cleanRaw(raw), offset: msgStart, length: end - msgStart }
  }

  for await (const chunk of createReadStream(path, { highWaterMark: CHUNK }) as AsyncIterable<Buffer>) {
    held.push({ buf: chunk, abs: chunkAbs })
    const win = tail.length ? Buffer.concat([tail, chunk]) : chunk
    const winAbs = chunkAbs - tail.length

    if (chunkAbs === 0 && chunk.subarray(0, 5).toString() === 'From ') msgStart = 0

    let pos = 0
    while (true) {
      const j = win.indexOf(FROM_LINE, pos)
      if (j < 0) break
      pos = j + 1
      if (j + FROM_LINE.length <= tail.length) continue // already handled in the previous window
      const blankBefore = (j >= 1 && win[j - 1] === NL) || (j >= 2 && win[j - 1] === CR && win[j - 2] === NL)
      if (!blankBefore || !looksLikeFromLine(win, j + 1)) continue
      const boundary = winAbs + j + 1
      if (msgStart >= 0 && boundary > msgStart) {
        yield { ...emit(boundary), position: boundary }
      }
      msgStart = boundary
      // Drop buffers that lie entirely before the new message.
      while (held.length && held[0].abs + held[0].buf.length <= msgStart) held.shift()
    }

    chunkAbs += chunk.length
    tail = Buffer.from(win.subarray(Math.max(0, win.length - 8)))
  }

  if (msgStart >= 0 && chunkAbs > msgStart) yield { ...emit(chunkAbs), position: chunkAbs }
  // A file with no From_ lines is treated as a single message (e.g. a lone .eml).
  if (msgStart < 0 && chunkAbs > 0) {
    msgStart = 0
    yield { ...emit(chunkAbs), position: chunkAbs }
  }
}

/** Heuristic check of an mbox "From " separator line, e.g. `From - Mon Jan 01 10:00:00 2024`. */
function looksLikeFromLine(buf: Buffer, start: number): boolean {
  const end = buf.indexOf(NL, start)
  if (end < 0) return true // line continues into the next chunk; accept
  const line = buf.subarray(start, Math.min(end, start + 300)).toString('latin1')
  return /^From \S*\s.*\d{1,2}:\d{2}/.test(line) || /^From \S+\s*\r?$/.test(line)
}

/** Strips the From_ separator line and undoes mboxrd ">From " quoting. */
function cleanRaw(raw: Buffer): Buffer {
  if (raw.subarray(0, 5).toString() === 'From ') {
    const nl = raw.indexOf(NL)
    raw = nl >= 0 ? raw.subarray(nl + 1) : Buffer.alloc(0)
  }
  let i = raw.indexOf(GT_FROM)
  if (i < 0) return raw
  const parts: Buffer[] = []
  let last = 0
  while (i >= 0) {
    let s = i
    while (s > 0 && raw[s - 1] === 0x3e) s--
    if (s === 0 || raw[s - 1] === NL) {
      parts.push(raw.subarray(last, s))
      last = s + 1
    }
    i = raw.indexOf(GT_FROM, i + 1)
  }
  parts.push(raw.subarray(last))
  return Buffer.concat(parts)
}

function flatten(list?: PMAddress[] | PMAddress): Address[] {
  if (!list) return []
  const arr = Array.isArray(list) ? list : [list]
  const out: Address[] = []
  for (const a of arr) {
    if (a.group) for (const g of a.group) out.push({ name: g.name || '', address: (g.address || '').toLowerCase() })
    else if (a.address || a.name) out.push({ name: a.name || '', address: (a.address || '').toLowerCase() })
  }
  return out
}

function header(email: Email, key: string): string | undefined {
  return email.headers.find((h) => h.key === key)?.value
}

function parseLabels(value?: string): string[] {
  if (!value) return []
  const out: string[] = []
  const re = /"([^"]*)"|([^,]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(value))) {
    const l = (m[1] ?? m[2]).trim()
    if (l) out.push(l)
  }
  return out
}

function indexMessage(id: number, email: Email, offset: number, length: number): Entry {
  const from = flatten(email.from)[0] ?? { name: '', address: '' }
  const labels = parseLabels(header(email, 'x-gmail-labels'))
  const lowerLabels = labels.map((l) => l.toLowerCase())

  let unread: boolean | null = null
  let starred: boolean | null = null
  if (labels.length) {
    unread = lowerLabels.includes('unread')
    starred = lowerLabels.includes('starred')
  }
  const moz = header(email, 'x-mozilla-status')
  if (moz && /^[0-9a-f]+$/i.test(moz.trim())) {
    const flags = parseInt(moz.trim(), 16)
    unread = (flags & 0x1) === 0
    starred = (flags & 0x4) !== 0
  }
  const status = header(email, 'status')
  if (unread === null && status) unread = !status.includes('R')

  const subject = (email.subject ?? '').trim()
  const text = email.text?.trim() ? email.text : email.html ? htmlToText(email.html) : ''
  const snippet = text
    .replace(/^>.*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)

  const attachments: AttachmentMeta[] = email.attachments.map((a, index) => {
    const size =
      typeof a.content === 'string' ? Buffer.byteLength(a.content) : (a.content as ArrayBuffer).byteLength
    const ext = a.mimeType === 'text/calendar' ? '.ics' : a.mimeType === 'message/rfc822' ? '.eml' : ''
    return {
      index,
      filename: a.filename || `attachment-${index + 1}${ext}`,
      mimeType: a.mimeType,
      size,
      inline: !!a.contentId && (a.related === true || a.disposition === 'inline') && a.mimeType.startsWith('image/'),
      contentId: a.contentId?.replace(/^<|>$/g, '')
    }
  })

  const dateMs = email.date ? Date.parse(email.date) : NaN
  const listId = header(email, 'list-id') ?? null
  const precedence = header(email, 'precedence')?.toLowerCase()

  const meta: MessageMeta = {
    id,
    from,
    to: flatten(email.to),
    cc: flatten(email.cc),
    subject,
    date: Number.isNaN(dateMs) ? null : dateMs,
    size: length,
    snippet,
    attachments,
    labels,
    listId: listId ? listId.replace(/\s+/g, ' ').trim() : null,
    isNewsletter:
      !!listId || !!header(email, 'list-unsubscribe') || precedence === 'bulk' || precedence === 'list',
    isReply: !!email.inReplyTo || /^\s*(re|aw|sv|antw)\s*(\[\d+\])?\s*:/i.test(subject),
    isForward: /^\s*(fwd?|fw|wg|tr|rv)\s*:/i.test(subject),
    unread,
    starred,
    hasHtml: !!email.html
  }

  return {
    meta,
    offset,
    length,
    body: text.slice(0, BODY_INDEX_LIMIT).toLowerCase(),
    headers: email.headers.map((h) => ({ key: h.key, value: h.value })),
    hasCalendar: email.attachments.some((a) => a.mimeType === 'text/calendar' || /\.ics$/i.test(a.filename ?? ''))
  }
}
