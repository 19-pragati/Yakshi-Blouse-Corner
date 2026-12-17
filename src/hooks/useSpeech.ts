import { useCallback, useEffect, useRef, useState } from 'react'

// Minimal typing for the (prefixed) Web Speech API, which is not in lib.dom for all browsers.
interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number
  start(): void; stop(): void; abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

type Ctor = new () => SpeechRecognitionLike
const getCtor = (): Ctor | undefined =>
  typeof window === 'undefined' ? undefined
    : ((window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: Ctor }).webkitSpeechRecognition)

export type SpeechState = 'idle' | 'listening' | 'error' | 'unsupported'

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone permission was blocked. You can allow it from your browser’s address bar, or type your search instead.',
  'service-not-allowed': 'Voice search is not allowed in this browser. Please type your search instead.',
  'no-speech': 'We didn’t hear anything. Tap the microphone and speak again.',
  'audio-capture': 'No microphone was found on this device.',
  network: 'Voice search needs an internet connection. Please type your search instead.',
}

export function useSpeech(onFinal: (text: string) => void) {
  const supported = Boolean(getCtor())
  const [state, setState] = useState<SpeechState>(supported ? 'idle' : 'unsupported')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<SpeechRecognitionLike | null>(null)
  const finalCb = useRef(onFinal)
  finalCb.current = onFinal

  const stop = useCallback(() => { rec.current?.stop() }, [])

  const start = useCallback((lang: 'en-IN' | 'hi-IN') => {
    const C = getCtor()
    if (!C) { setState('unsupported'); return }
    rec.current?.abort()
    const r = new C()
    r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1
    r.onresult = (e) => {
      let text = ''; let final = false
      for (let i = e.resultIndex; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true }
      setInterim(text)
      if (final) finalCb.current(text.trim())
    }
    r.onerror = (e) => { if (e.error !== 'aborted') { setError(ERRORS[e.error] ?? 'Voice search stopped unexpectedly. Please try again or type instead.'); setState('error') } }
    r.onend = () => setState((s) => (s === 'listening' ? 'idle' : s))
    rec.current = r
    setError(null); setInterim(''); setState('listening')
    try { r.start() } catch { setState('error'); setError('Could not start the microphone. Please try again.') }
  }, [])

  useEffect(() => () => rec.current?.abort(), [])
  return { supported, state, interim, error, start, stop }
}
