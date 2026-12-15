import { useEffect, useRef, useState, type ReactNode } from 'react'
import { dirOf, isArabic, STATUS, tr } from '../data/i18n'
import type { Audio as AudioT, Lang, Status, T } from '../data/types'

export const cls = (...xs: (string | false | undefined | null)[]) => xs.filter(Boolean).join(' ')

/** Text in a given language, with the right direction and font. */
export function Txt({ t, lang, className }: { t: T | string; lang: Lang; className?: string }) {
  const text = typeof t === 'string' ? t : tr(t, lang)
  return (
    <span dir={dirOf(lang)} lang={lang} className={cls(isArabic(lang) && 'ar', className)}>
      {text}
    </span>
  )
}

export function StatusPill({ status, lang = 'en' }: { status: Status; lang?: Lang }) {
  return (
    <span className={cls('pill', `pill-${status}`)}>
      <Txt t={STATUS[status]} lang={lang} />
    </span>
  )
}

const BARS = Array.from({ length: 28 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 0.75)

/** Voice note player. Plays the real file when there is one, otherwise simulates playback. */
export function Voice({ audio, variant = 'light' }: { audio: AudioT; variant?: 'light' | 'wa-in' | 'wa-out' }) {
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const el = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      el.current?.pause()
      if (timer.current) cancelAnimationFrame(timer.current)
    },
    [],
  )

  const toggle = () => {
    if (playing) {
      el.current?.pause()
      if (timer.current) cancelAnimationFrame(timer.current)
      setPlaying(false)
      return
    }
    setPlaying(true)
    if (audio.src) {
      if (!el.current) {
        el.current = new Audio(audio.src)
        el.current.ontimeupdate = () => el.current && setProgress(el.current.currentTime / (el.current.duration || audio.seconds))
        el.current.onended = () => {
          setPlaying(false)
          setProgress(0)
        }
      }
      void el.current.play()
    } else {
      const start = performance.now() - progress * audio.seconds * 1000
      const step = () => {
        const p = (performance.now() - start) / (audio.seconds * 1000)
        if (p >= 1) {
          setPlaying(false)
          setProgress(0)
          return
        }
        setProgress(p)
        timer.current = requestAnimationFrame(step)
      }
      timer.current = requestAnimationFrame(step)
    }
  }

  const secs = Math.round(playing ? progress * audio.seconds : audio.seconds)
  return (
    <div className={cls('voice', `voice-${variant}`)} title={audio.src ? 'Voice note' : 'Simulated voice note (no recording in the demo)'}>
      <button className="voice-btn" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? (
          <svg viewBox="0 0 24 24" width="16" height="16">
            <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
            <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
          </svg>
        )}
      </button>
      <div className="voice-bars">
        {BARS.map((h, i) => (
          <span key={i} style={{ height: `${h * 100}%` }} className={i / BARS.length < progress ? 'on' : ''} />
        ))}
      </div>
      <span className="voice-time">
        0:{String(secs).padStart(2, '0')}
        {!audio.src && <em> · sim</em>}
      </span>
    </div>
  )
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    feed: <path d="M4 5h16M4 12h16M4 19h10" />,
    search: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </>
    ),
    palm: (
      <>
        <path d="M12 21c0-5 .5-9 0-12" />
        <path d="M12 9c-2-3-5.5-3.5-8-2 2.5.3 5 .8 8 2zM12 9c2-3 5.5-3.5 8-2-2.5.3-5 .8-8 2zM12 9c-1-3-.5-5.5 1.5-6.5-.5 2-.8 4-1.5 6.5zM12 9c-3-.5-6 1-7 4 2-1.5 4.5-2.8 7-4zM12 9c3-.5 6 1 7 4-2-1.5-4.5-2.8-7-4z" />
      </>
    ),
    chat: <path d="M4 5h16v11H9l-5 4z" />,
    bag: (
      <>
        <path d="M5 8h14l-1.2 12H6.2z" />
        <path d="M9 8V6.5a3 3 0 016 0V8" />
      </>
    ),
    bell: (
      <>
        <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
        <path d="M10 20.5a2 2 0 004 0" />
      </>
    ),
    back: <path d="M15 5l-7 7 7 7" />,
    send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
    mic: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M6 11a6 6 0 0012 0M12 17v4" />
      </>
    ),
    reply: <path d="M10 8L4 13l6 5M4 13h10a6 6 0 016 6" />,
    cube: (
      <>
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </>
    ),
    star: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    pause: <path d="M8 5.5v13M16 5.5v13" strokeWidth={3} />,
    restart: <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7" />,
    expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
    sound: <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
    muted: <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5" />,
    play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
    pin: (
      <>
        <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.4" />
      </>
    ),
    truck: (
      <>
        <path d="M3 6.5h11v9H3zM14 9.5h3.6l3.4 3.4v2.6h-7" />
        <circle cx="7" cy="17.5" r="1.8" />
        <circle cx="17" cy="17.5" r="1.8" />
      </>
    ),
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

/** A phone frame with a status bar. */
export function Phone({ children, time, label, tone = 'light' }: { children: ReactNode; time: string; label: ReactNode; tone?: 'light' | 'wa' }) {
  return (
    <div className="phone-wrap">
      <div className={cls('phone', `phone-${tone}`)}>
        <div className="statusbar">
          <span>{time}</span>
          <span className="statusbar-icons">
            <svg viewBox="0 0 18 12" width="16" height="11">
              <rect x="0" y="8" width="3" height="4" rx=".6" fill="currentColor" />
              <rect x="5" y="5.5" width="3" height="6.5" rx=".6" fill="currentColor" />
              <rect x="10" y="3" width="3" height="9" rx=".6" fill="currentColor" />
              <rect x="15" y="0" width="3" height="12" rx=".6" fill="currentColor" />
            </svg>
            <svg viewBox="0 0 26 12" width="22" height="11">
              <rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" />
              <rect x="2" y="2" width="16" height="8" rx="1.6" fill="currentColor" />
              <rect x="23.5" y="4" width="2" height="4" rx="1" fill="currentColor" />
            </svg>
          </span>
        </div>
        <div className="phone-screen">{children}</div>
      </div>
      <div className="phone-label">{label}</div>
    </div>
  )
}
