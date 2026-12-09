/**
 * Translation half of the speech layer (browser side).
 *
 * Order of engines for each text:
 *   1. cache                      — every translation is kept per (text, from, to)
 *   2. phrasebook                 — exact match against the demo phrasebook, free and instant
 *   3. Claude via /api/translate  — streamed, so captions appear while the model writes
 * When the server reports that Claude is not configured, the layer stays offline
 * (phrasebook only) for the rest of the session.
 */
import { create } from 'zustand'
import { BUYER_QUESTIONS, BUYER_VOICE_DEMO, COMMENT_VOICE_DEMO, FARMER_PRESETS, STORY_VOICE_DEMO, FARMER_VOICE_DEMO, LIVE_SCRIPT } from '../data/phrases'
import { MESSAGES, REVIEWS, UPDATES } from '../data/seed'
import type { Lang, T } from '../data/types'

export type Engine = 'cache' | 'phrasebook' | 'claude' | 'none'

interface EngineState {
  /** null = not checked yet, string = model id, false = offline */
  claude: string | null | false
  reason?: string
}
export const useEngine = create<EngineState>(() => ({ claude: null }))

export async function checkEngine() {
  try {
    const r = await fetch('/api/status')
    const j = (await r.json()) as { translator: string | null; reason?: string }
    useEngine.setState({ claude: j.translator ?? false, reason: j.reason })
  } catch {
    useEngine.setState({ claude: false, reason: 'no translation server (static build)' })
  }
}

// ---------- phrasebook ----------

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s.,!?؟،…:;"'’“”«»—–-]+/g, ' ')
    .trim()

const book = new Map<string, T>()
function index(t: T) {
  for (const v of Object.values(t)) if (v) book.set(norm(v), t)
}
for (const q of BUYER_QUESTIONS) index(q.t)
for (const p of FARMER_PRESETS) index(p.t)
for (const t of [...LIVE_SCRIPT, BUYER_VOICE_DEMO, FARMER_VOICE_DEMO, COMMENT_VOICE_DEMO, STORY_VOICE_DEMO]) index(t)
for (const u of UPDATES) index(u.translations)
for (const m of MESSAGES) index(m.translations)
for (const r of REVIEWS) index(r.text)

export function phrasebook(text: string, to: Lang): string | undefined {
  const t = book.get(norm(text))
  return t?.[to] ?? (to.startsWith('ar') ? (t?.['ar-AE'] ?? t?.['ar-EG']) : undefined)
}

// ---------- main entry ----------

const cache = new Map<string, string>()

/**
 * Translate `text`. `onDelta` receives the translation so far while Claude streams it.
 * Resolves with engine "none" and empty text when nothing could translate it.
 */
export async function translate(
  text: string,
  from: Lang,
  to: Lang,
  onDelta?: (soFar: string) => void,
  opts: { context?: string; cache?: boolean } = {},
): Promise<{ text: string; engine: Engine }> {
  const clean = text.trim()
  if (!clean) return { text: '', engine: 'none' }
  if (from === to) return { text: clean, engine: 'cache' }
  const key = `${from}>${to}:${clean}`
  const hit = cache.get(key)
  if (hit) {
    onDelta?.(hit)
    return { text: hit, engine: 'cache' }
  }
  const pb = phrasebook(clean, to)
  if (pb) {
    cache.set(key, pb)
    onDelta?.(pb)
    return { text: pb, engine: 'phrasebook' }
  }
  if (useEngine.getState().claude === false) return { text: '', engine: 'none' }

  // Same text requested twice at once (two screens, React StrictMode): share one request.
  const running = pending.get(key)
  if (running) {
    if (onDelta) {
      running.listeners.add(onDelta)
      if (running.soFar) onDelta(running.soFar)
    }
    return running.promise
  }
  const job: Job = { listeners: new Set(onDelta ? [onDelta] : []), soFar: '', promise: Promise.resolve({ text: '', engine: 'none' }) }
  pending.set(key, job)
  job.promise = viaClaude(clean, from, to, key, job, opts).finally(() => pending.delete(key))
  return job.promise
}

interface Job {
  listeners: Set<(soFar: string) => void>
  soFar: string
  promise: Promise<{ text: string; engine: Engine }>
}
const pending = new Map<string, Job>()

async function viaClaude(
  clean: string,
  from: Lang,
  to: Lang,
  key: string,
  job: Job,
  opts: { context?: string; cache?: boolean },
): Promise<{ text: string; engine: Engine }> {
  const onDelta = (soFar: string) => {
    job.soFar = soFar
    for (const l of job.listeners) l(soFar)
  }
  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean, from, to, context: opts.context }),
    })
    if (res.status === 503 || res.status === 404) {
      useEngine.setState({ claude: false, reason: await res.text().catch(() => 'offline') })
      return { text: '', engine: 'none' }
    }
    if (!res.ok || !res.body) return { text: '', engine: 'none' }
    const reader = res.body.getReader()
    const dec = new TextDecoder()
    let out = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      out += dec.decode(value, { stream: true })
      onDelta(out)
    }
    out = out.trim()
    if (out && opts.cache !== false) cache.set(key, out)
    return { text: out, engine: out ? 'claude' : 'none' }
  } catch {
    return { text: '', engine: 'none' }
  }
}

/** Translate into several languages at once. */
export async function translateAll(text: string, from: Lang, langs: Lang[]): Promise<T> {
  const out: T = { [from]: text }
  await Promise.all(
    langs
      .filter((l) => l !== from)
      .map(async (l) => {
        const r = await translate(text, from, l)
        if (r.text) out[l] = r.text
      }),
  )
  return out
}
