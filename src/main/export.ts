import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Address, ExportFormat, MessageFull } from '@shared/types'
import { formatBytes } from '@shared/attachments'
import type { Mailbox } from './mbox'
import { escapeHtml, htmlToText } from './text'

const fmtAddr = (a: Address) => (a.name ? `${a.name} <${a.address}>` : a.address)
const fmtList = (list: Address[]) => list.map(fmtAddr).join(', ')
const fmtDate = (d: number | null) =>
  d == null ? '' : new Date(d).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })

export function replaceCids(html: string, images: Record<string, string>): string {
  return html.replace(/cid:([^"'\s)>]+)/gi, (m, cid: string) => images[cid] ?? images[decodeURIComponent(cid)] ?? m)
}

function headerRows(msg: MessageFull): [string, string][] {
  const rows: [string, string][] = [['From', fmtAddr(msg.from)]]
  if (msg.to.length) rows.push(['To', fmtList(msg.to)])
  if (msg.cc.length) rows.push(['Cc', fmtList(msg.cc)])
  if (msg.bcc.length) rows.push(['Bcc', fmtList(msg.bcc)])
  rows.push(['Date', fmtDate(msg.date)])
  rows.push(['Subject', msg.subject || '(no subject)'])
  const files = msg.attachments.filter((a) => !a.inline)
  if (files.length) rows.push(['Attachments', files.map((a) => `${a.filename} (${formatBytes(a.size)})`).join(', ')])
  return rows
}

export function toText(msg: MessageFull): string {
  const head = headerRows(msg)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')
  const body = msg.text?.trim() ? msg.text : msg.html ? htmlToText(msg.html) : ''
  return `${head}\n\n${body.replace(/\r\n/g, "\n").trimEnd()}\n`
}

export function toHtml(msg: MessageFull): string {
  const rows = headerRows(msg)
    .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`)
    .join('')
  let body: string
  if (msg.html) {
    const html = replaceCids(msg.html, msg.inlineImages)
    // Keep the email's own markup but drop scripts and the outer document shell.
    body = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<!doctype[^>]*>/i, '')
      .replace(/<\/?(html|body)[^>]*>/gi, '')
      .replace(/<head[^>]*>([\s\S]*?)<\/head>/i, (_m, head: string) =>
        (head.match(/<style[\s\S]*?<\/style>/gi) ?? []).join('\n')
      )
  } else {
    body = `<pre class="plain">${escapeHtml(msg.text ?? '')}</pre>`
  }
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(msg.subject || '(no subject)')}</title>
<style>
  .mbox-export-header { font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; max-width: 960px; margin: 24px auto 0; padding: 0 16px 16px; border-bottom: 1px solid #e4e4e7; }
  .mbox-export-header h1 { font-size: 20px; margin: 0 0 12px; }
  .mbox-export-header table { border-collapse: collapse; }
  .mbox-export-header th { text-align: left; color: #71717a; font-weight: 500; padding: 2px 16px 2px 0; vertical-align: top; white-space: nowrap; }
  .mbox-export-header td { padding: 2px 0; word-break: break-word; }
  .mbox-export-body { max-width: 960px; margin: 16px auto; padding: 0 16px; }
  .mbox-export-body pre.plain { white-space: pre-wrap; word-wrap: break-word; font: 14px/1.55 ui-monospace, Menlo, Consolas, monospace; }
</style>
</head>
<body>
<div class="mbox-export-header"><h1>${escapeHtml(msg.subject || '(no subject)')}</h1><table>${rows}</table></div>
<div class="mbox-export-body">
${body}
</div>
</body>
</html>
`
}

export async function renderExport(box: Mailbox, id: number, format: ExportFormat): Promise<Buffer | string> {
  if (format === 'eml') return box.raw(id)
  const full = await box.full(id)
  return format === 'html' ? toHtml(full) : toText(full)
}

export function sanitizeFilename(name: string, fallback = 'untitled'): string {
  const clean = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 120)
  return clean || fallback
}

export function exportBaseName(subject: string, date: number | null): string {
  const d = date != null ? new Date(date) : null
  const prefix = d
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} `
    : ''
  return sanitizeFilename(prefix + (subject || 'no subject'))
}

export async function exportMany(
  box: Mailbox,
  ids: number[],
  format: ExportFormat,
  dir: string,
  onProgress: (done: number) => void
): Promise<number> {
  const used = new Set<string>()
  const ext = format === 'html' ? 'html' : format === 'text' ? 'txt' : 'eml'
  let done = 0
  for (const id of ids) {
    const meta = box.get(id)?.meta
    if (!meta) continue
    let base = exportBaseName(meta.subject, meta.date)
    let name = `${base}.${ext}`
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).${ext}`
    used.add(name.toLowerCase())
    await writeFile(join(dir, name), await renderExport(box, id, format))
    done++
    if (done % 10 === 0) onProgress(done)
  }
  onProgress(done)
  return done
}
