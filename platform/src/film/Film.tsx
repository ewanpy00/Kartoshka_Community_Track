/**
 * The demo film at #/film. It plays like a video: the farmer's WhatsApp on the
 * left, the buyer's phone on the right, and in between what Nakhlati does with
 * each message. Nothing is recorded: every frame is drawn from the film's clock,
 * so it can be paused, scrubbed and replayed on a projector. Sound follows the
 * same clock: effects for taps and messages, and Salem's own voice notes.
 *
 * Keys: Space play/pause · ← → previous/next scene · M sound · R restart · F full screen · Esc back to the site.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PalmArt } from '../components/AdoptPalm'
import { cls, Icon } from '../components/ui'
import { FARM_IMAGES } from '../data/farm-images'
import { tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Stage } from '../data/types'
import { navigate } from '../site/router'
import { at, CARD_LINES, CHAPTERS, COMING, FARM, FOLLOWERS, NEWS, NOTE, PALM_NO, SCENES, sceneAt, START, TOTAL, type Scene, type SceneId } from './script'
import narration from './narration.json'
import { play as sfx, preloadVoice, setMuted, syncVoices, unlockSound, voiceClip, type Sfx } from './sound'

const W = 1600
const H = 900
const BARHI = VARIETY_INFO.barhi.color
const PHOTO = FARM_IMAGES[FARM.id] ?? '/img/date-farm.jpg'

// ---------------- Salem's voice notes ----------------

const NEWS_CLIP = voiceClip(NEWS.id)
const NOTE_CLIP = voiceClip(NOTE.id)
/** Salem holds the mic for as long as his recording lasts; the clip plays meanwhile. */
const NEWS_REC: [number, number] = [at('news', 4200), at('news', 4200) + (NEWS_CLIP?.ms ?? 5000)]
const NOTE_REC: [number, number] = [at('voice', 3200), at('voice', 3200) + (NOTE_CLIP?.ms ?? 4000)]
const RECORDING = [NEWS_REC, NOTE_REC]
/** The narrator: every caption is also spoken, and the full-screen cards have a line of their own. */
const LINES = narration as Record<string, { src: string; ms: number }>
const NARRATION = [
  ...SCENES.flatMap((s) => (s.captions ?? []).map(([ms, , key]) => ({ key, at: START[s.id] + ms }))),
  ...CARD_LINES.map(([id, ms, key]) => ({ key, at: START[id] + ms })),
].flatMap(({ key, at: from }) => (LINES[key] ? [{ src: LINES[key].src, at: from, ms: LINES[key].ms }] : []))
const VOICES = [
  ...(NEWS_CLIP ? [{ src: NEWS_CLIP.src, at: NEWS_REC[0], ms: NEWS_CLIP.ms }] : []),
  ...(NOTE_CLIP ? [{ src: NOTE_CLIP.src, at: NOTE_REC[0], ms: NOTE_CLIP.ms }] : []),
  ...NARRATION,
]
const secs = (ms: number) => `0:${String(Math.round(ms / 1000)).padStart(2, '0')}`

// ---------------- the moments: taps, messages, sounds ----------------

/** Every tap on screen, so the finger and its sound land together. */
const TAP = {
  token: at('token', 2500),
  follow: at('token', 5500),
  adoptBtn: at('adopt', 1500),
  barhi: at('adopt', 3800),
  ask: at('adopt', 5400),
  yes: at('approve', 1500),
  delivery: at('pickup', 2500),
  confirm: at('pickup', 3600),
}

const SOUNDS: [number, Sfx][] = [
  ...Object.values(TAP).map((x) => [x, 'tap'] as [number, Sfx]),
  [at('token', 6000), 'whoosh'],
  [at('token', 7000), 'pop'],
  [NEWS_REC[0], 'rec'],
  [NEWS_REC[1] + 100, 'send'],
  [NEWS_REC[1] + 300, 'whoosh'],
  [at('news', 12200), 'whoosh'],
  [at('news', 13000), 'chime'],
  [at('news', 13600), 'pop'],
  [at('adopt', 6100), 'whoosh'],
  [at('adopt', 7200), 'pop'],
  [at('approve', 1900), 'whoosh'],
  [at('approve', 2400), 'pop'],
  [at('approve', 2700), 'chime'],
  [NOTE_REC[0], 'rec'],
  [NOTE_REC[1] + 100, 'send'],
  [NOTE_REC[1] + 300, 'whoosh'],
  [at('voice', 8400), 'tick'],
  [at('voice', 9100), 'tick'],
  [at('voice', 9800), 'tick'],
  [at('broadcast', 2000), 'whoosh'],
  [at('broadcast', 2800), 'chime'],
  [at('broadcast', 5000), 'pop'],
  [at('pickup', 4100), 'whoosh'],
  [at('pickup', 5200), 'pop'],
  [at('commands', 600), 'tick'],
  [at('commands', 1500), 'tick'],
  [at('commands', 2400), 'tick'],
  [at('commands', 3300), 'tick'],
]

// ---------------- the clock ----------------

