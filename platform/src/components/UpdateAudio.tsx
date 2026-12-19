import { useEffect, useRef, useState } from 'react'
import generatedAudio from '../data/update-audio.json'
import { LANG_NAME } from '../data/i18n'
import type { Lang } from '../data/types'

export interface Clip {
  text: string
  src: string
  seconds: number
  model: string
  voice: string
  signature: string
}
const manifest = generatedAudio as Record<string, Partial<Record<Lang, Clip>>>
export function updateRecording(updateId: string, lang: Lang, text?: string): Clip | undefined {
  const clip = manifest[updateId]?.[lang]
  // Persisted demo posts can have edited text. Never play a stale recording for new wording.
  return clip?.text === text ? clip : undefined
}
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** Plays generated recordings, with real media state rather than a simulated timer. */
export function UpdateAudio({ clip, lang, original = false }: { clip: Clip; lang: Lang; original?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const label = original ? 'Listen to original Arabic' : `Listen in ${LANG_NAME[lang]}`
  useEffect(() => {
    const element = audio.current!
    // Only one update speaks, including cards mounted in the feed and a detail dialog.
    const stopOther = (event: Event) => {
      if (event.target !== element) element.pause()
    }
    document.addEventListener('play', stopOther, true)
    return () => {
      element.pause()
      document.removeEventListener('play', stopOther, true)
    }
  }, [])
  async function toggle() {
    const element = audio.current!
    if (!element.paused) {
      element.pause()
      return
    }
    setFailed(false)
    setLoading(true)
    try {
      await element.play()
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="recorded-update" dir="ltr">
      <audio
        ref={audio}
        src={clip.src}
        preload="none"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setPosition(0)
        }}
        onTimeUpdate={() => setPosition(audio.current?.currentTime ?? 0)}
        onError={() => {
          setFailed(true)
          setPlaying(false)
          setLoading(false)
        }}
      />
      <button
        className="recorded-update-toggle"
        onClick={() => void toggle()}
        aria-label={playing ? `Pause ${label.toLowerCase()}` : label}
        aria-pressed={playing}
        disabled={loading}
      >
        <span aria-hidden="true">{loading ? '…' : playing ? 'Ⅱ' : '▶'}</span>
        <span>{loading ? 'Loading audio…' : playing ? 'Pause' : label}</span>
      </button>
      <input
        type="range"
        aria-label={`Seek ${original ? 'original Arabic' : LANG_NAME[lang]} recording`}
        min={0}
        max={clip.seconds}
        step={0.1}
        value={Math.min(position, clip.seconds)}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (audio.current) audio.current.currentTime = value
          setPosition(value)
        }}
      />
      <span className="recorded-update-kind">AI narration</span>
      <span className="recorded-update-time">{clock(playing || position ? position : clip.seconds)}</span>
      {failed && (
        <span className="recorded-update-error" role="alert">
          Audio couldn’t play. Try again.
        </span>
      )}
    </div>
  )
}
