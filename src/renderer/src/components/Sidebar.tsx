import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowBendUpLeftIcon,
  ArrowBendUpRightIcon,
  CalendarDotsIcon,
  CaretRightIcon,
  EnvelopeSimpleIcon,
  EyeSlashIcon,
  FolderOpenIcon,
  GlobeSimpleIcon,
  NewspaperIcon,
  PaperclipIcon,
  StarIcon,
  TagIcon,
  TrayIcon,
  XIcon
} from '@phosphor-icons/react'
import type { FilterRule, MessageMeta } from '@shared/types'
import { categorize, formatBytes, type AttachmentCategory, ATTACHMENT_CATEGORIES } from '@shared/attachments'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { displayName, domainOf } from '@/lib/format'
import { useMail } from '@/state'
import { Avatar } from './Avatar'
import { CategoryIcon, CATEGORY_COLORS } from './AttachmentIcon'

// Gmail system labels already covered by the quick views above.
const QUICK_LABELS = new Set(['unread', 'starred', 'opened'])

type FacetRule = Omit<FilterRule, 'id' | 'exclude'>

interface Facets {
  kinds: { value: string; label: string; icon: ReactNode; count: number }[]
  labels: [string, number][]
  senders: { address: string; name: string; count: number }[]
  domains: [string, number][]
  types: [AttachmentCategory, number][]
  years: [number, number][]
}

function computeFacets(msgs: MessageMeta[]): Facets {
  const labels = new Map<string, number>()
  const senders = new Map<string, { address: string; name: string; count: number }>()
  const domains = new Map<string, number>()
  const types = new Map<AttachmentCategory, number>()
  const years = new Map<number, number>()
  let unread = 0,
    starred = 0,
    attachments = 0,
    newsletters = 0,
    replies = 0,
    forwards = 0,
    calendar = 0

  for (const m of msgs) {
    for (const l of m.labels) if (!QUICK_LABELS.has(l.toLowerCase())) labels.set(l, (labels.get(l) ?? 0) + 1)
    const key = m.from.address || m.from.name
    if (key) {
      const s = senders.get(key)
      if (s) {
        s.count++
        if (!s.name && m.from.name) s.name = m.from.name
      } else senders.set(key, { address: m.from.address, name: m.from.name, count: 1 })
    }
    const d = domainOf(m.from.address)
    if (d) domains.set(d, (domains.get(d) ?? 0) + 1)
    const cats = new Set<AttachmentCategory>()
    let hasFile = false
    for (const a of m.attachments) {
      if (a.inline) continue
      hasFile = true
      cats.add(categorize(a.mimeType, a.filename))
    }
    for (const c of cats) types.set(c, (types.get(c) ?? 0) + 1)
    if (hasFile) attachments++
    if (cats.has('calendar')) calendar++
    if (m.unread) unread++
    if (m.starred) starred++
    if (m.isNewsletter) newsletters++
    if (m.isReply) replies++
    if (m.isForward) forwards++
    if (m.date != null) {
      const y = new Date(m.date).getFullYear()
      years.set(y, (years.get(y) ?? 0) + 1)
    }
  }

  const kinds = [
    { value: 'unread', label: 'Unread', icon: <EnvelopeSimpleIcon />, count: unread },
    { value: 'starred', label: 'Starred', icon: <StarIcon />, count: starred },
    { value: 'attachments', label: 'Attachments', icon: <PaperclipIcon />, count: attachments },
    { value: 'newsletter', label: 'Newsletters', icon: <NewspaperIcon />, count: newsletters },
    { value: 'calendar', label: 'Invites', icon: <CalendarDotsIcon />, count: calendar },
    { value: 'reply', label: 'Replies', icon: <ArrowBendUpLeftIcon />, count: replies },
    { value: 'forward', label: 'Forwards', icon: <ArrowBendUpRightIcon />, count: forwards }
  ].filter((k) => k.count > 0)

  const byCount = <T,>(a: [T, number], b: [T, number]) => b[1] - a[1]
  return {
    kinds,
    labels: [...labels].sort(byCount),
    senders: [...senders.values()].sort((a, b) => b.count - a.count),
    domains: [...domains].sort(byCount),
    types: [...types].sort(byCount),
    years: [...years].sort((a, b) => b[0] - a[0])
  }
}