function useClock() {
  const [t, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const now = useRef(0)
  const setT = (x: number) => {
    now.current = x
    setTime(x)
  }
  useEffect(() => {
    if (!playing) return
    let id = 0
    let last = performance.now()
    const step = (ms: number) => {
      const prev = now.current
      const next = Math.min(TOTAL, prev + ms - last)
      last = ms
      now.current = next
      // sounds fire only when the clock runs past them, never when scrubbing
      for (const [x, s] of SOUNDS) if (prev < x && x <= next) sfx(s)
      setTime(next)
      if (next >= TOTAL) setPlaying(false)
      else id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing])
  useEffect(() => syncVoices(t, playing, VOICES), [t, playing])
  useEffect(() => () => syncVoices(0, false, VOICES), [])
  return { t, setT, playing, setPlaying }
}

/** The film is drawn on a 1600 × 900 stage and scaled to fit any screen. */
function useFit() {
  const [s, setS] = useState(1)
  useEffect(() => {
    const fit = () => setS(Math.min(window.innerWidth / W, window.innerHeight / H))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return s
}

/** Controls fade away while the film plays and the mouse is still. */
function useIdle(playing: boolean) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let id = 0
    const wake = () => {
      setIdle(false)
      clearTimeout(id)
      id = window.setTimeout(() => setIdle(true), 2200)
    }
    wake()
    window.addEventListener('mousemove', wake)
    return () => {
      clearTimeout(id)
      window.removeEventListener('mousemove', wake)
    }
  }, [playing])
  return idle && playing
}

export function Film() {
  const { t, setT, playing, setPlaying } = useClock()
  const [muted, setMute] = useState(false)
  const scale = useFit()
  const idle = useIdle(playing)
  const scene = sceneAt(t)
  const idx = SCENES.indexOf(scene)
  const started = t > 0 || playing
  const focus = focusAt(t)

  useEffect(() => {
    for (const v of VOICES) preloadVoice(v.src)
  }, [])

  const play = () => {
    unlockSound()
    if (t >= TOTAL) setT(0)
    setPlaying(true)
  }
  const restart = () => {
    unlockSound()
    setT(0)
    setPlaying(true)
  }
  const toggle = () => (playing ? setPlaying(false) : play())
  const toggleMute = () => {
    setMuted(!muted)
    setMute(!muted)
  }
  const goScene = (i: number) => setT(START[SCENES[Math.max(0, Math.min(SCENES.length - 1, i))].id])
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'ArrowRight') goScene(idx + 1)
      else if (e.key === 'ArrowLeft') goScene(t - START[scene.id] > 1500 ? idx : idx - 1)
      else if (e.key === 'r' || e.key === 'R') restart()
      else if (e.key === 'm' || e.key === 'M') toggleMute()
      else if (e.key === 'f' || e.key === 'F') fullscreen()
      else if (e.key === 'Escape' && !document.fullscreenElement) navigate('/')
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  return (
    <div className={cls('film', !playing && 'paused', idle && 'idle')}>
      <div className="film-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <TopBar scene={scene} />
        <SideLabel side="farmer" focus={focus} />
        <SideLabel side="buyer" focus={focus} />
        <div className={cls('f-side f-farmer', (focus === 'buyer' || focus === 'none') && 'dim', focus === 'none' && 'far')}>
          <Phone time={CLOCK[scene.id]} tone="wa">
            <FarmerChat t={t} />
          </Phone>
        </div>
        {scene.id !== 'commands' && <Middle t={t} scene={scene} />}
        <div className={cls('f-side f-buyer', (focus === 'farmer' || focus === 'none') && 'dim', focus === 'none' && 'far')}>
          <Phone time={CLOCK[scene.id]}>
            <BuyerScreen t={t} />
          </Phone>
        </div>
        {scene.id === 'commands' && <Commands ms={t - START.commands} />}
        <Caption scene={scene} ms={t - START[scene.id]} />
        {scene.id === 'intro' && started && <Intro t={t - START.intro} />}
        {!started && <Intro cover onPlay={play} />}
        {scene.id === 'promise' && <NotAMarketplace t={t - START.promise} />}
        {scene.id === 'outro' && <Outro t={t - START.outro} />}
        {started && (
          <Controls t={t} playing={playing} muted={muted} onToggle={toggle} onSeek={setT} onRestart={restart} onMute={toggleMute} onFull={fullscreen} />
        )}
      </div>
    </div>
  )
}

// ---------------- frame ----------------

type Focus = 'farmer' | 'buyer' | 'both' | 'none'
/** Which side the audience should look at; the other one dims. */
const FOCUS: [number, Focus][] = [
  [0, 'both'],
  [at('token'), 'buyer'],
  [at('token', 6200), 'both'],
  [at('news'), 'farmer'],
  [at('news', 12600), 'buyer'],
  [at('adopt'), 'buyer'],
  [at('adopt', 6600), 'farmer'],
  [at('approve', 2600), 'buyer'],
  [at('voice'), 'farmer'],
  [at('broadcast', 2400), 'buyer'],
  [at('pickup', 4400), 'farmer'],
  [at('commands'), 'none'],
  [at('outro'), 'both'],
]
function focusAt(t: number): Focus {
  let f: Focus = 'both'
  for (const [x, v] of FOCUS) if (t >= x) f = v
  return f
}

