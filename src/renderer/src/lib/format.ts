import type { Address } from '@shared/types'

export function displayName(a: Address): string {
  return a.name || a.address || 'Unknown sender'
}

export function formatListDate(ms: number | null): string {
  if (ms == null) return ''
  const d = new Date(ms)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  if (now.getTime() - ms < 6 * 86_400_000 && ms < now.getTime())
    return d.toLocaleDateString(undefined, { weekday: 'short' })
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatFullDate(ms: number | null): string {
  if (ms == null) return ''
  return new Date(ms).toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export function initials(a: Address): string {
  const src = a.name || a.address.split('@')[0] || '?'
  const parts = src
    .replace(/["'()[\]]/g, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return src.slice(0, 2).toUpperCase()
}

export function hue(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return h % 360
}

export function domainOf(address: string): string {
  const i = address.lastIndexOf('@')
  return i >= 0 ? address.slice(i + 1).toLowerCase() : ''
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

/** The original message of an error thrown by an IPC handler, without Electron's prefix. */
export function ipcErrorMessage(err: unknown): string {
  return String((err as Error)?.message ?? err).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '')
}
