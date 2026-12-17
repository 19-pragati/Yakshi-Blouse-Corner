import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Camera, Clock, Mic, MicOff, Search, X } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { supabase } from '@/lib/supabase'
import { usePrefs } from '@/lib/preferences'
import { useSpeech } from '@/hooks/useSpeech'
import { describeParsed, parseSearch } from '@/lib/searchParse'
import { track } from '@/lib/analytics'
import { useSettings } from '@/lib/queries'
import { cn } from '@/lib/format'

const RECENT_KEY = 'ybc.recentSearches'
const POPULAR = ['Bridal', 'Silk', 'Embroidered', 'Sleeveless', 'Velvet', 'Boat neck', 'Mirror work', 'Readymade']

function readRecent(): string[] { try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') } catch { return [] } }
export function saveRecent(q: string) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...readRecent().filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 6))) } catch { /* ignore */ }
}

export function SearchOverlay({ open, onOpenChange, startWithVoice }: { open: boolean; onOpenChange: (v: boolean) => void; startWithVoice?: boolean }) {
  const { t, lang } = usePrefs()
  const navigate = useNavigate()
  const settings = useSettings()
  const inputRef = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'hi-IN'>(lang === 'hi' ? 'hi-IN' : 'en-IN')
  const [recent, setRecent] = useState<string[]>(readRecent)
  const speech = useSpeech((text) => { setQ(text); track('voice_search', { term: text }); inputRef.current?.focus() })

  useEffect(() => { const id = setTimeout(() => setDebounced(q.trim()), 220); return () => clearTimeout(id) }, [q])
  useEffect(() => { if (open) { setRecent(readRecent()); if (startWithVoice && speech.supported) speech.start(voiceLang) } else speech.stop() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = useQuery({
    queryKey: ['suggest', debounced],
    enabled: debounced.length >= 2,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('suggest_products', { q: debounced })
      if (error) throw error
      return data as { id: string; name: string; slug: string }[]
    },
  })

  const parsed = parseSearch(q)
  const chips = describeParsed(parsed)

  function submit(text = q) {
    const term = text.trim()
    if (!term) return
    saveRecent(term)
    onOpenChange(false)
    navigate(`/shop?q=${encodeURIComponent(term)}`)
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-wine-900/50 backdrop-blur-sm data-[state=open]:animate-[fadeIn_.25s_ease]" />
        <Dialog.Content className="fixed inset-x-0 top-0 z-50 max-h-[100dvh] overflow-y-auto bg-ivory shadow-2xl focus:outline-none data-[state=open]:animate-[riseIn_.4s_var(--ease-silk)]"
          onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus() }}>
          <Dialog.Title className="sr-only">{t('search')}</Dialog.Title>
          <Dialog.Description className="sr-only">Search the collection by typing or speaking. Results update as you type.</Dialog.Description>
          <div className="container-page py-6 md:py-10">
            <form role="search" onSubmit={(e) => { e.preventDefault(); submit() }} className="flex items-center gap-2 border-b-2 border-wine-700 pb-2">
              <Search className="size-6 shrink-0 text-wine-700" aria-hidden />
              <label htmlFor="site-search" className="sr-only">{t('search')}</label>
              <input id="site-search" ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} type="search" autoComplete="off"
                enterKeyHint="search" placeholder={t('searchPlaceholder')}
                className="h-14 min-w-0 flex-1 bg-transparent font-display text-2xl text-ink placeholder:text-ink-muted/60 focus:outline-none md:text-3xl"
                aria-describedby="search-help" />
              {q && <button type="button" onClick={() => setQ('')} className="flex size-11 items-center justify-center rounded-full hover:bg-sand" aria-label="Clear search"><X className="size-5" aria-hidden /></button>}
              {speech.supported && (
                <button type="button" onClick={() => (speech.state === 'listening' ? speech.stop() : speech.start(voiceLang))}
                  className={cn('relative flex size-12 items-center justify-center rounded-full transition-colors', speech.state === 'listening' ? 'bg-wine-700 text-ivory' : 'text-wine-700 hover:bg-sand')}
                  aria-label={speech.state === 'listening' ? 'Stop listening' : t('voiceSearch')} aria-pressed={speech.state === 'listening'}>
                  {speech.state === 'listening' && <span className="absolute inset-0 rounded-full bg-wine-700 animate-[pulseRing_1.4s_ease-out_infinite]" aria-hidden />}
                  {speech.state === 'listening' ? <MicOff className="relative size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
                </button>
              )}
              <Dialog.Close className="flex size-11 items-center justify-center rounded-full hover:bg-sand" aria-label={t('close')}><X className="size-6" aria-hidden /></Dialog.Close>
            </form>

            <div id="search-help" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
              {speech.supported ? (
                <fieldset className="flex items-center gap-2">
                  <legend className="sr-only">Voice search language</legend>
                  <span aria-hidden>Speak in:</span>
                  {(['en-IN', 'hi-IN'] as const).map((l) => (
                    <label key={l} className={cn('cursor-pointer rounded-full border px-3 py-1', voiceLang === l ? 'border-wine-700 bg-wine-50 text-wine-800' : 'border-line')}>
                      <input type="radio" name="voice-lang" value={l} checked={voiceLang === l} onChange={() => setVoiceLang(l)} className="sr-only" />
                      {l === 'en-IN' ? 'English' : 'हिन्दी'}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <span>Voice search isn’t supported in this browser — typing works everywhere.</span>
              )}
              {settings.data?.['features.photo_search'] === true && <a href="/photo-search" onClick={(e) => { e.preventDefault(); onOpenChange(false); navigate('/photo-search') }} className="inline-flex items-center gap-1.5 font-medium text-wine-700 underline-offset-4 hover:underline">
                <Camera className="size-4" aria-hidden /> Search with a photo
              </a>}
            </div>

            <div aria-live="polite" className="min-h-6">
              {speech.state === 'listening' && <p className="mt-4 font-display text-xl italic text-wine-700">Listening… {speech.interim && <span className="text-ink">“{speech.interim}”</span>}</p>}
              {speech.error && <p className="mt-4 text-sm text-danger" role="alert">{speech.error}</p>}
            </div>

            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="We understood">
                <span className="text-xs uppercase tracking-widest text-ink-muted">We understood</span>
                {chips.map((c) => <span key={c} className="rounded-full bg-wine-50 px-3 py-1 text-sm text-wine-800">{c}</span>)}
              </div>
            )}

            <div className="mt-8 grid gap-10 md:grid-cols-2">
              <section aria-labelledby="sugg-h">
                <h2 id="sugg-h" className="eyebrow mb-3">{debounced.length >= 2 ? 'Suggestions' : 'Popular searches'}</h2>
                <ul className="flex flex-col">
                  {debounced.length >= 2 ? (
                    suggestions.isLoading ? <li className="py-2 text-ink-muted">{t('loading')}</li>
                      : (suggestions.data ?? []).length === 0 ? <li className="py-2 text-ink-muted">No exact name matches — press Enter to search all details.</li>
                        : suggestions.data!.map((s) => (
                          <li key={s.id}><button type="button" onClick={() => { onOpenChange(false); navigate(`/product/${s.slug}`) }} className="w-full py-2.5 text-left font-display text-xl hover:text-wine-700">{s.name}</button></li>
                        ))
                  ) : POPULAR.map((p) => (
                    <li key={p}><button type="button" onClick={() => submit(p)} className="w-full py-2 text-left font-display text-xl hover:text-wine-700">{p}</button></li>
                  ))}
                </ul>
              </section>
              {recent.length > 0 && (
                <section aria-labelledby="recent-h">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 id="recent-h" className="eyebrow">Recent searches</h2>
                    <button type="button" className="text-xs text-ink-muted underline" onClick={() => { localStorage.removeItem(RECENT_KEY); setRecent([]) }}>Clear</button>
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {recent.map((r) => (
                      <li key={r}><button type="button" onClick={() => submit(r)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-wine-700"><Clock className="size-3.5" aria-hidden />{r}</button></li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
