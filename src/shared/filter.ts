import type { Address, FilterField, FilterOp, FilterQuery, FilterRule, MessageMeta } from './types'
import { categorize, parseSize } from './attachments'

/** Everything the filter engine needs to know about one message. */
export interface IndexedMessage {
  meta: MessageMeta
  /** Lower-cased plain-text body (truncated). */
  body: string
  /** Headers with lower-cased keys. */
  headers: { key: string; value: string }[]
  hasCalendar: boolean
}

export const KINDS = [
  { value: 'attachments', label: 'Has attachments' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
  { value: 'starred', label: 'Starred' },
  { value: 'reply', label: 'Reply' },
  { value: 'forward', label: 'Forward' },
  { value: 'newsletter', label: 'Newsletter / mailing list' },
  { value: 'calendar', label: 'Calendar invite' },
  { value: 'html', label: 'HTML' },
  { value: 'plain', label: 'Plain text only' },
  { value: 'nosubject', label: 'No subject' }
] as const

export type Kind = (typeof KINDS)[number]['value']

export interface FieldDef {
  value: FilterField
  label: string
  ops: FilterOp[]
  input: 'text' | 'date' | 'size' | 'attachmentType' | 'kind' | 'label' | 'header'
}

const TEXT_OPS: FilterOp[] = ['contains', 'is', 'startsWith', 'endsWith', 'regex']

export const FIELDS: FieldDef[] = [
  { value: 'from', label: 'From', ops: TEXT_OPS, input: 'text' },
  { value: 'to', label: 'To / Cc', ops: TEXT_OPS, input: 'text' },
  { value: 'participant', label: 'Anyone', ops: TEXT_OPS, input: 'text' },
  { value: 'domain', label: 'Sender domain', ops: ['is', 'contains'], input: 'text' },
  { value: 'subject', label: 'Subject', ops: TEXT_OPS, input: 'text' },
  { value: 'body', label: 'Body', ops: ['contains', 'regex'], input: 'text' },
  { value: 'any', label: 'Anywhere', ops: ['contains', 'regex'], input: 'text' },
  { value: 'date', label: 'Date', ops: ['after', 'before', 'on', 'between', 'lastDays'], input: 'date' },
  { value: 'kind', label: 'Message is', ops: ['is'], input: 'kind' },
  { value: 'attachmentType', label: 'Attachment type', ops: ['is'], input: 'attachmentType' },
  { value: 'attachmentName', label: 'Attachment name', ops: TEXT_OPS, input: 'text' },
  { value: 'size', label: 'Size', ops: ['gt', 'lt'], input: 'size' },
  { value: 'label', label: 'Label / folder', ops: ['is', 'contains'], input: 'label' },
  { value: 'list', label: 'Mailing list', ops: ['contains', 'is'], input: 'text' },
  { value: 'header', label: 'Header', ops: ['contains', 'is', 'regex', 'has'], input: 'header' }
]

export const OP_LABELS: Record<FilterOp, string> = {
  contains: 'contains',
  is: 'is',
  startsWith: 'starts with',
  endsWith: 'ends with',
  regex: 'matches regex',
  before: 'before',
  after: 'after',
  on: 'on',
  between: 'between',
  lastDays: 'in the last',
  gt: 'larger than',
  lt: 'smaller than',
  has: 'exists'
}

export function fieldDef(field: FilterField): FieldDef {
  return FIELDS.find((f) => f.value === field) ?? FIELDS[0]
}

const regexCache = new Map<string, RegExp | null>()
function getRegex(src: string): RegExp | null {
  let re = regexCache.get(src)
  if (re === undefined) {
    try {
      re = new RegExp(src, 'i')
    } catch {
      re = null
    }
    if (regexCache.size > 200) regexCache.clear()
    regexCache.set(src, re)
  }
  return re
}

function textMatch(haystack: string, op: FilterOp, needle: string): boolean {
  if (op === 'regex') {
    const re = getRegex(needle)
    return re ? re.test(haystack) : false
  }
  const h = haystack.toLowerCase()
  const n = needle.toLowerCase().trim()
  switch (op) {
    case 'is':
      return h.trim() === n
    case 'startsWith':
      return h.startsWith(n)
    case 'endsWith':
      return h.endsWith(n)
    default:
      return h.includes(n)
  }
}

function addressMatch(addrs: Address[], op: FilterOp, needle: string): boolean {
  return addrs.some((a) => {
    if (op === 'is' || op === 'startsWith' || op === 'endsWith') {
      return textMatch(a.address, op, needle) || textMatch(a.name, op, needle)
    }
    return textMatch(`${a.name} <${a.address}>`, op, needle)
  })
}

function domainOf(address: string): string {
  const i = address.lastIndexOf('@')
  return i >= 0 ? address.slice(i + 1).toLowerCase() : ''
}

function parseDay(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) {
    const t = Date.parse(value)
    return Number.isNaN(t) ? null : new Date(new Date(t).toDateString()).getTime()
  }
  return new Date(+m[1], +m[2] - 1, +m[3]).getTime()
}

