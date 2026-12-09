/**
 * Speech-to-text half of the speech layer.
 *
 * Real recognition uses the browser's Web Speech API (Chrome, Edge, Safari), which
 * supports the dialect locales we need: ar-AE, ar-EG, hi-IN, en-US. In Chrome the
 * audio is recognised by Google's service, so a production build would swap this
 * for a server STT model behind the same interface.
 *
 * `simulateSpeech` emits the same interim/final events from a known text, so the
 * demo also works without a microphone.
 */
import type { Lang } from '../data/types'

export const BCP47: Record<Lang, string> = { en: 'en-US', 'ar-AE': 'ar-AE', 'ar-EG': 'ar-EG', hi: 'hi-IN' }

export interface SpeechHandlers {
  /** text recognised so far for the phrase being spoken (may still change) */
  onInterim: (text: string) => void
  /** a finished phrase */
  onFinal: (text: string) => void
  onEnd: () => void
  onError?: (message: string) => void
}
export interface SpeechSession {
  stop: () => void
  kind: 'microphone' | 'simulated'
}

interface RecognitionResult {
  isFinal: boolean
  0: { transcript: string }
}
interface RecognitionEvent {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionCtor = new () => Recognition

function ctor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const sttSupported = () => typeof window !== 'undefined' && !!ctor()

export function listen(lang: Lang, h: SpeechHandlers): SpeechSession | null {
  const C = ctor()
  if (!C) return null
  const rec = new C()
  rec.lang = BCP47[lang]
  rec.continuous = true
  rec.interimResults = true
  let stopped = false
  rec.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) h.onFinal(r[0].transcript.trim())
      else interim += r[0].transcript
    }
    h.onInterim(interim.trim())
  }
  rec.onerror = (e) => h.onError?.(e.error === 'not-allowed' ? 'Microphone permission was denied.' : `Speech recognition error: ${e.error}`)
  rec.onend = () => {
    if (!stopped) {
      // Chrome ends continuous sessions after a pause; keep listening until stop() is called.
      try {
        rec.start()
        return
      } catch {
        /* fall through */
      }
    }
    h.onEnd()
  }
  rec.start()
  return {
    kind: 'microphone',
    stop: () => {
      stopped = true
      rec.stop()
    },
  }
}

/** Replays `sentences` word by word as if they were being spoken. */
export function simulateSpeech(sentences: string[], h: SpeechHandlers, wordsPerSecond = 2.4): SpeechSession {
  let cancelled = false
  const timers: number[] = []
  let t = 300
  for (const s of sentences) {
    const words = s.split(/\s+/)
    words.forEach((_, i) => {
      timers.push(window.setTimeout(() => !cancelled && h.onInterim(words.slice(0, i + 1).join(' ')), t))
      t += 1000 / wordsPerSecond
    })
    timers.push(
      window.setTimeout(() => {
        if (cancelled) return
        h.onInterim('')
        h.onFinal(s)
      }, t),
    )
    t += 900
  }
  timers.push(window.setTimeout(() => !cancelled && h.onEnd(), t))
  return {
    kind: 'simulated',
    stop: () => {
      cancelled = true
      timers.forEach(clearTimeout)
      h.onInterim('')
      h.onEnd()
    },
  }
}
