import { useCallback, useEffect, useSyncExternalStore } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'

const listeners = new Set<() => void>()
const media = matchMedia('(prefers-color-scheme: dark)')

function getMode(): ThemeMode {
  return (localStorage.getItem('theme') as ThemeMode) || 'system'
}

function isDark(mode: ThemeMode) {
  return mode === 'dark' || (mode === 'system' && media.matches)
}

function apply() {
  document.documentElement.classList.toggle('dark', isDark(getMode()))
  listeners.forEach((l) => l())
}

media.addEventListener('change', apply)
document.documentElement.classList.toggle('dark', isDark(getMode()))

export function useTheme() {
  const mode = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getMode
  )

  useEffect(() => {
    void window.api.setTheme(mode).then(apply)
  }, [mode])

  const setMode = useCallback((m: ThemeMode) => {
    localStorage.setItem('theme', m)
    apply()
  }, [])

  return { mode, setMode, dark: isDark(mode) }
}
