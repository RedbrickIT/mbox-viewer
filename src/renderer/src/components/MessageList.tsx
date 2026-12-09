import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  ArrowsDownUpIcon,
  CircleNotchIcon,
  DownloadSimpleIcon,
  EyeSlashIcon,
  FunnelSimpleIcon,
  MagnifyingGlassIcon,
  PaperclipIcon,
  PlusIcon,
  SidebarSimpleIcon,
  StarIcon,
  XIcon
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { ExportFormat, FilterQuery, FilterRule, MessageMeta } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { displayName, formatListDate } from '@/lib/format'
import { useMail } from '@/state'
import { Avatar } from './Avatar'
import { FilterEditor, describeRule, newRule } from './FilterEditor'

const SORTS: { value: FilterQuery['sort']; label: string }[] = [
  { value: 'date-desc', label: 'Newest first' },
  { value: 'date-asc', label: 'Oldest first' },
  { value: 'from', label: 'Sender' },
  { value: 'subject', label: 'Subject' },
  { value: 'size-desc', label: 'Largest first' }
]

const ROW_HEIGHT = 84

export function MessageList({
  onToggleSidebar,
  sidebarCollapsed
}: {
  onToggleSidebar: () => void
  sidebarCollapsed: boolean
}) {
  const { query, setSearch, results, byId, selected, select, filtering } = useMail()
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const isMac = window.api.platform === 'darwin'

  const virtualizer = useVirtualizer({
    count: results.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12
  })

  // Keyboard: ↑/↓ or j/k to move, ⌘F / Ctrl+F / "/" to search, Esc to clear search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }
      if (e.key === '/' && !typing) {
        e.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (document.querySelector('[role="dialog"],[role="menu"],[role="listbox"]')) return
      if (typing && target !== searchRef.current) return
      const down = e.key === 'ArrowDown' || (!typing && e.key === 'j')
      const up = e.key === 'ArrowUp' || (!typing && e.key === 'k')
      if (!down && !up) return
      e.preventDefault()
      if (!results.length) return
      const i = selected == null ? -1 : results.indexOf(selected)
      const next = down ? Math.min(results.length - 1, i + 1) : Math.max(0, i - 1)
      select(results[next])
      virtualizer.scrollToIndex(next, { align: 'auto' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [results, selected, select, virtualizer])

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className={cn('drag flex h-11 shrink-0 items-center gap-1.5 px-2', sidebarCollapsed && isMac && 'pl-20')}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="no-drag text-muted-foreground" onClick={onToggleSidebar}>
              <SidebarSimpleIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Toggle sidebar</TooltipContent>
        </Tooltip>
        <div className="no-drag relative flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            value={query.search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearch('')
                searchRef.current?.blur()
              }
            }}
            placeholder="Search"
            spellCheck={false}
            className="h-8 w-full rounded-md border border-transparent bg-muted/70 pr-14 pl-8 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:bg-background focus:ring-3 focus:ring-ring/30"
          />
          <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
            {filtering && <CircleNotchIcon className="size-3.5 animate-spin text-muted-foreground" />}
            {query.search ? (
              <button onClick={() => setSearch('')} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
                <XIcon className="size-3.5" />
              </button>
            ) : (
              !filtering && <Kbd className="pointer-events-none">{isMac ? '⌘F' : 'Ctrl F'}</Kbd>
            )}
          </div>
        </div>
        <AddFilterButton />
      </div>

      <FilterChips />

      <ListToolbar />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" tabIndex={-1}>
        {results.length === 0 && !filtering ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 pb-16 text-sm text-muted-foreground">
            <MagnifyingGlassIcon className="size-8 opacity-40" />
            No matches
          </div>
        ) : (
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((v) => {
              const m = byId[results[v.index]]
              return (
                <div
                  key={m.id}
                  data-index={v.index}
                  className="absolute inset-x-0 px-2"
                  style={{ height: v.size, transform: `translateY(${v.start}px)` }}
                >
                  <MessageRow m={m} active={selected === m.id} onClick={() => select(m.id)} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function MessageRow({ m, active, onClick }: { m: MessageMeta; active: boolean; onClick: () => void }) {
  const files = m.attachments.filter((a) => !a.inline).length
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex h-[calc(100%-2px)] w-full gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
        active ? 'bg-selection' : 'hover:bg-accent/70'
      )}
    >
      {m.unread && <span className="absolute top-1/2 left-1 size-1.5 -translate-y-1/2 rounded-full bg-primary" />}
      <Avatar address={m.from} className="mt-0.5 size-8 text-[11px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-2">
          <span className={cn('min-w-0 flex-1 truncate text-sm', m.unread ? 'font-semibold' : 'font-medium')}>
            {displayName(m.from)}
          </span>
          <span className={cn('shrink-0 text-xs tabular-nums', active ? 'text-primary' : 'text-muted-foreground')}>
            {formatListDate(m.date)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={cn('min-w-0 flex-1 truncate text-[13px]', m.unread && 'font-medium', !m.subject && 'italic text-muted-foreground')}>
            {m.subject || 'No subject'}
          </span>
          {m.starred && <StarIcon weight="fill" className="size-3.5 shrink-0 text-amber-400" />}
          {files > 0 && <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" />}
        </div>
        <span className="truncate text-xs text-muted-foreground">{m.snippet || ' '}</span>
      </div>
    </button>
  )
}

function AddFilterButton() {
  const { upsertRule } = useMail()
  const [open, setOpen] = useState(false)
  const [seed, setSeed] = useState(0)
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setSeed((s) => s + 1)
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Add filter"
              className="no-drag text-muted-foreground data-[state=open]:bg-accent"
            >
              <FunnelSimpleIcon />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Add filter</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-80">
        <FilterEditor
          key={seed}
          initial={newRule()}
          submitLabel="Add filter"
          onSubmit={(r) => {
            upsertRule(r)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function FilterChips() {
  const { query, upsertRule, removeRule, setMatch, clearFilters } = useMail()
  if (query.rules.length === 0) return null
  const includeCount = query.rules.filter((r) => !r.exclude).length
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b px-3 pt-1 pb-2.5">
      {query.rules.map((r) => (
        <FilterChip key={r.id} rule={r} onChange={upsertRule} onRemove={() => removeRule(r.id)} />
      ))}
      {includeCount > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
              Match {query.match}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuRadioGroup value={query.match} onValueChange={(v) => setMatch(v as FilterQuery['match'])}>
              <DropdownMenuRadioItem value="all">Match all</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="any">Match any</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <button
        onClick={clearFilters}
        className="ml-auto h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        Clear
      </button>
    </div>
  )
}

function FilterChip({
  rule,
  onChange,
  onRemove
}: {
  rule: FilterRule
  onChange: (r: FilterRule) => void
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const d = describeRule(rule)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        className={cn(
          'group flex h-6 max-w-full items-center overflow-hidden rounded-md border text-xs transition-colors',
          rule.exclude
            ? 'border-exclude/30 bg-exclude/8 text-exclude'
            : 'border-primary/25 bg-primary/8 text-primary'
        )}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onChange({ ...rule, exclude: !rule.exclude })}
              className="flex h-full items-center pr-0.5 pl-1.5 opacity-80 hover:opacity-100"
            >
              {rule.exclude ? <EyeSlashIcon className="size-3.5" /> : <PlusIcon weight="bold" className="size-3" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{rule.exclude ? 'Hiding matches' : 'Showing matches'}</TooltipContent>
        </Tooltip>
        <PopoverTrigger asChild>
          <button className="flex h-full min-w-0 items-center gap-1 px-1 hover:underline hover:decoration-current/40 hover:underline-offset-2">
            {d.field && <span className="shrink-0 opacity-70">{d.field}</span>}
            {d.op && <span className="shrink-0 opacity-70">{d.op}</span>}
            <span className="truncate font-medium">{d.value}</span>
          </button>
        </PopoverTrigger>
        <button onClick={onRemove} className="flex h-full items-center pr-1.5 pl-0.5 opacity-60 hover:opacity-100">
          <XIcon className="size-3" />
        </button>
      </div>
      <PopoverContent align="start" className="w-80">
        <FilterEditor
          initial={rule}
          submitLabel="Update"
          onSubmit={(r) => {
            onChange(r)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function ListToolbar() {
  const { results, query, setSort, byId } = useMail()
  const total = byId.length
  const filtered = results.length !== total

  const exportAll = async (format: ExportFormat) => {
    const id = toast.loading(`Exporting ${results.length.toLocaleString()} messages…`)
    const off = window.api.onExportProgress((p) =>
      toast.loading(`Exporting ${p.done.toLocaleString()} / ${p.total.toLocaleString()}…`, { id })
    )
    try {
      const res = await window.api.exportMany(results, format)
      if (!res) return toast.dismiss(id)
      toast.success(`Exported ${res.count.toLocaleString()} messages`, {
        id,
        action: { label: 'Show', onClick: () => void window.api.reveal(res.dir) }
      })
    } catch (e) {
      toast.error('Export failed', { id, description: String(e) })
    } finally {
      off()
    }
  }

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 px-4">
      <span className="flex-1 text-xs tabular-nums text-muted-foreground">
        {filtered ? `${results.length.toLocaleString()} of ${total.toLocaleString()}` : `${total.toLocaleString()} messages`}
      </span>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-xs" className="size-7 text-muted-foreground">
                <ArrowsDownUpIcon className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Sort</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuRadioGroup value={query.sort} onValueChange={(v) => setSort(v as FilterQuery['sort'])}>
            {SORTS.map((s) => (
              <DropdownMenuRadioItem key={s.value} value={s.value}>
                {s.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-xs" className="size-7 text-muted-foreground" disabled={!results.length}>
                <DownloadSimpleIcon className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Export {filtered ? 'results' : 'all'}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {results.length.toLocaleString()} messages
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={() => exportAll('html')}>As HTML files</DropdownMenuItem>
          <DropdownMenuItem onClick={() => exportAll('text')}>As text files</DropdownMenuItem>
          <DropdownMenuItem onClick={() => exportAll('eml')}>As .eml files</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
