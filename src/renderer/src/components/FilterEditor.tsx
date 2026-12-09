import { useMemo, useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import type { FilterField, FilterOp, FilterRule } from '@shared/types'
import { FIELDS, KINDS, OP_LABELS, fieldDef, isRuleComplete } from '@shared/filter'
import { ATTACHMENT_CATEGORIES } from '@shared/attachments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { domainOf, uid } from '@/lib/format'
import { useMail } from '@/state'

const FIELD_GROUPS: FilterField[][] = [
  ['from', 'to', 'participant', 'domain'],
  ['subject', 'body', 'any'],
  ['date', 'kind', 'size'],
  ['attachmentType', 'attachmentName'],
  ['label', 'list', 'header']
]

function defaultValue(field: FilterField): string {
  if (field === 'kind') return 'attachments'
  if (field === 'attachmentType') return 'pdf'
  return ''
}

export function newRule(field: FilterField = 'from'): FilterRule {
  return { id: uid(), field, op: fieldDef(field).ops[0], value: defaultValue(field), exclude: false }
}

export function FilterEditor({
  initial,
  onSubmit,
  submitLabel
}: {
  initial: FilterRule
  onSubmit: (rule: FilterRule) => void
  submitLabel: string
}) {
  const [rule, setRule] = useState<FilterRule>(initial)
  const def = fieldDef(rule.field)
  const set = (patch: Partial<FilterRule>) => setRule((r) => ({ ...r, ...patch }))

  const changeField = (field: FilterField) => {
    const d = fieldDef(field)
    const keepValue = d.input === fieldDef(rule.field).input && d.input === 'text'
    setRule((r) => ({
      ...r,
      field,
      op: d.ops.includes(r.op) ? r.op : d.ops[0],
      value: keepValue ? r.value : defaultValue(field),
      value2: undefined
    }))
  }

  const complete = isRuleComplete(rule)
  const submit = () => complete && onSubmit(rule)

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <Select value={rule.field} onValueChange={(v) => changeField(v as FilterField)}>
          <SelectTrigger size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELD_GROUPS.map((group, i) => (
              <div key={i}>
                {i > 0 && <SelectSeparator />}
                {group.map((f) => (
                  <SelectItem key={f} value={f}>
                    {fieldDef(f).label}
                  </SelectItem>
                ))}
              </div>
            ))}
          </SelectContent>
        </Select>
        <Select value={rule.op} onValueChange={(v) => set({ op: v as FilterOp })} disabled={def.ops.length < 2}>
          <SelectTrigger size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {def.ops.map((op) => (
              <SelectItem key={op} value={op}>
                {OP_LABELS[op]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <ValueInput rule={rule} set={set} />

      <div className="flex items-center justify-between gap-2">
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={rule.exclude ? 'exclude' : 'include'}
          onValueChange={(v) => v && set({ exclude: v === 'exclude' })}
        >
          <ToggleGroupItem value="include" className="gap-1.5 px-2.5 text-xs">
            <EyeIcon /> Show
          </ToggleGroupItem>
          <ToggleGroupItem
            value="exclude"
            className="gap-1.5 px-2.5 text-xs data-[state=on]:bg-exclude/10 data-[state=on]:text-exclude"
          >
            <EyeSlashIcon /> Hide
          </ToggleGroupItem>
        </ToggleGroup>
        <Button type="submit" size="sm" disabled={!complete}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function ValueInput({ rule, set }: { rule: FilterRule; set: (p: Partial<FilterRule>) => void }) {
  const def = fieldDef(rule.field)

  if (def.input === 'kind') {
    return (
      <Select value={rule.value} onValueChange={(value) => set({ value })}>
        <SelectTrigger size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {KINDS.map((k) => (
            <SelectItem key={k.value} value={k.value}>
              {k.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  if (def.input === 'attachmentType') {
    return (
      <Select value={rule.value} onValueChange={(value) => set({ value })}>
        <SelectTrigger size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ATTACHMENT_CATEGORIES.map((c) => (
            <SelectItem key={c.value} value={c.value}>
              {c.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  if (def.input === 'date') {
    if (rule.op === 'lastDays') {
      return (
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            type="number"
            min={1}
            className="h-8"
            value={rule.value}
            onChange={(e) => set({ value: e.target.value })}
          />
          <span className="text-sm text-muted-foreground">days</span>
        </div>
      )
    }
    return (
      <div className="flex items-center gap-2">
        <Input type="date" className="h-8" value={/^\d{4}-\d{2}-\d{2}$/.test(rule.value) ? rule.value : ''} onChange={(e) => set({ value: e.target.value })} />
        {rule.op === 'between' && (
          <>
            <span className="text-sm text-muted-foreground">–</span>
            <Input type="date" className="h-8" value={rule.value2 ?? ''} onChange={(e) => set({ value2: e.target.value })} />
          </>
        )}
      </div>
    )
  }

  if (def.input === 'size') {
    return (
      <Input
        autoFocus
        className="h-8"
        placeholder="e.g. 5 MB"
        value={rule.value}
        onChange={(e) => set({ value: e.target.value })}
      />
    )
  }

  if (def.input === 'header') {
    return (
      <div className="flex flex-col gap-2">
        <Input
          autoFocus
          className="h-8 font-mono text-xs"
          placeholder="Header name"
          value={rule.value2 ?? ''}
          onChange={(e) => set({ value2: e.target.value })}
        />
        {rule.op !== 'has' && (
          <Input className="h-8" placeholder="Value" value={rule.value} onChange={(e) => set({ value: e.target.value })} />
        )}
      </div>
    )
  }

  return <SuggestInput rule={rule} set={set} />
}

/** Text input with suggestions drawn from the open mailbox (senders, domains, labels…). */
function SuggestInput({ rule, set }: { rule: FilterRule; set: (p: Partial<FilterRule>) => void }) {
  const { byId } = useMail()
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)

  const pool = useMemo(() => {
    const counts = new Map<string, number>()
    const add = (s: string) => s && counts.set(s, (counts.get(s) ?? 0) + 1)
    for (const m of byId) {
      switch (rule.field) {
        case 'from':
          add(m.from.address)
          break
        case 'to':
          for (const a of [...m.to, ...m.cc]) add(a.address)
          break
        case 'participant':
          for (const a of [m.from, ...m.to, ...m.cc]) add(a.address)
          break
        case 'domain':
          add(domainOf(m.from.address))
          break
        case 'label':
          m.labels.forEach(add)
          break
        case 'list':
          if (m.listId) add(m.listId)
          break
        case 'attachmentName':
          for (const a of m.attachments) if (!a.inline) add(a.filename)
          break
      }
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([s]) => s)
  }, [byId, rule.field])

  const q = rule.value.toLowerCase().trim()
  const matches = rule.op === 'regex' ? [] : pool.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, 6)
  const show = focused && matches.length > 0

  return (
    <div className="relative">
      <Input
        autoFocus
        className={cn('h-8', rule.op === 'regex' && 'font-mono text-xs')}
        placeholder={rule.op === 'regex' ? '^invoice\\s+#\\d+' : 'Value'}
        value={rule.value}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 120)}
        onChange={(e) => {
          set({ value: e.target.value })
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (!show) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(matches.length - 1, a + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, a - 1))
          } else if (e.key === 'Tab') {
            e.preventDefault()
            set({ value: matches[active] })
          }
        }}
      />
      {show && (
        <div className="mt-1 overflow-hidden rounded-md border bg-popover p-1">
          {matches.map((s, i) => (
            <button
              type="button"
              key={s}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => {
                set({ value: s })
                setFocused(false)
              }}
              className={cn('block w-full truncate rounded-sm px-2 py-1.5 text-left text-sm', i === active && 'bg-accent')}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function describeRule(rule: FilterRule): { field: string; op: string; value: string } {
  const def = fieldDef(rule.field)
  let value = rule.value
  if (rule.field === 'kind') value = KINDS.find((k) => k.value === rule.value)?.label ?? value
  if (rule.field === 'attachmentType') value = ATTACHMENT_CATEGORIES.find((c) => c.value === rule.value)?.label ?? value
  if (rule.field === 'date' && rule.op === 'lastDays') value = `${value} days`
  if (rule.field === 'date' && rule.op === 'between') {
    const y = /^(\d{4})-01-01$/.exec(rule.value)
    if (y && rule.value2 === `${y[1]}-12-31`) return { field: 'Year', op: '', value: y[1] }
    value = `${rule.value} – ${rule.value2 || '…'}`
  }
  if (rule.field === 'header') return { field: rule.value2 || 'Header', op: OP_LABELS[rule.op], value: rule.op === 'has' ? '' : value }
  if (rule.field === 'kind') return { field: '', op: '', value }
  return { field: def.label, op: rule.op === 'is' || rule.op === 'contains' ? '' : OP_LABELS[rule.op], value }
}

export { FIELDS }