const CLOCK: Record<SceneId, string> = {
  intro: '19:20',
  promise: '19:20',
  token: '19:20',
  news: '08:20',
  adopt: '10:05',
  approve: '10:06',
  voice: '07:50',
  broadcast: '07:51',
  pickup: '08:32',
  commands: '08:32',
  outro: '08:32',
}

function TopBar({ scene }: { scene: Scene }) {
  const ch = CHAPTERS[scene.chapter]
  return (
    <header className="f-top">
      <div className="f-logo">
        <Icon name="palm" size={24} />
        <span>Nakhlati</span>
        <em>نخلتي</em>
      </div>
      <div className="f-chapter" key={scene.chapter}>
        {ch.when && <span className="f-when">{ch.when}</span>}
        <strong>{ch.title}</strong>
      </div>
      <div className="f-dots">
        {CHAPTERS.slice(1).map((c, i) => (
          <span key={c.title} className={cls(i + 1 === scene.chapter && 'on', i + 1 < scene.chapter && 'past')} />
        ))}
      </div>
    </header>
  )
}

function SideLabel({ side, focus }: { side: 'farmer' | 'buyer'; focus: Focus }) {
  const farmer = side === 'farmer'
  return (
    <div className={cls('f-label', `f-label-${side}`, focus !== 'both' && focus !== side && 'dim', focus === 'none' && 'far')}>
      <span className={cls('f-avatar', farmer && 'farmer')}>{farmer ? 'S' : 'A'}</span>
      <div>
        <strong>{farmer ? 'Salem, the farmer' : 'Anna, the buyer'}</strong>
        <span>{farmer ? 'Only WhatsApp · speaks Emirati Arabic' : 'Any phone · reads English'}</span>
      </div>
    </div>
  )
}

function Phone({ children, time, tone }: { children: ReactNode; time: string; tone?: 'wa' }) {
  return (
    <div className={cls('f-phone', tone && `f-phone-${tone}`)}>
      <div className="f-screen">
        <div className="f-status">
          <span>{time}</span>
          <span className="f-notch" />
          <span className="f-signal">●●●</span>
        </div>
        {children}
      </div>
    </div>
  )
}

function Caption({ scene, ms }: { scene: Scene; ms: number }) {
  const line = scene.captions?.filter(([from]) => ms >= from).pop()
  if (!line) return null
  return (
    <p className="f-caption" key={`${scene.id}-${line[0]}`}>
      {line[1]}
    </p>
  )
}

/** A finger tap on a button: a dot that lands and ripples. */
function Tap({ t, at: a }: { t: number; at: number }) {
  if (t < a - 380 || t > a + 650) return null
  return <span className="f-tap" key={a} />
}

// ---------------- the farmer's WhatsApp ----------------

type Wa =
  | { at: number; kind: 'day'; text: string }
  | { at: number; kind: 'in' | 'out'; ar: string; en?: string; from?: string; buttons?: string[]; answeredAt?: number; tapAt?: number }
  | { at: number; kind: 'voice'; ar: string; en: string; ms: number; time: string }

const BARHI_AR = tr(VARIETY.barhi, 'ar-AE')

const WA: Wa[] = [
  { at: at('token', 6900), kind: 'day', text: 'Dec 18 · Liwa Festival' },
  { at: at('token', 7000), kind: 'in', ar: '👋 Anna بدت تتابع مزرعتك.', en: 'Anna is now following your farm.' },
  // a voice note for the followers
  { at: at('news', 500), kind: 'day', text: 'Mar 10' },
  { at: NEWS_REC[1] + 100, kind: 'voice', ar: NEWS.ar, en: NEWS.en, ms: NEWS_REC[1] - NEWS_REC[0], time: '08:20' },
  { at: at('news', 13600), kind: 'in', ar: `📣 نشرت كلامك لـ ${FOLLOWERS} متابع.`, en: `Posted for your ${FOLLOWERS} followers.` },
  // the palm
  { at: at('adopt', 7000), kind: 'day', text: 'May 2' },
  {
    at: at('adopt', 7200),
    kind: 'in',
    from: '🌴 طلب نخلة · palm request',
    ar: `Anna تبا تتبنى نخلة ${BARHI_AR} من مزرعتك. توافق؟`,
    en: 'Anna would like to adopt one of your Barhi palms. Agree?',
    buttons: ['✅ موافق', 'مب هالموسم'],
    tapAt: TAP.yes,
    answeredAt: TAP.yes + 300,
  },
  { at: TAP.yes + 300, kind: 'out', ar: '✅ موافق' },
  { at: at('approve', 2400), kind: 'in', ar: `تم 🌴 النخلة رقم ${PALM_NO} صارت لـAnna.`, en: `Done. Palm #${PALM_NO} is Anna’s.` },
  // the harvest
  { at: at('voice', 400), kind: 'day', text: 'Jul 14' },
  { at: NOTE_REC[1] + 100, kind: 'voice', ar: NOTE.ar, en: NOTE.en, ms: NOTE_REC[1] - NOTE_REC[0], time: '07:50' },
  { at: at('broadcast', 5000), kind: 'in', ar: `✅ وصل تحديثك لـ ${FOLLOWERS} متابع.`, en: `Your update reached ${FOLLOWERS} followers.` },
  { at: at('pickup', 5200), kind: 'in', ar: `📦 Anna تبا توصيل لتمر النخلة رقم ${PALM_NO}.`, en: `Anna would like palm #${PALM_NO}’s dates delivered.` },
]