const DAY = 86_400_000

export function matchKind(m: IndexedMessage, kind: string): boolean {
  const meta = m.meta
  switch (kind) {
    case 'attachments':
      return meta.attachments.some((a) => !a.inline)
    case 'unread':
      return meta.unread === true
    case 'read':
      return meta.unread === false
    case 'starred':
      return meta.starred === true
    case 'reply':
      return meta.isReply
    case 'forward':
      return meta.isForward
    case 'newsletter':
      return meta.isNewsletter
    case 'calendar':
      return m.hasCalendar
    case 'html':
      return meta.hasHtml
    case 'plain':
      return !meta.hasHtml
    case 'nosubject':
      return !meta.subject.trim()
    default:
      return false
  }
}

export function matchRule(m: IndexedMessage, rule: FilterRule): boolean {
  const { meta } = m
  const v = rule.value
  switch (rule.field) {
    case 'from':
      return addressMatch([meta.from], rule.op, v)
    case 'to':
      return addressMatch([...meta.to, ...meta.cc], rule.op, v)
    case 'participant':
      return addressMatch([meta.from, ...meta.to, ...meta.cc], rule.op, v)
    case 'domain': {
      const d = domainOf(meta.from.address)
      const n = v.toLowerCase().trim().replace(/^@/, '')
      if (rule.op === 'is') return d === n || d.endsWith('.' + n)
      return d.includes(n)
    }
    case 'subject':
      return textMatch(meta.subject, rule.op, v)
    case 'body':
      return rule.op === 'regex' ? textMatch(m.body, 'regex', v) : m.body.includes(v.toLowerCase().trim())
    case 'any': {
      if (rule.op === 'regex') {
        return (
          textMatch(meta.subject, 'regex', v) ||
          addressMatch([meta.from, ...meta.to, ...meta.cc], 'regex', v) ||
          textMatch(m.body, 'regex', v) ||
          meta.attachments.some((a) => textMatch(a.filename, 'regex', v))
        )
      }
      const n = v.toLowerCase().trim()
      return (
        meta.subject.toLowerCase().includes(n) ||
        addressMatch([meta.from, ...meta.to, ...meta.cc], 'contains', n) ||
        m.body.includes(n) ||
        meta.attachments.some((a) => a.filename.toLowerCase().includes(n))
      )
    }
    case 'date': {
      const d = meta.date
      if (d == null) return false
      if (rule.op === 'lastDays') {
        const n = parseFloat(v)
        return Number.isFinite(n) && d >= Date.now() - n * DAY
      }
      const day = parseDay(v)
      if (day == null) return false
      if (rule.op === 'after') return d >= day
      if (rule.op === 'before') return d < day
      if (rule.op === 'on') return d >= day && d < day + DAY
      if (rule.op === 'between') {
        const end = rule.value2 ? parseDay(rule.value2) : null
        return d >= day && (end == null || d < end + DAY)
      }
      return false
    }
    case 'kind':
      return matchKind(m, v)
    case 'attachmentType':
      return meta.attachments.some((a) => !a.inline && categorize(a.mimeType, a.filename) === v)
    case 'attachmentName':
      return meta.attachments.some((a) => textMatch(a.filename, rule.op, v))
    case 'size': {
      const bytes = parseSize(v)
      if (bytes == null) return false
      return rule.op === 'gt' ? meta.size > bytes : meta.size < bytes
    }
    case 'label':
      return meta.labels.some((l) => textMatch(l, rule.op, v))
    case 'list':
      return meta.listId != null && textMatch(meta.listId, rule.op, v)
    case 'header': {
      const name = (rule.value2 ?? '').toLowerCase().trim()
      const hs = m.headers.filter((h) => h.key === name)
      if (rule.op === 'has') return hs.length > 0
      return hs.some((h) => textMatch(h.value, rule.op, v))
    }
    default:
      return false
  }
}

/** Rules whose value is still empty are ignored rather than matching nothing. */
export function isRuleComplete(rule: FilterRule): boolean {
  if (rule.field === 'header') return !!rule.value2?.trim() && (rule.op === 'has' || !!rule.value.trim())
  return !!rule.value.trim()
}

