import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { FilterQuery, FilterRule, MboxInfo, MessageMeta } from '@shared/types'
import { isRuleComplete } from '@shared/filter'

const DEFAULT_QUERY: FilterQuery = { search: '', rules: [], match: 'all', sort: 'date-desc' }

interface MailState {
  info: MboxInfo
  byId: MessageMeta[]
  query: FilterQuery
  setSearch: (s: string) => void
  setSort: (s: FilterQuery['sort']) => void
  setMatch: (m: FilterQuery['match']) => void
  upsertRule: (r: FilterRule) => void
  removeRule: (id: string) => void
  toggleFacet: (rule: Omit<FilterRule, 'id' | 'exclude'>, exclude: boolean) => void
  facetState: (rule: Omit<FilterRule, 'id' | 'exclude'>) => 'include' | 'exclude' | null
  clearFilters: () => void
  results: number[]
  filtering: boolean
  selected: number | null
  select: (id: number | null) => void
}

const Ctx = createContext<MailState | null>(null)

export const facetId = (r: Pick<FilterRule, 'field' | 'op' | 'value'>) => `facet:${r.field}:${r.op}:${r.value}`

export function MailProvider({ info, children }: { info: MboxInfo; children: ReactNode }) {
  const [query, setQuery] = useState<FilterQuery>(DEFAULT_QUERY)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [results, setResults] = useState<number[]>([])
  const [filtering, setFiltering] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const seq = useRef(0)

  const byId = info.messages

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(query.search), 140)
    return () => clearTimeout(t)
  }, [query.search])

  // Only re-query when something that affects the result actually changed.
  const effectiveRules = useMemo(() => query.rules.filter(isRuleComplete), [query.rules])
  const key = JSON.stringify([debouncedSearch, effectiveRules, query.match, query.sort])

  useEffect(() => {
    const n = ++seq.current
    setFiltering(true)
    void window.api
      .filter({ search: debouncedSearch, rules: effectiveRules, match: query.match, sort: query.sort })
      .then((ids) => {
        if (n !== seq.current) return
        setResults(ids)
        setFiltering(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Select the first message once the mailbox opens.
  const didAutoSelect = useRef(false)
  useEffect(() => {
    if (!didAutoSelect.current && results.length) {
      didAutoSelect.current = true
      setSelected(results[0])
    }
  }, [results])

  const upsertRule = useCallback((r: FilterRule) => {
    setQuery((q) => {
      const i = q.rules.findIndex((x) => x.id === r.id)
      const rules = i >= 0 ? q.rules.map((x) => (x.id === r.id ? r : x)) : [...q.rules, r]
      return { ...q, rules }
    })
  }, [])

  const removeRule = useCallback((id: string) => {
    setQuery((q) => ({ ...q, rules: q.rules.filter((r) => r.id !== id) }))
  }, [])

  const toggleFacet = useCallback((rule: Omit<FilterRule, 'id' | 'exclude'>, exclude: boolean) => {
    const id = facetId(rule)
    setQuery((q) => {
      const existing = q.rules.find((r) => r.id === id)
      if (existing && existing.exclude === exclude) return { ...q, rules: q.rules.filter((r) => r.id !== id) }
      if (existing) return { ...q, rules: q.rules.map((r) => (r.id === id ? { ...r, exclude } : r)) }
      return { ...q, rules: [...q.rules, { ...rule, id, exclude }] }
    })
  }, [])

  const facetState = useCallback(
    (rule: Omit<FilterRule, 'id' | 'exclude'>) => {
      const r = query.rules.find((x) => x.id === facetId(rule))
      return r ? (r.exclude ? 'exclude' : 'include') : null
    },
    [query.rules]
  )

  const value: MailState = {
    info,
    byId,
    query,
    setSearch: useCallback((search: string) => setQuery((q) => ({ ...q, search })), []),
    setSort: useCallback((sort: FilterQuery['sort']) => setQuery((q) => ({ ...q, sort })), []),
    setMatch: useCallback((match: FilterQuery['match']) => setQuery((q) => ({ ...q, match })), []),
    upsertRule,
    removeRule,
    toggleFacet,
    facetState,
    clearFilters: useCallback(() => setQuery((q) => ({ ...q, search: '', rules: [] })), []),
    results,
    filtering,
    selected,
    select: setSelected
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMail(): MailState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useMail outside provider')
  return v
}
