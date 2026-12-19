import { useEffect } from 'react'
import { Icon } from '../components/ui'
import { TOTAL } from '../film/script'
import { startFilm } from '../film/playback'

const length = `${Math.floor(TOTAL / 60000)}:${String(Math.round((TOTAL / 1000) % 60)).padStart(2, '0')}`

/**
 * Shown over the whole screen each time the site is opened or reloaded, so a
 * judge sees the demo film first. One click plays it; the other goes to the site.
 */
export function DemoGate({ onClose }: { onClose: () => void }) {
  const play = () => {
    onClose()
    startFilm()
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [onClose])

  return (
    <div
      className="demo-gate"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-gate-title"
    >
      <img src="/img/liwa-festival.jpg" alt="" />
      <div className="demo-gate-inner">
        <span className="demo-gate-logo">
          <Icon name="palm" size={34} />
        </span>
        <h1 id="demo-gate-title">
          Nakhlati <em>نخلتي</em>
        </h1>
        <p>The farm you meet at Liwa Festival, all year round.</p>
        <button className="demo-gate-play" onClick={play} autoFocus>
          <span className="demo-gate-icon">
            <Icon name="play" size={30} />
          </span>
          <span>
            <strong>Play the demo</strong>
            <small>
              {length} · the farmer on WhatsApp and the buyer in the app, side
              by side
            </small>
          </span>
        </button>
        <button className="demo-gate-skip" onClick={onClose}>
          Explore the app myself →
        </button>
      </div>
      <div className="demo-gate-sadu" />
    </div>
  )
}
