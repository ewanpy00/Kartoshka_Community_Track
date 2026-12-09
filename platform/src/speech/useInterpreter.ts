/**
 * The interpreter: speech-to-text + synchronous translation, as one React hook.
 *
 *   microphone / simulated speech ──► interim text ──► (debounced) interim translation
 *                                 └─► final phrase ──► streamed translation ──► optional voice-over
 *
 * Every finished phrase is translated as soon as it is recognised, so the listener
 * sees (and can hear) the translation while the speaker is still talking.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '../data/types'
import { listen, simulateSpeech, sttSupported, type SpeechSession } from './stt'
import { translate, useEngine, type Engine } from './translate'
import { speak, stopSpeaking } from './tts'

export interface Segment {
  id: number
  original: string
  translated: string
  engine?: Engine
  done: boolean
}

export function useInterpreter(from: Lang, to: Lang | null, opts: { voiceOver?: boolean } = {}) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [interimTr, setInterimTr] = useState('')
  const [segments, setSegments] = useState<Segment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<SpeechSession['kind'] | null>(null)
  const session = useRef<SpeechSession | null>(null)
  const seq = useRef(0)
  const startedAt = useRef(0)
  const endedAt = useRef(0)
  const sessionId = useRef(0)
  const cfg = useRef({ from, to, voiceOver: !!opts.voiceOver })
  cfg.current = { from, to, voiceOver: !!opts.voiceOver }
  const claude = useEngine((s) => s.claude)

  const patch = (id: number, p: Partial<Segment>) => setSegments((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const onFinal = useCallback((text: string) => {
    if (!text) return
    const id = ++seq.current
    const { from, to, voiceOver } = cfg.current
    setSegments((s) => [...s, { id, original: text, translated: '', done: !to }])
    setInterimTr('')
    if (!to) return
    void translate(text, from, to, (soFar) => patch(id, { translated: soFar })).then((r) => {
      patch(id, { translated: r.text, engine: r.engine, done: true })
      if (voiceOver && r.text) speak(r.text, to, { queue: true })
    })
  }, [])

  // Synchronous feel: translate the phrase still being spoken, debounced (Claude only).
  useEffect(() => {
    if (!to || !claude || interim.length < 12) return
    const t = window.setTimeout(() => {
      void translate(interim, from, to, undefined, { cache: false }).then((r) => r.text && setInterimTr(r.text))
    }, 700)
    return () => clearTimeout(t)
  }, [interim, from, to, claude])

  const start = useCallback(
    (demoSentences?: string[]) => {
      const prev = session.current
      sessionId.current++
      prev?.stop()
      stopSpeaking()
      setSegments([])
      setInterim('')
      setInterimTr('')
      setError(null)
      startedAt.current = Date.now()
      endedAt.current = 0
      // events from a session that was replaced are ignored
      const mine = ++sessionId.current
      const live = () => mine === sessionId.current
      const handlers = {
        onInterim: (t: string) => live() && setInterim(t),
        onFinal: (t: string) => live() && onFinal(t),
        onEnd: () => {
          if (!live()) return
          endedAt.current = Date.now()
          setListening(false)
        },
        onError: (m: string) => live() && setError(m),
      }
      const useMic = !demoSentences && sttSupported()
      const s = useMic ? listen(cfg.current.from, handlers) : simulateSpeech(demoSentences ?? [], handlers)
      if (!s) {
        setError('Speech recognition is not available in this browser — use Chrome, or the demo voice.')
        return
      }
      session.current = s
      setKind(s.kind)
      setListening(true)
    },
    [onFinal],
  )

  const stop = useCallback(() => {
    session.current?.stop()
    session.current = null
    setListening(false)
  }, [])

  useEffect(
    () => () => {
      session.current?.stop()
      stopSpeaking()
    },
    [],
  )

  const seconds = Math.max(1, Math.round(((endedAt.current || Date.now()) - startedAt.current) / 1000))
  const original = [...segments.map((s) => s.original), interim].filter(Boolean).join(' ')
  const translated = segments.map((s) => s.translated).filter(Boolean).join(' ')
  const pending = segments.some((s) => !s.done)
  const engine: Engine | undefined = segments.find((s) => s.engine && s.engine !== 'cache')?.engine ?? segments[0]?.engine

  return { listening, interim, interimTr, segments, error, kind, start, stop, seconds, original, translated, pending, engine }
}