/**
 * Parses Gmail-style search syntax into rules, e.g.
 * `invoice from:stripe -from:calendar has:attachment after:2024-01-01 larger:2mb`.
 */
export function parseSearch(input: string): FilterRule[] {
  const rules: FilterRule[] = []
  const re = /(-?)(?:([a-z]+):)?(?:"([^"]*)"|(\S+))/gi
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(input))) {
    const exclude = m[1] === '-'
    const key = m[2]?.toLowerCase()
    const value = m[3] ?? m[4] ?? ''
    if (!value) continue
    const id = `q${i++}`
    const push = (field: FilterField, op: FilterOp, val: string, value2?: string) =>
      rules.push({ id, field, op, value: val, value2, exclude })
    switch (key) {
      case 'from':
        push('from', 'contains', value)
        break
      case 'to':
      case 'cc':
        push('to', 'contains', value)
        break
      case 'subject':
        push('subject', 'contains', value)
        break
      case 'body':
        push('body', 'contains', value)
        break
      case 'domain':
        push('domain', 'is', value)
        break
      case 'label':
      case 'in':
        push('label', 'contains', value)
        break
      case 'list':
        push('list', 'contains', value)
        break
      case 'filename':
        push('attachmentName', 'contains', value)
        break
      case 'type':
        push('attachmentType', 'is', value.toLowerCase())
        break
      case 'has':
        if (/^attach/i.test(value)) push('kind', 'is', 'attachments')
        else push('attachmentType', 'is', value.toLowerCase())
        break
      case 'is':
        push('kind', 'is', value.toLowerCase())
        break
      case 'before':
      case 'after':
      case 'on':
        push('date', key, value)
        break
      case 'newer':
        push('date', 'lastDays', value.replace(/d$/i, ''))
        break
      case 'larger':
        push('size', 'gt', value)
        break
      case 'smaller':
        push('size', 'lt', value)
        break
      default:
        // Unknown "key:" — treat the whole token as plain text.
        push('any', 'contains', key ? `${key}:${value}` : value)
    }
  }
  return rules
}

export function compileFilter(query: Pick<FilterQuery, 'search' | 'rules' | 'match'>) {
  const rules = query.rules.filter(isRuleComplete)
  const includes = rules.filter((r) => !r.exclude)
  const excludes = rules.filter((r) => r.exclude)
  // Sidebar facets of the same field (e.g. two senders) are OR-ed together, like a faceted search.
  const plainIncludes = includes.filter((r) => !r.id.startsWith('facet:'))
  const facetMap = new Map<string, FilterRule[]>()
  for (const r of includes) {
    if (!r.id.startsWith('facet:')) continue
    const key = r.field === 'kind' ? `kind:${r.value}` : r.field
    facetMap.set(key, [...(facetMap.get(key) ?? []), r])
  }
  const facetGroups = [...facetMap.values()]
  const search = parseSearch(query.search)
  const searchIncludes = search.filter((r) => !r.exclude)
  const searchExcludes = search.filter((r) => r.exclude)

  return (m: IndexedMessage): boolean => {
    for (const r of searchIncludes) if (!matchRule(m, r)) return false
    for (const r of searchExcludes) if (matchRule(m, r)) return false
    for (const r of excludes) if (matchRule(m, r)) return false
    if (includes.length === 0) return true
    if (query.match === 'any') return includes.some((r) => matchRule(m, r))
    for (const r of plainIncludes) if (!matchRule(m, r)) return false
    for (const group of facetGroups) if (!group.some((r) => matchRule(m, r))) return false
    return true
  }
}

export function sortMessages(list: MessageMeta[], sort: FilterQuery['sort']): MessageMeta[] {
  const arr = list.slice()
  const name = (a: Address) => (a.name || a.address).toLowerCase()
  switch (sort) {
    case 'date-asc':
      return arr.sort((a, b) => (a.date ?? 0) - (b.date ?? 0))
    case 'from':
      return arr.sort((a, b) => name(a.from).localeCompare(name(b.from)) || (b.date ?? 0) - (a.date ?? 0))
    case 'subject':
      return arr.sort(
        (a, b) => normalizeSubject(a.subject).localeCompare(normalizeSubject(b.subject)) || (b.date ?? 0) - (a.date ?? 0)
      )
    case 'size-desc':
      return arr.sort((a, b) => b.size - a.size)
    default:
      return arr.sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
  }
}

export function normalizeSubject(s: string): string {
  return s.replace(/^\s*((re|fwd?|fw|aw|wg|sv|tr)\s*(\[\d+\])?\s*:\s*)+/i, '').toLowerCase()
}
