import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dictionary, type DictKey, type Lang } from '@/i18n/dictionary'

type TextSize = 'normal' | 'large' | 'xlarge'
interface Prefs { lang: Lang; textSize: TextSize; highContrast: boolean; reducedMotion: boolean }
interface PrefsCtx extends Prefs {
  set: (p: Partial<Prefs>) => void
  t: (key: DictKey, vars?: Record<string, string | number>) => string
  /** Pick the Hindi value when Hindi is active and a translation exists. */
  pick: (en: string, hi?: string | null) => string
}

const KEY = 'ybc.prefs'
const defaults: Prefs = { lang: 'en', textSize: 'normal', highContrast: false, reducedMotion: false }

function load(): Prefs {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return defaults }
}

const Ctx = createContext<PrefsCtx | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(load)

  useEffect(() => {
    const root = document.documentElement
    root.lang = prefs.lang
    root.dataset.textSize = prefs.textSize
    root.dataset.contrast = prefs.highContrast ? 'high' : 'normal'
    root.dataset.motion = prefs.reducedMotion ? 'reduced' : 'normal'
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* private mode */ }
  }, [prefs])

  const set = useCallback((p: Partial<Prefs>) => setPrefs((prev) => ({ ...prev, ...p })), [])
  const t = useCallback((key: DictKey, vars?: Record<string, string | number>) => {
    let s: string = dictionary[prefs.lang][key] ?? dictionary.en[key]
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
    return s
  }, [prefs.lang])
  const pick = useCallback((en: string, hi?: string | null) => (prefs.lang === 'hi' && hi ? hi : en), [prefs.lang])

  const value = useMemo(() => ({ ...prefs, set, t, pick }), [prefs, set, t, pick])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePrefs() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('usePrefs must be used inside PreferencesProvider')
  return ctx
}

/** True when the user (system or site toggle) prefers less motion. */
export function useReducedMotion() {
  const { reducedMotion } = usePrefs()
  const [system, setSystem] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const fn = () => setSystem(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return reducedMotion || system
}
