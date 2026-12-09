export type AttachmentCategory =
  | 'image'
  | 'pdf'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'audio'
  | 'video'
  | 'calendar'
  | 'text'
  | 'email'
  | 'other'

export const ATTACHMENT_CATEGORIES: { value: AttachmentCategory; label: string }[] = [
  { value: 'image', label: 'Image' },
  { value: 'pdf', label: 'PDF' },
  { value: 'document', label: 'Document' },
  { value: 'spreadsheet', label: 'Spreadsheet' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'archive', label: 'Archive' },
  { value: 'audio', label: 'Audio' },
  { value: 'video', label: 'Video' },
  { value: 'calendar', label: 'Calendar invite' },
  { value: 'text', label: 'Text / code' },
  { value: 'email', label: 'Email' },
  { value: 'other', label: 'Other' }
]

const EXT: Record<string, AttachmentCategory> = {
  pdf: 'pdf',
  doc: 'document', docx: 'document', odt: 'document', rtf: 'document', pages: 'document',
  xls: 'spreadsheet', xlsx: 'spreadsheet', ods: 'spreadsheet', csv: 'spreadsheet', numbers: 'spreadsheet', tsv: 'spreadsheet',
  ppt: 'presentation', pptx: 'presentation', odp: 'presentation', key: 'presentation',
  zip: 'archive', rar: 'archive', '7z': 'archive', gz: 'archive', tgz: 'archive', tar: 'archive', bz2: 'archive', xz: 'archive',
  ics: 'calendar', vcs: 'calendar',
  txt: 'text', md: 'text', json: 'text', xml: 'text', log: 'text', html: 'text', htm: 'text', js: 'text', ts: 'text', css: 'text', py: 'text', yml: 'text', yaml: 'text', sh: 'text', vcf: 'text',
  eml: 'email', msg: 'email',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image', heic: 'image', bmp: 'image', tif: 'image', tiff: 'image', avif: 'image', ico: 'image',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', flac: 'audio', aac: 'audio',
  mp4: 'video', mov: 'video', webm: 'video', avi: 'video', mkv: 'video', m4v: 'video'
}

export function extensionOf(filename: string): string {
  const i = filename.lastIndexOf('.')
  return i >= 0 ? filename.slice(i + 1).toLowerCase() : ''
}

export function categorize(mimeType: string, filename: string): AttachmentCategory {
  const byExt = EXT[extensionOf(filename)]
  if (byExt) return byExt
  const m = (mimeType || '').toLowerCase()
  if (m.startsWith('image/')) return 'image'
  if (m.startsWith('audio/')) return 'audio'
  if (m.startsWith('video/')) return 'video'
  if (m === 'application/pdf') return 'pdf'
  if (m === 'text/calendar' || m === 'application/ics') return 'calendar'
  if (m === 'message/rfc822') return 'email'
  if (m.includes('spreadsheet') || m.includes('excel')) return 'spreadsheet'
  if (m.includes('presentation') || m.includes('powerpoint')) return 'presentation'
  if (m.includes('word') || m.includes('opendocument.text')) return 'document'
  if (m.includes('zip') || m.includes('compressed') || m.includes('tar')) return 'archive'
  if (m.startsWith('text/')) return 'text'
  return 'other'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}

/** Parses "5mb", "200 KB", "1.5G", or a plain number (KB). */
export function parseSize(input: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*([kmgt]?)b?\s*$/i.exec(input)
  if (!m) return null
  const n = parseFloat(m[1])
  const unit = m[2].toLowerCase()
  const mult = unit === 'g' ? 1024 ** 3 : unit === 'm' ? 1024 ** 2 : unit === 't' ? 1024 ** 4 : 1024
  return Math.round(n * mult)
}