const BARS = Array.from({ length: 26 }, (_, i) => 0.3 + Math.abs(Math.sin(i * 1.9) * Math.cos(i * 0.7)) * 0.7)

function FarmerChat({ t }: { t: number }) {
  const shown = WA.filter((w) => t >= w.at)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = body.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [shown.length])
  const rec = RECORDING.find(([a, b]) => t >= a && t < b)
  const tapAt = RECORDING.find(([a]) => t >= a - 400 && t < a + 700)?.[0]

  return (
    <div className="f-wa">
      <div className="f-wa-head">
        <span className="f-wa-avatar">ن</span>
        <div>
          <strong>Nakhlati · نخلتي</strong>
          <small>Your farm’s assistant</small>
        </div>
      </div>
      <div className="f-wa-body" ref={body}>
        {shown.map((w, i) => (
          <WaRow key={i} w={w} t={t} />
        ))}
      </div>
      <div className="f-wa-composer">
        {rec ? (
          <div className="f-wa-rec">
            <span className="f-rec-dot" />
            <span>{secs(t - rec[0])}</span>
            <span className="f-rec-bars">
              {BARS.slice(0, 16).map((h, i) => (
                <i key={i} style={{ height: `${h * 100}%`, animationDelay: `${-i * 0.09}s` }} />
              ))}
            </span>
          </div>
        ) : (
          <div className="f-wa-input">اكتب رسالة</div>
        )}
        <span className={cls('f-wa-mic', rec && 'on')}>
          <Icon name="mic" size={18} />
          {tapAt !== undefined && <Tap t={t} at={tapAt} />}
        </span>
      </div>
    </div>
  )
}

function WaRow({ w, t }: { w: Wa; t: number }) {
  if (w.kind === 'day') return <div className="f-wa-day">{w.text}</div>
  if (w.kind === 'voice')
    return (
      <div className="f-wa-bubble out f-in">
        <div className="f-voice">
          <Icon name="play" size={14} />
          <span className="f-voice-bars">
            {BARS.map((h, i) => (
              <i key={i} style={{ height: `${h * 100}%` }} />
            ))}
          </span>
          <span className="f-voice-time">{secs(w.ms)}</span>
        </div>
        <p className="f-ar" dir="rtl">
          {w.ar}
        </p>
        <small className="f-hint">{w.en}</small>
        <span className="f-wa-time">{w.time} ✓✓</span>
      </div>
    )
  const answered = w.kind === 'in' && w.answeredAt !== undefined && t >= w.answeredAt
  return (
    <>
      <div className={cls('f-wa-bubble', w.kind, 'f-in')}>
        {w.from && <span className="f-wa-from">{w.from}</span>}
        <p className="f-ar" dir="rtl">
          {w.ar}
        </p>
        {w.en && <small className="f-hint">{w.en}</small>}
        <span className="f-wa-time">{w.kind === 'out' ? '✓✓' : ''}</span>
      </div>
      {w.kind === 'in' && w.buttons && !answered && (
        <div className="f-wa-buttons f-in">
          {w.buttons.map((b, i) => (
            <span key={b} className="f-wa-btn">
              {b}
              {i === 0 && w.tapAt !== undefined && <Tap t={t} at={w.tapAt} />}
            </span>
          ))}
        </div>
      )}
    </>
  )
}

// ---------------- the buyer's phone ----------------

type Screen = 'token' | 'family' | 'feed' | 'adopt' | 'pending' | 'palm' | 'ripe' | 'pickup'

const SCREENS: [number, Screen][] = [
  [0, 'token'],
  [at('token', 3200), 'family'],
  [at('news', 13400), 'feed'],
  [at('adopt'), 'family'],
  [TAP.adoptBtn + 600, 'adopt'],
  [TAP.ask + 600, 'pending'],
  [at('approve', 3200), 'palm'],
  [at('broadcast', 3600), 'ripe'],
  [at('pickup'), 'pickup'],
]
function screenAt(t: number): Screen {
  let s: Screen = 'token'
  for (const [x, v] of SCREENS) if (t >= x) s = v
  return s
}

const NOTICES: { from: number; to: number; text: string; icon: string }[] = [
  { from: at('news', 13000), to: at('news', 15800), text: 'A new note from Salem, Oasis Farm', icon: 'bell' },
  { from: at('approve', 2700), to: at('approve', 5400), text: `Salem gave you palm #${PALM_NO} (Barhi).`, icon: 'palm' },
  { from: at('broadcast', 2800), to: at('broadcast', 5800), text: `Palm #${PALM_NO} is ripe. Your dates are ready.`, icon: 'palm' },
]

