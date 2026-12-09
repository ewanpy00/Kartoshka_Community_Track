/**
 * Text-to-speech: reads a translation aloud in the listener's language.
 * Uses the browser voices; the brief's Gemini 3.8 Flash TTS would slot in here
 * for natural dialect voices.
 */
import type { Lang } from '../data/types'
import { BCP47 } from './stt'

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

function voiceFor(lang: Lang) {
  const voices = window.speechSynthesis.getVoices()
  const tag = BCP47[lang].toLowerCase()
  const base = tag.split('-')[0]
  return voices.find((v) => v.lang.toLowerCase() === tag) ?? voices.find((v) => v.lang.toLowerCase().startsWith(base))
}

export function hasVoice(lang: Lang) {
  return ttsSupported() && !!voiceFor(lang)
}

export function speak(text: string, lang: Lang, opts: { queue?: boolean } = {}) {
  if (!ttsSupported() || !text.trim()) return
  if (!opts.queue) window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = BCP47[lang]
  const v = voiceFor(lang)
  if (v) u.voice = v
  u.rate = 1
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel()
}
