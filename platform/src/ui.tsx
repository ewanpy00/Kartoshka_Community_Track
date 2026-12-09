import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const cls = (...xs: (string | false | undefined | null)[]) => xs.filter(Boolean).join(' ')

/** Adds `in` to the element the first time it scrolls into view. */
export function useReveal<E extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<E>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, threshold])
  return [ref, seen] as const
}

export function Reveal({ children, className, as: Tag = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'li' | 'article'; delay?: number }) {
  const [ref, seen] = useReveal<HTMLDivElement>(0.15)
  return (
    <Tag ref={ref as never} className={cls('reveal', seen && 'in', className)} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  )
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    palm: (
      <>
        <path d="M12 21c0-5 .5-9 0-12" />
        <path d="M12 9c-2-3-5.5-3.5-8-2 2.5.3 5 .8 8 2zM12 9c2-3 5.5-3.5 8-2-2.5.3-5 .8-8 2zM12 9c-1-3-.5-5.5 1.5-6.5-.5 2-.8 4-1.5 6.5zM12 9c-3-.5-6 1-7 4 2-1.5 4.5-2.8 7-4zM12 9c3-.5 6 1 7 4-2-1.5-4.5-2.8-7-4z" />
      </>
    ),
    bell: (
      <>
        <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
        <path d="M10 20.5a2 2 0 004 0" />
      </>
    ),
    chat: <path d="M4 5h16v11H9l-5 4z" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    down: <path d="M6 9l6 6 6-6" />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    mic: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M6 11a6 6 0 0012 0M12 17v4" />
      </>
    ),
    send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
    cube: (
      <>
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" />
      </>
    ),
  }
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name]}
    </svg>
  )
}

const BARS = Array.from({ length: 32 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 0.75)

/** Voice note player. Plays the real file when there is one, otherwise only animates. */
export function VoiceNote({ audio, tone = 'light' }: { audio: { src?: string; seconds: number }; tone?: 'light' | 'dark' | 'wa' }) {
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const el = useRef<HTMLAudioElement | null>(null)
  const raf = useRef<number | null>(null)

  useEffect(
    () => () => {
      el.current?.pause()
      if (raf.current) cancelAnimationFrame(raf.current)
    },
    [],
  )

  const stop = () => {
    setPlaying(false)
    setProgress(0)
  }
  const toggle = () => {
    if (playing) {
      el.current?.pause()
      if (raf.current) cancelAnimationFrame(raf.current)
      setPlaying(false)
      return
    }
    setPlaying(true)
    if (audio.src) {
      if (!el.current) {
        el.current = new Audio(audio.src)
        el.current.ontimeupdate = () => el.current && setProgress(el.current.currentTime / (el.current.duration || audio.seconds))
        el.current.onended = stop
      }
      void el.current.play().catch(stop)
    } else {
      const start = performance.now() - progress * audio.seconds * 1000
      const step = () => {
        const p = (performance.now() - start) / (audio.seconds * 1000)
        if (p >= 1) return stop()
        setProgress(p)
        raf.current = requestAnimationFrame(step)
      }
      raf.current = requestAnimationFrame(step)
    }
  }

  const secs = Math.round(playing ? progress * audio.seconds : audio.seconds)
  return (
    <div className={cls('voice', `voice-${tone}`)} dir="ltr">
      <button className="voice-btn" onClick={toggle} aria-label={playing ? 'Pause' : 'Play voice note'}>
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
      <span className="voice-time">0:{String(secs).padStart(2, '0')}</span>
    </div>
  )
}

/** A bottom sheet on phones, a centred dialog on wider screens. */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="sheet-layer" role="dialog" aria-modal="true" aria-label={label}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet">
        <button className="sheet-close" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  )
}