export function Sidebar({ onBrowse, onClose }: { onBrowse: () => void; onClose: () => void }) {
  const { info, byId, query, clearFilters } = useMail()
  const facets = useMemo(() => computeFacets(byId), [byId])
  const isMac = window.api.platform === 'darwin'
  const unfiltered = query.rules.length === 0 && !query.search.trim()

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className={cn('drag flex h-11 shrink-0 items-center justify-end gap-0.5 px-2', isMac && 'pl-20')}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="no-drag text-muted-foreground" onClick={onBrowse}>
              <FolderOpenIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Open…</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="no-drag text-muted-foreground" onClick={onClose}>
              <XIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Close mailbox</TooltipContent>
        </Tooltip>
      </div>

      <div className="px-4 pt-1 pb-3">
        <div className="truncate text-sm font-semibold" title={info.path}>
          {info.name.replace(/\.(mbox|mbx)$/i, '')}
        </div>
        <div className="text-xs tabular-nums text-muted-foreground">
          {info.messages.length.toLocaleString()} messages · {formatBytes(info.size)}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 px-2 pb-6">
          <div className="flex flex-col gap-px">
            <button
              onClick={clearFilters}
              className={cn(
                'flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors hover:bg-sidebar-accent [&_svg]:size-4 [&_svg]:text-muted-foreground',
                unfiltered && 'bg-sidebar-accent font-medium'
              )}
            >
              <TrayIcon />
              <span className="flex-1 text-left">All mail</span>
              <span className="text-xs tabular-nums text-muted-foreground">{byId.length.toLocaleString()}</span>
            </button>
            {facets.kinds.map((k) => (
              <FacetRow
                key={k.value}
                rule={{ field: 'kind', op: 'is', value: k.value }}
                icon={k.icon}
                label={k.label}
                count={k.count}
              />
            ))}
          </div>

          {facets.labels.length > 0 && (
            <Section title="Labels" items={facets.labels} initial={10}>
              {([label, count]) => (
                <FacetRow
                  key={label}
                  rule={{ field: 'label', op: 'is', value: label }}
                  icon={<TagIcon />}
                  label={label}
                  count={count}
                />
              )}
            </Section>
          )}

          <Section title="Senders" items={facets.senders} initial={8}>
            {(s) => (
              <FacetRow
                key={s.address || s.name}
                rule={s.address ? { field: 'from', op: 'is', value: s.address } : { field: 'from', op: 'contains', value: s.name }}
                icon={<Avatar address={s} className="size-5 text-[8px]" />}
                label={displayName(s)}
                title={s.address}
                count={s.count}
              />
            )}
          </Section>

          <Section title="Domains" items={facets.domains} initial={6}>
            {([domain, count]) => (
              <FacetRow
                key={domain}
                rule={{ field: 'domain', op: 'is', value: domain }}
                icon={<GlobeSimpleIcon />}
                label={domain}
                count={count}
              />
            )}
          </Section>

          {facets.types.length > 0 && (
            <Section title="Attachments" items={facets.types} initial={12}>
              {([type, count]) => (
                <FacetRow
                  key={type}
                  rule={{ field: 'attachmentType', op: 'is', value: type }}
                  icon={<CategoryIcon category={type} className={CATEGORY_COLORS[type]} />}
                  label={ATTACHMENT_CATEGORIES.find((c) => c.value === type)?.label ?? type}
                  count={count}
                />
              )}
            </Section>
          )}

          {facets.years.length > 1 && (
            <Section title="Years" items={facets.years} initial={6}>
              {([year, count]) => (
                <FacetRow
                  key={year}
                  rule={{ field: 'date', op: 'between', value: `${year}-01-01`, value2: `${year}-12-31` }}
                  icon={<CalendarDotsIcon />}
                  label={String(year)}
                  count={count}
                />
              )}
            </Section>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function Section<T>({
  title,
  items,
  initial,
  children
}: {
  title: string
  items: T[]
  initial: number
  children: (item: T) => ReactNode
}) {
  const [open, setOpen] = useState(true)
  const [more, setMore] = useState(false)
  const shown = more ? items.slice(0, 200) : items.slice(0, initial)
  return (
    <div className="flex flex-col gap-px">
      <button
        onClick={() => setOpen(!open)}
        className="group flex h-7 items-center gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {title}
        <CaretRightIcon
          weight="bold"
          className={cn('size-2.5 opacity-0 transition-all group-hover:opacity-100', open && 'rotate-90')}
        />
      </button>
      {open && (
        <>
          {shown.map(children)}
          {items.length > initial && (
            <button
              onClick={() => setMore(!more)}
              className="h-7 rounded-md px-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {more ? 'Show less' : `Show ${Math.min(items.length, 200) - initial} more`}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function FacetRow({
  rule,
  icon,
  label,
  count,
  title
}: {
  rule: FacetRule
  icon: ReactNode
  label: string
  count: number
  title?: string
}) {
  const { toggleFacet, facetState } = useMail()
  const state = facetState(rule)
  return (
    <div
      className={cn(
        'group relative flex h-8 items-center rounded-md text-sm transition-colors hover:bg-sidebar-accent',
        state === 'include' && 'bg-primary/10 text-primary hover:bg-primary/15',
        state === 'exclude' && 'bg-exclude/10 text-exclude hover:bg-exclude/15'
      )}
    >
      <button
        title={title}
        onClick={() => toggleFacet(rule, false)}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 px-2 text-left [&_svg]:size-4 [&_svg]:shrink-0 [&>svg]:opacity-70"
      >
        {icon}
        <span className={cn('min-w-0 flex-1 truncate', state === 'exclude' && 'line-through decoration-1')}>{label}</span>
        <span
          className={cn(
            'text-xs tabular-nums text-muted-foreground group-hover:opacity-0',
            state === 'include' && 'text-primary/80',
            state === 'exclude' && 'opacity-0'
          )}
        >
          {count.toLocaleString()}
        </span>
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => toggleFacet(rule, true)}
            className={cn(
              'absolute right-1 flex size-6 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-background/60 hover:text-exclude',
              state === 'exclude' && 'text-exclude opacity-100'
            )}
          >
            <EyeSlashIcon className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{state === 'exclude' ? 'Stop hiding' : 'Hide these'}</TooltipContent>
      </Tooltip>
    </div>
  )
}
