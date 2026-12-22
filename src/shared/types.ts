export interface Address {
  name: string
  address: string
}

export interface AttachmentMeta {
  index: number
  filename: string
  mimeType: string
  size: number
  inline: boolean
  contentId?: string
}

/** Lightweight per-message metadata sent to the renderer for list display. */
export interface MessageMeta {
  id: number
  from: Address
  to: Address[]
  cc: Address[]
  subject: string
  date: number | null
  size: number
  snippet: string
  attachments: AttachmentMeta[]
  labels: string[]
  listId: string | null
  isNewsletter: boolean
  isReply: boolean
  isForward: boolean
  unread: boolean | null
  starred: boolean | null
  hasHtml: boolean
}

export interface MessageFull {
  id: number
  from: Address
  to: Address[]
  cc: Address[]
  bcc: Address[]
  replyTo: Address[]
  subject: string
  date: number | null
  html: string | null
  text: string | null
  attachments: AttachmentMeta[]
  headers: { key: string; value: string }[]
  /** Inline (cid:) images keyed by content id, as data URLs. */
  inlineImages: Record<string, string>
}

export interface MboxInfo {
  path: string
  name: string
  size: number
  messages: MessageMeta[]
}

export type FilterField =
  | 'any'
  | 'from'
  | 'to'
  | 'participant'
  | 'subject'
  | 'body'
  | 'domain'
  | 'date'
  | 'attachmentName'
  | 'attachmentType'
  | 'size'
  | 'label'
  | 'list'
  | 'kind'
  | 'header'

export type FilterOp =
  | 'contains'
  | 'is'
  | 'startsWith'
  | 'endsWith'
  | 'regex'
  | 'before'
  | 'after'
  | 'on'
  | 'between'
  | 'lastDays'
  | 'gt'
  | 'lt'
  | 'has'

export interface FilterRule {
  id: string
  field: FilterField
  op: FilterOp
  value: string
  /** Secondary value (end of a date range, or header name for header rules). */
  value2?: string
  exclude: boolean
}

export type SortKey = 'date-desc' | 'date-asc' | 'from' | 'subject' | 'size-desc'

export interface FilterQuery {
  search: string
  rules: FilterRule[]
  match: 'all' | 'any'
  sort: SortKey
}

export interface LoadProgress {
  bytes: number
  total: number
  count: number
}

export type ExportFormat = 'html' | 'text' | 'eml'

export interface UpdateInfo {
  version: string
  currentVersion: string
  /** GitHub release page, for release notes and manual downloads. */
  releaseUrl: string
}

export type UpdateProgress = { phase: 'downloading'; received: number; total: number } | { phase: 'installing' }
