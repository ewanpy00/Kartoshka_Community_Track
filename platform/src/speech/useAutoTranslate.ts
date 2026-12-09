/**
 * Asynchronous translation for anything already stored: chat messages, posts,
 * comments, forwarded questions. A component that shows text in a language it
 * does not have yet calls this hook; the translation streams in, then is saved
 * back to the store so every later reader gets it instantly.
 */
import { useEffect, useState } from 'react'
import type { Lang } from '../data/types'
import { translate, useEngine } from './translate'

const failed = new Set<string>()

export function useAutoTranslate(
  key: string,
  text: string,
  from: Lang,
  to: Lang,
  need: boolean,
  save: (translated: string) => void,
  context?: string,
) {
  const [streaming, setStreaming] = useState('')
  const [busy, setBusy] = useState(false)
  const claude = useEngine((s) => s.claude)
  const id = `${key}>${to}`
  useEffect(() => {
    if (!need || !text.trim() || failed.has(id)) return
    setBusy(true)
    // translate() shares one request between concurrent callers, so a remount just re-subscribes
    void translate(text, from, to, setStreaming, { context }).then((r) => {
      if (r.text) {
        save(r.text) // idempotent: both screens may save the same text
      } else failed.add(id)
      setBusy(false)
      setStreaming('')
    })
    // a newly available engine retries what failed offline
  }, [id, need, claude])
  useEffect(() => {
    if (claude) failed.clear()
  }, [claude])
  return { streaming, busy, failed: need && !busy && failed.has(id) }
}