function BuyerScreen({ t }: { t: number }) {
  const screen = screenAt(t)
  const notice = NOTICES.find((n) => t >= n.from && t < n.to)
  return (
    <div className="f-app">
      {screen !== 'token' && (
        <div className="f-app-bar">
          <Icon name="palm" size={18} />
          <span>Nakhlati</span>
          <em>نخلتي</em>
          <span className="f-app-lang">EN</span>
        </div>
      )}
      <div className="f-app-body" key={screen}>
        {screen === 'token' && <TokenScreen t={t} />}
        {screen === 'family' && <FamilyScreen t={t} />}
        {screen === 'feed' && <FeedScreen />}
        {screen === 'adopt' && <AdoptScreen t={t} />}
        {screen === 'pending' && <PendingScreen />}
        {screen === 'palm' && <PalmScreen phase="kimri" />}
        {screen === 'ripe' && <PalmScreen phase="rutab" />}
        {screen === 'pickup' && <PickupScreen t={t} />}
      </div>
      {notice && (
        <div className="f-notice" key={notice.from}>
          <Icon name={notice.icon} size={16} />
          <div>
            <strong>Nakhlati · now</strong>
            <span>{notice.text}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function TokenScreen({ t }: { t: number }) {
  const tapped = t >= TAP.token
  return (
    <div className="f-token">
      <img src="/img/liwa-festival.jpg" alt="" />
      <div className="f-token-inner">
        <span className="f-eyebrow">Liwa Festival · booth 14</span>
        <span className={cls('f-coin', tapped && 'tapped')}>
          <Icon name="palm" size={44} />
          <Tap t={t} at={TAP.token} />
        </span>
        <strong>{tapped ? 'Opening Oasis Farm…' : 'Scan the farm’s token'}</strong>
        <span>No app. No account.</span>
      </div>
    </div>
  )
}

/** The family page as the site shows it: the farm's frame with its three actions. */
function FamilyScreen({ t }: { t: number }) {
  const follows = t >= TAP.follow
  return (
    <div className="f-family">
      <img src={PHOTO} alt="" />
      <div className="f-family-inner">
        <span className="f-eyebrow light">Liwa · A family to follow</span>
        <strong>{FARM.name}</strong>
        <span className="f-ar-name">
          {FARM.nameAr} · {FARM.farmerAr}
        </span>
        <div className="f-family-actions">
          <span className={cls('f-btn wide', follows ? 'on-dark' : 'primary')}>
            {follows ? '✓ Following' : 'Follow farm +'}
            <Tap t={t} at={TAP.follow} />
          </span>
          <span className="f-btn wide on-dark">
            <Icon name="palm" size={14} /> Adopt a palm
            <Tap t={t} at={TAP.adoptBtn} />
          </span>
          <span className="f-btn wide on-dark">
            <Icon name="cube" size={14} /> Walk the farm in 3D
          </span>
        </div>
      </div>
    </div>
  )
}

/** Farms I follow: the note from the family, as a card in the feed. */
function FeedScreen() {
  return (
    <div className="f-feed">
      <div className="f-feed-head">
        <span className="f-eyebrow red">Farms I follow</span>
        <h3 className="f-title">Their stories. Your season.</h3>
      </div>
      <article className="f-post f-in">
        <div className="f-post-head">
          <span className="f-avatar sm farmer">S</span>
          <div>
            <strong>{FARM.name}</strong>
            <small>Salem · just now</small>
          </div>
        </div>
        <p className="f-post-text">{NEWS.en}</p>
        <small className="f-tr">
          <Icon name="mic" size={12} /> From Salem’s voice note in Arabic
        </small>
      </article>
    </div>
  )
}

function AdoptScreen({ t }: { t: number }) {
  const picked = t >= TAP.barhi
  return (
    <div className="f-card">
      <div className="f-art">
        <PalmArt fill phase="rutab" color={picked ? BARHI : VARIETY_INFO.khenaizi.color} />
      </div>
      <div className="f-pad">
        <span className="f-eyebrow red">Adopt a palm</span>
        <h3 className="f-title">Follow one palm through the season</h3>
        <div className="f-chips">
          {(['khenaizi', 'khalas', 'barhi'] as const).map((v) => (
            <span key={v} className={cls('f-chip', picked && v === 'barhi' && 'on')}>
              <span className="f-dot" style={{ background: VARIETY_INFO[v].color }} />
              {tr(VARIETY[v], 'en')}
              {v === 'barhi' && <Tap t={t} at={TAP.barhi} />}
            </span>
          ))}
        </div>
        <span className="f-btn primary wide">
          <Icon name="palm" size={14} /> Ask Salem for a palm
          <Tap t={t} at={TAP.ask} />
        </span>
      </div>
    </div>
  )
}

function PendingScreen() {
  return (
    <div className="f-card">
      <div className="f-art pending">
        <PalmArt fill phase="sapling" color={BARHI} />
      </div>
      <div className="f-pad">
        <span className="f-eyebrow red">Your palm · Barhi</span>
        <h3 className="f-title">Waiting for Salem</h3>
        <span className="f-pending">
          <i /> Sent to Salem on WhatsApp
        </span>
      </div>
    </div>
  )
}

const STEPS: Stage[] = ['kimri', 'khalal', 'rutab', 'tamr']

function PalmScreen({ phase }: { phase: 'kimri' | 'rutab' }) {
  const ripe = phase === 'rutab'
  const now = STEPS.indexOf(phase)
  return (
    <div className={cls('f-palm', ripe && 'ripe')}>
      <span className="f-eyebrow red">
        Your palm · #{PALM_NO} · Barhi
      </span>
      <h3 className="f-title big">{ripe ? 'Your dates are ready' : 'Green dates are forming'}</h3>
      <div className="f-palm-art">
        <PalmArt phase={phase} color={BARHI} box={ripe ? PALM_NO : undefined} />
      </div>
      <ol className="f-track">
        {STEPS.map((s, i) => (
          <li key={s} className={cls(i < now && 'done', i === now && 'now')}>
            <i />
            {s}
          </li>
        ))}
      </ol>
      {ripe && (
        <p className="f-kept f-in">
          <Icon name="check" size={13} /> 5 kg set aside for you
        </p>
      )}
    </div>
  )
}

function PickupScreen({ t }: { t: number }) {
  const picked = t >= TAP.delivery
  const done = t >= TAP.confirm + 400
  if (done)
    return (
      <div className="f-palm ripe">
        <span className="f-eyebrow red">Your palm · #{PALM_NO} · Barhi</span>
        <div className="f-palm-art small">
          <PalmArt phase="rutab" color={BARHI} box={PALM_NO} />
        </div>
        <div className="f-done f-in">
          <span>
            <Icon name="check" size={18} />
          </span>
          <div>
            <strong>Delivery</strong>
            <small>Salem will message you about the day.</small>
          </div>
        </div>
      </div>
    )
  return (
    <div className="f-pad f-pickup">
      <span className="f-eyebrow red">Your dates · 5 kg Barhi</span>
      <h3 className="f-title">How would you like them?</h3>
      {(
        [
          ['palm', 'Pick up at the farm', 'Meet Salem in Liwa'],
          ['truck', 'Delivery', 'To your door, in a cool box'],
        ] as const
      ).map(([icon, label, sub], i) => (
        <div key={label} className={cls('f-option', picked && i === 1 && 'on')}>
          <span className="f-option-icon">
            <Icon name={icon} size={18} />
          </span>
          <div>
            <strong>{label}</strong>
            <small>{sub}</small>
          </div>
          {i === 1 && <Tap t={t} at={TAP.delivery} />}
        </div>
      ))}
      <span className={cls('f-btn primary wide', !picked && 'off')}>
        <Icon name="check" size={14} /> Confirm
        <Tap t={t} at={TAP.confirm} />
      </span>
    </div>
  )
}

// ---------------- between the phones ----------------

/**
 * A message crossing the lane: 0 is the farmer's phone, 0.5 Nakhlati, 1 the buyer's phone.
 * A voice note stops at Nakhlati; what goes on to the buyer is what the assistant made of it.
 */
type Flight = { from: number; path: [number, number]; label: string; icon: string }
const FLIGHTS: Flight[] = [
  { from: at('token', 6000), path: [1, 0], label: 'New follower', icon: 'bell' },
  { from: NEWS_REC[1] + 300, path: [0, 0.5], label: 'Voice note', icon: 'mic' },
  { from: at('news', 12200), path: [0.5, 1], label: 'New post', icon: 'feed' },
  { from: at('adopt', 6100), path: [1, 0], label: 'Palm request', icon: 'palm' },
  { from: at('approve', 1900), path: [0, 1], label: `Palm #${PALM_NO}`, icon: 'check' },
  { from: NOTE_REC[1] + 300, path: [0, 0.5], label: 'Voice note', icon: 'mic' },
  { from: at('broadcast', 2000), path: [0.5, 1], label: 'Barhi is ripe', icon: 'bell' },
  { from: at('pickup', 4100), path: [1, 0], label: 'Delivery', icon: 'truck' },
]
const FLY_MS = 1200

function Middle({ t, scene }: { t: number; scene: Scene }) {
  const local = t - START[scene.id]
  const flight = FLIGHTS.find((f) => t >= f.from && t < f.from + FLY_MS)
  const p = flight ? (t - flight.from) / FLY_MS : 0
  const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
  const x = flight ? flight.path[0] + (flight.path[1] - flight.path[0]) * eased : 0
  return (
    <div className="f-middle">
      <div className="f-lane">
        <span className="f-lane-end">WhatsApp</span>
        <span className="f-lane-line" />
        <span className="f-lane-hub">
          <Icon name="palm" size={16} /> Nakhlati
        </span>
        <span className="f-lane-line" />
        <span className="f-lane-end">Any phone</span>
        {flight && (
          <span className="f-packet" style={{ left: `${6 + x * 88}%` }}>
            <Icon name={flight.icon} size={14} /> {flight.label}
          </span>
        )}
      </div>
      <div className="f-mid-card-wrap">{midCard(scene, local)}</div>
    </div>
  )
}

function MidCard({ label, children, tone }: { label: string; children: ReactNode; tone?: 'voice' }) {
  return (
    <div className={cls('f-mid-card', tone && `f-mid-${tone}`)}>
      <span className="f-mid-label">
        {tone === 'voice' && <Icon name="mic" size={13} />} {label}
      </span>
      {children}
    </div>
  )
}

/** What Salem said, in Arabic, and what it means, in English. */
function Heard({ ar, en }: { ar: string; en: string }) {
  return (
    <div className="f-heard f-in">
      <p className="f-ar" dir="rtl">
        {ar}
      </p>
      <p className="f-heard-en">“{en}”</p>
    </div>
  )
}

/** When the assistant's card appears: just after the voice note is sent. */
const NEWS_HEARD = NEWS_REC[1] + 500 - START.news
const NOTE_HEARD = NOTE_REC[1] + 500 - START.voice

function midCard(scene: Scene, ms: number): ReactNode {
  switch (scene.id) {
    case 'token':
      return (
        ms > 3200 && (
          <MidCard label="Festival token" key="token">
            <p className="f-mid-big">One scan opens the family’s page.</p>
            <p className="f-mid-small">No app to install, no account.</p>
          </MidCard>
        )
      )
    case 'news':
      return (
        ms > NEWS_HEARD && (
          <MidCard label="The assistant heard" tone="voice" key="news">
            <Heard ar={NEWS.ar} en={NEWS.en} />
            {ms > 11800 && (
              <p className="f-mid-done f-in">
                <Icon name="check" size={15} /> Posted for {FOLLOWERS} followers, in their languages
              </p>
            )}
          </MidCard>
        )
      )
    case 'adopt':
      return (
        ms > 6200 && (
          <MidCard label="Translated for Salem" key="adopt">
            <div className="f-trans">
              <span className="f-lang">EN</span>
              <span>Anna would like a Barhi palm.</span>
            </div>
            <div className="f-trans ar">
              <span className="f-lang">AR</span>
              <span dir="rtl">Anna تبا تتبنى نخلة برحي</span>
            </div>
          </MidCard>
        )
      )
    case 'approve':
      return (
        ms > 2000 && (
          <MidCard label="Palm assigned" key="approve">
            <p className="f-mid-big">Palm #{PALM_NO} is Anna’s.</p>
            <p className="f-mid-small">It changes with every update Salem sends.</p>
          </MidCard>
        )
      )
    case 'voice':
      return (
        ms > NOTE_HEARD && (
          <MidCard label="The assistant heard" tone="voice" key="voice">
            <Heard ar={NOTE.ar} en={NOTE.en} />
            <div className="f-fields">
              {(
                [
                  [8400, 'Dates', 'Barhi'],
                  [9100, 'Ripeness', 'Ripe'],
                  [9800, 'When', 'This week'],
                ] as const
              ).map(
                ([from, k, v]) =>
                  ms > from && (
                    <span key={k} className="f-field f-in">
                      <small>{k}</small>
                      <strong>{v}</strong>
                    </span>
                  )
              )}
            </div>
          </MidCard>
        )
      )
    case 'broadcast':
      return (
        <MidCard label={`Sent to ${FOLLOWERS} followers`} key="broadcast">
          {(
            [
              ['English', NOTE.en, false],
              ['Arabic · Egypt', NOTE.egy, true],
              ['Hindi', NOTE.hi, false],
            ] as const
          ).map(([l, text, rtl], i) => (
            <div key={l} className={cls('f-trans f-in', rtl && 'ar')} style={{ animationDelay: `${0.3 + i * 0.6}s` }}>
              <span className="f-lang">{l}</span>
              <span dir={rtl ? 'rtl' : 'ltr'}>{text}</span>
            </div>
          ))}
        </MidCard>
      )
    case 'pickup':
      return (
        ms > 4200 && (
          <MidCard label="Sent to Salem" key="pickup">
            <p className="f-mid-big">Palm #{PALM_NO}: delivery</p>
            <p className="f-mid-small">In Arabic, on the same chat.</p>
          </MidCard>
        )
      )
    default:
      return null
  }
}

// ---------------- the list of voice commands ----------------

const COMMANDS: { ar: string; does: string; who: string }[] = [
  { ar: NOTE.ar, does: 'Harvest update', who: 'followers told, palms ripen' },
  { ar: COMING, does: 'Coming up', who: 'the page shows what’s next' },
  { ar: NEWS.ar, does: 'News from the farm', who: 'a post in every feed' },
  { ar: '✅ موافق', does: 'One tap', who: 'a buyer gets their palm' },
]

function Commands({ ms }: { ms: number }) {
  return (
    <div className="f-wide f-in">
      <span className="f-mid-label">
        <Icon name="mic" size={13} /> The farm page, by voice
      </span>
      <h2 className="f-wide-title">Salem only speaks. The assistant does the rest.</h2>
      <ol className="f-commands">
        {COMMANDS.map((c, i) => (
          <li key={c.does} className={cls(ms > 600 + i * 900 && 'on')}>
            <span className="f-cmd-ar" dir="rtl">
              {c.ar}
            </span>
            <span className="f-cmd-arrow">→</span>
            <span className="f-cmd-does">
              <strong>{c.does}</strong>
              <small>{c.who}</small>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ---------------- opening and closing ----------------

function Intro({ t = 0, cover, onPlay }: { t?: number; cover?: boolean; onPlay?: () => void }) {
  return (
    <div className={cls('f-intro', !cover && t > 9300 && 'out')}>
      <img src="/img/liwa-festival.jpg" alt="" />
      <div className="f-intro-inner">
        <span className="f-intro-logo">
          <Icon name="palm" size={40} />
        </span>
        <h1>
          Nakhlati <em>نخلتي</em>
        </h1>
        <p>The farm you meet at Liwa Festival, all year round.</p>
        <div className="f-intro-sides">
          <span>
            <b>Left</b> Salem, the farmer
          </span>
          <span>
            <b>Right</b> Anna, the buyer
          </span>
        </div>
        {cover && (
          <>
            <button className="f-play" onClick={onPlay} autoFocus>
              <Icon name="play" size={26} />
              <span>Play the demo · {fmt(TOTAL)}</span>
            </button>
            <span className="f-sound-hint">
              <Icon name="sound" size={16} /> Best with sound on: you’ll hear Salem’s voice notes
            </span>
          </>
        )}
      </div>
      <div className="f-sadu" />
    </div>
  )
}

/** Not another marketplace: a way to stay close to the people who grow your dates. */
function NotAMarketplace({ t }: { t: number }) {
  return (
    <div className={cls('f-promise', t > 6900 && 'out')}>
      <span className="f-promise-eyebrow">What Nakhlati is</span>
      <h2>Not another marketplace.</h2>
      <p>A simple way to stay close to the family who grows your dates — long after the festival.</p>
      <div className="f-promise-roles">
        <span>
          <Icon name="mic" size={18} /> The farmer only speaks
        </span>
        <span>
          <Icon name="feed" size={18} /> The buyer only reads
        </span>
        <span>
          <Icon name="palm" size={18} /> Nakhlati does the rest
        </span>
      </div>
      <div className="f-sadu" />
    </div>
  )
}

function Outro({ t }: { t: number }) {
  const year = [
    ['December', 'Scans the farm’s token'],
    ['Between visits', 'Follows the family, adopts a palm'],
    ['July', 'Hears what’s ripe'],
    ['All year', 'Stays close to the same family'],
  ]
  return (
    <div className="f-outro">
      <div className="f-sadu top" />
      <h2>The farm you met at the festival, all year round.</h2>
      <ol className="f-year">
        {year.map(([when, what], i) => (
          <li key={when} style={{ animationDelay: `${0.4 + i * 0.4}s` }}>
            <i />
            <strong>{when}</strong>
            <span>{what}</span>
          </li>
        ))}
      </ol>
      <div className="f-stats">
        {(
          [
            ['1', 'WhatsApp chat for the farmer'],
            [String(FOLLOWERS), 'followers told at once'],
            ['0', 'new apps to learn'],
          ] as const
        ).map(([n, l], i) => (
          <div key={l} style={{ animationDelay: `${2.2 + i * 0.3}s` }}>
            <strong>{n}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>
      {t > 4000 && (
        <p className="f-outro-foot f-in">
          <Icon name="palm" size={18} /> Nakhlati · نخلتي — sample farm and data
        </p>
      )}
    </div>
  )
}

// ---------------- controls ----------------

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms / 1000) % 60)).padStart(2, '0')}`

function Controls({
  t,
  playing,
  muted,
  onToggle,
  onSeek,
  onRestart,
  onMute,
  onFull,
}: {
  t: number
  playing: boolean
  muted: boolean
  onToggle: () => void
  onSeek: (t: number) => void
  onRestart: () => void
  onMute: () => void
  onFull: () => void
}) {
  return (
    <div className="f-controls">
      <button onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'}>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      <div className="f-scrub">
        {SCENES.map((s) => {
          const p = Math.max(0, Math.min(1, (t - START[s.id]) / s.ms))
          return (
            <button
              key={s.id}
              className="f-seg"
              style={{ flexGrow: s.ms }}
              title={CHAPTERS[s.chapter].title}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                onSeek(START[s.id] + ((e.clientX - r.left) / r.width) * s.ms)
              }}
            >
              <i style={{ width: `${p * 100}%` }} />
            </button>
          )
        })}
      </div>
      <span className="f-time">
        {fmt(t)} / {fmt(TOTAL)}
      </span>
      <button onClick={onMute} aria-label={muted ? 'Sound on' : 'Mute'} title="Sound (M)">
        <Icon name={muted ? 'muted' : 'sound'} size={18} />
      </button>
      <button onClick={onRestart} aria-label="Restart" title="Restart (R)">
        <Icon name="restart" size={18} />
      </button>
      <button onClick={onFull} aria-label="Full screen" title="Full screen (F)">
        <Icon name="expand" size={18} />
      </button>
      <button onClick={() => navigate('/')} aria-label="Back to the site" title="Back to the site (Esc)">
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}
