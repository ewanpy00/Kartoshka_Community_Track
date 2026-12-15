/**
 * The demo film at #/film. It plays like a video: the farmer's WhatsApp on the
 * left, the buyer's phone on the right, and in between what Nakhlati does with
 * each message. Nothing is recorded: every frame is drawn from the film's clock,
 * so it can be paused, scrubbed and replayed on a projector.
 *
 * Keys: Space play/pause · ← → previous/next scene · R restart · F full screen · Esc back to the site.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PalmArt } from '../components/AdoptPalm'
import { cls, Icon } from '../components/ui'
import { FARM_IMAGES } from '../data/farm-images'
import { QTY, STAGE, TIMING, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Stage } from '../data/types'
import { navigate } from '../site/router'
import { at, CHAPTERS, COMING, FARM, FOLLOWERS, NEWS, NOTE, PALM_NO, SCENES, sceneAt, SOLD_OUT, START, SUMMARY, TOTAL, type Scene, type SceneId } from './script'

const W = 1600
const H = 900
const BARHI = VARIETY_INFO.barhi.color
const PHOTO = FARM_IMAGES[FARM.id] ?? '/img/date-farm.jpg'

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
      const next = Math.min(TOTAL, now.current + ms - last)
      last = ms
      now.current = next
      setTime(next)
      if (next >= TOTAL) setPlaying(false)
      else id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing])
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
  const scale = useFit()
  const idle = useIdle(playing)
  const scene = sceneAt(t)
  const idx = SCENES.indexOf(scene)
  const started = t > 0 || playing
  const focus = focusAt(t)

  const play = () => {
    if (t >= TOTAL) setT(0)
    setPlaying(true)
  }
  const restart = () => {
    setT(0)
    setPlaying(true)
  }
  const toggle = () => (playing ? setPlaying(false) : play())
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
        <Caption scene={scene} />
        {scene.id === 'intro' && started && <Intro t={t - START.intro} />}
        {!started && <Intro cover onPlay={play} />}
        {scene.id === 'promise' && <NotAMarketplace t={t - START.promise} />}
        {scene.id === 'outro' && <Outro t={t - START.outro} />}
        {started && <Controls t={t} playing={playing} onToggle={toggle} onSeek={setT} onRestart={restart} onFull={fullscreen} />}
      </div>
    </div>
  )
}

// ---------------- frame ----------------

type Focus = 'farmer' | 'buyer' | 'both' | 'none'
/** Which side the audience should look at; the other one dims a little. */
const FOCUS: [number, Focus][] = [
  [0, 'both'],
  [at('token'), 'buyer'],
  [at('token', 3600), 'both'],
  [at('news'), 'farmer'],
  [at('news', 6000), 'buyer'],
  [at('adopt'), 'buyer'],
  [at('adopt', 3400), 'farmer'],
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
  news: '06:40',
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
        <strong>{farmer ? 'Salem · the farmer' : 'Anna · the buyer'}</strong>
        <span>{farmer ? `${FARM.name}, Liwa · Emirati Arabic · only WhatsApp, by voice` : 'Dubai · reads English · met the farm at the festival'}</span>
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

function Caption({ scene }: { scene: Scene }) {
  if (!scene.caption) return null
  return (
    <p className="f-caption" key={scene.id}>
      {scene.caption}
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
  | { at: number; kind: 'voice'; ar: string; en: string; seconds: number; time: string }

const AR = {
  barhi: tr(VARIETY.barhi, 'ar-AE'),
  stage: tr(STAGE[SUMMARY.stage!], 'ar-AE'),
  qty: tr(QTY[SUMMARY.qty], 'ar-AE'),
  timing: tr(TIMING[SUMMARY.timing], 'ar-AE'),
}

/** When Salem holds the mic: [start, end] on the film's clock. */
const RECORDING: [number, number][] = [
  [at('news', 600), at('news', 3600)],
  [at('voice', 700), at('voice', 4200)],
]

const WA: Wa[] = [
  { at: at('token', 3900), kind: 'day', text: 'Dec 18 · Liwa Festival' },
  {
    at: at('token', 4200),
    kind: 'in',
    ar: `👋 Anna بدت تتابع مزرعتك من توكن المهرجان. صار عندك ${FOLLOWERS - 1} متابع.`,
    en: `Anna started following your farm from the festival token. You now have ${FOLLOWERS - 1} followers.`,
  },
  // a voice command: a note for every follower
  { at: at('news', 300), kind: 'day', text: 'Mar 3' },
  { at: at('news', 3700), kind: 'voice', ar: NEWS.t['ar-AE']!, en: NEWS.t.en!, seconds: NEWS.audio?.seconds ?? 5, time: '06:40' },
  {
    at: at('news', 5400),
    kind: 'in',
    ar: `📣 نشرت الخبر على صفحة المزرعة، ووصل لـ ${FOLLOWERS} متابع.`,
    en: `Posted on your family page; ${FOLLOWERS} followers told, each in their language.`,
  },
  // the palm
  { at: at('adopt', 3500), kind: 'day', text: 'May 2' },
  {
    at: at('adopt', 3700),
    kind: 'in',
    from: '🌴 طلب نخلة · palm request',
    ar: `Anna تبا تتبنى نخلة ${AR.barhi} من مزرعتك هالموسم. نحفظ لها ٥ كيلو من تمرها. توافق؟`,
    en: 'Anna wants to adopt one of your Barhi palms. 5 kg of its dates are kept for her. Agree?',
    buttons: ['✅ موافق', 'مب هالموسم'],
    tapAt: at('approve', 1400),
    answeredAt: at('approve', 1700),
  },
  { at: at('approve', 1800), kind: 'out', ar: '✅ موافق' },
  {
    at: at('approve', 2400),
    kind: 'in',
    ar: `تم 🌴 النخلة رقم ${PALM_NO} صارت لـAnna. كل تحديث ترسله عن ال${AR.barhi} بتشوفه على نخلتها.`,
    en: `Done. Palm #${PALM_NO} is Anna’s. Every update you send about Barhi shows up on her palm.`,
  },
  // the harvest
  { at: at('voice', 400), kind: 'day', text: 'Jul 14' },
  { at: at('voice', 4300), kind: 'voice', ar: NOTE.ar, en: NOTE.en, seconds: NOTE.seconds, time: '07:50' },
  {
    at: at('broadcast', 1500),
    kind: 'in',
    ar: `✅ وصل التحديث: ${AR.barhi} · ${AR.stage} · ${AR.qty} · ${AR.timing}. أرسلته لـ ${FOLLOWERS} متابع.`,
    en: `Update received: Barhi · rutab · plenty · this week. Sent to ${FOLLOWERS} followers.`,
  },
  {
    at: at('pickup', 4800),
    kind: 'in',
    ar: `📦 صاحبة النخلة رقم ${PALM_NO} (Anna) تبا توصيل إلى دبي. كلمها واتفقوا على اليوم.`,
    en: `The owner of palm #${PALM_NO} (Anna) wants delivery to Dubai. Message her to agree on the day.`,
  },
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
  const secs = rec ? Math.floor((t - rec[0]) / 1000) : 0
  const tapAt = RECORDING.find(([a]) => t >= a - 400 && t < a + 700)?.[0]

  return (
    <div className="f-wa">
      <div className="f-wa-head">
        <span className="f-wa-avatar">ن</span>
        <div>
          <strong>Nakhlati · نخلتي</strong>
          <small>Business account · your farm’s assistant</small>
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
            <span>0:0{secs}</span>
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
          <span className="f-voice-time">0:0{w.seconds}</span>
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
        <div className={cls('f-wa-buttons f-in', w.buttons.length === 1 && 'one')}>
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
  [at('token', 2600), 'family'],
  [at('news', 6600), 'feed'],
  [at('adopt'), 'adopt'],
  [at('adopt', 3100), 'pending'],
  [at('approve', 3000), 'palm'],
  [at('broadcast', 4000), 'ripe'],
  [at('pickup'), 'pickup'],
]
function screenAt(t: number): Screen {
  let s: Screen = 'token'
  for (const [x, v] of SCREENS) if (t >= x) s = v
  return s
}

const NOTICES: { from: number; to: number; text: string; icon: string }[] = [
  { from: at('news', 6000), to: at('news', 8600), text: 'A new note from Salem, Oasis Farm', icon: 'bell' },
  { from: at('approve', 2700), to: at('approve', 5000), text: `Salem gave you palm #${PALM_NO} (Barhi).`, icon: 'palm' },
  { from: at('broadcast', 2500), to: at('broadcast', 5200), text: `Palm #${PALM_NO} is ripe. Your dates are ready.`, icon: 'palm' },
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
  const tapped = t >= at('token', 2000)
  return (
    <div className="f-token">
      <img src="/img/liwa-festival.jpg" alt="" />
      <div className="f-token-inner">
        <span className="f-eyebrow">Liwa Festival · booth 14</span>
        <span className={cls('f-coin', tapped && 'tapped')}>
          <Icon name="palm" size={44} />
          <Tap t={t} at={at('token', 2000)} />
        </span>
        <strong>{tapped ? 'Opening Oasis Farm…' : 'Scan the farm’s token'}</strong>
        <span>No app. No account.</span>
      </div>
    </div>
  )
}

function FarmHeader({ compact }: { compact?: boolean }) {
  return (
    <div className={cls('f-farm-banner', compact && 'compact')}>
      <img src={PHOTO} alt="" />
      <div>
        {!compact && <span className="f-eyebrow light">Liwa · A family to follow</span>}
        <strong>{FARM.name}</strong>
        <span className="f-ar-name">
          {FARM.nameAr} · {FARM.farmerAr}
        </span>
      </div>
    </div>
  )
}

/** The family page, as the site shows it: who they are, follow, and the latest from the farm. */
function FamilyScreen({ t }: { t: number }) {
  const follows = t >= at('token', 3600)
  return (
    <>
      <FarmHeader />
      <div className="f-pad">
        <p className="f-muted">{FARM.farmer} grows dates in Liwa. Follow the family for harvest news and everyday moments, in your language.</p>
        <span className={cls('f-btn wide', follows ? 'done' : 'primary')}>
          {follows ? '✓ Following this family' : 'Follow farm +'}
          <Tap t={t} at={at('token', 3600)} />
        </span>
        <div className="f-section">What’s growing</div>
        {(['khenaizi', 'khalas', 'barhi'] as const).map((v) => (
          <div key={v} className="f-variety">
            <span className="f-dot" style={{ background: VARIETY_INFO[v].color }} />
            <strong>{tr(VARIETY[v], 'en')}</strong>
            <span className="f-muted">{VARIETY_INFO[v].taste.split(',')[0]}</span>
          </div>
        ))}
      </div>
    </>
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
            <small>Salem · Liwa · just now</small>
          </div>
        </div>
        <span className="f-eyebrow">Life on the farm</span>
        <p className="f-post-text">{NEWS.body!.en}</p>
        <small className="f-tr">From a voice note in Emirati Arabic · Read original</small>
      </article>
      <article className="f-post faded">
        <div className="f-post-head">
          <span className="f-avatar sm farmer">S</span>
          <div>
            <strong>{FARM.name}</strong>
            <small>Salem · Dec 18</small>
          </div>
        </div>
        <p className="f-post-text">Welcome to everyone who visited us at the festival.</p>
      </article>
    </div>
  )
}

function AdoptScreen({ t }: { t: number }) {
  const picked = t >= at('adopt', 1500)
  return (
    <>
      <FarmHeader compact />
      <div className="f-card">
        <div className="f-art">
          <PalmArt fill phase="rutab" color={picked ? BARHI : VARIETY_INFO.khenaizi.color} />
        </div>
        <div className="f-pad">
          <span className="f-eyebrow red">Adopt a palm</span>
          <h3 className="f-title">Follow one palm through the season</h3>
          <p className="f-muted">Salem keeps 5 kg of its dates for you.</p>
          <div className="f-chips">
            {(['khenaizi', 'khalas', 'barhi'] as const).map((v) => (
              <span key={v} className={cls('f-chip', picked && v === 'barhi' && 'on')}>
                <span className="f-dot" style={{ background: VARIETY_INFO[v].color }} />
                {tr(VARIETY[v], 'en')}
                {v === 'barhi' && <Tap t={t} at={at('adopt', 1500)} />}
              </span>
            ))}
          </div>
          <span className="f-btn primary wide">
            <Icon name="palm" size={14} /> Ask Salem for a palm
            <Tap t={t} at={at('adopt', 3000)} />
          </span>
        </div>
      </div>
    </>
  )
}

function PendingScreen() {
  return (
    <>
      <FarmHeader compact />
      <div className="f-card">
        <div className="f-art pending">
          <PalmArt fill phase="sapling" color={BARHI} />
        </div>
        <div className="f-pad">
          <span className="f-eyebrow red">Your palm · Barhi</span>
          <h3 className="f-title">Waiting for Salem</h3>
          <p className="f-muted">Your request is on Salem’s WhatsApp. Once it’s a yes, your palm gets its number.</p>
          <span className="f-pending">
            <i /> Sent just now
          </span>
        </div>
      </div>
    </>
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
      <h3 className="f-title big">{ripe ? 'Your harvest is waiting' : 'Green dates are forming'}</h3>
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
      {ripe ? (
        <blockquote className="f-quote">
          “{NOTE.en}”<cite>— Salem, Jul 14 · translated from Emirati Arabic</cite>
        </blockquote>
      ) : (
        <p className="f-kept">
          <Icon name="check" size={13} /> 5 kg of this palm’s dates are kept for you
        </p>
      )}
    </div>
  )
}

function PickupScreen({ t }: { t: number }) {
  const picked = t >= at('pickup', 1600)
  const city = t >= at('pickup', 2800)
  const done = t >= at('pickup', 3800)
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
            <strong>Delivery · Dubai</strong>
            <small>Salem knows, and will message you about the day.</small>
          </div>
        </div>
      </div>
    )
  return (
    <div className="f-pad f-pickup">
      <span className="f-eyebrow red">Your harvest · 5 kg Barhi</span>
      <h3 className="f-title">How would you like your dates?</h3>
      {(
        [
          ['palm', 'Pick up at the farm', 'Liwa, and meet Salem'],
          ['pin', 'Liwa Festival booth', 'Salem brings your box'],
          ['truck', 'Delivery', 'To your city, in a cool box'],
        ] as const
      ).map(([icon, label, sub], i) => (
        <div key={label} className={cls('f-option', picked && i === 2 && 'on')}>
          <span className="f-option-icon">
            <Icon name={icon} size={18} />
          </span>
          <div>
            <strong>{label}</strong>
            <small>{sub}</small>
          </div>
          {i === 2 && <Tap t={t} at={at('pickup', 1600)} />}
        </div>
      ))}
      {picked && (
        <div className="f-chips f-in">
          {['Abu Dhabi', 'Al Ain', 'Dubai', 'Sharjah'].map((c) => (
            <span key={c} className={cls('f-chip', city && c === 'Dubai' && 'on')}>
              {c}
              {c === 'Dubai' && <Tap t={t} at={at('pickup', 2800)} />}
            </span>
          ))}
        </div>
      )}
      <span className={cls('f-btn primary wide', !city && 'off')}>
        <Icon name="check" size={14} /> Confirm
        <Tap t={t} at={at('pickup', 3600)} />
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
  { from: at('token', 3700), path: [1, 0], label: 'New follower', icon: 'bell' },
  { from: at('news', 3700), path: [0, 0.5], label: 'Voice note · 5 s', icon: 'mic' },
  { from: at('news', 5000), path: [0.5, 1], label: 'Post · 3 languages', icon: 'feed' },
  { from: at('adopt', 3000), path: [1, 0], label: 'Palm request · translated', icon: 'palm' },
  { from: at('approve', 1900), path: [0, 1], label: `Palm #${PALM_NO}`, icon: 'check' },
  { from: at('voice', 4300), path: [0, 0.5], label: 'Voice note · 4 s', icon: 'mic' },
  { from: at('broadcast', 1900), path: [0.5, 1], label: 'Barhi is ripe', icon: 'bell' },
  { from: at('pickup', 3900), path: [1, 0], label: 'Delivery · Dubai', icon: 'truck' },
]
const FLY_MS = 1100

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
        <span className="f-lane-end">Web, any phone</span>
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

/**
 * What the assistant makes of a voice note: what it heard, what it understood
 * (the action and its details) and what it did. Shown the same way for every
 * voice note, so the audience learns the pattern once.
 */
function Parsed({ ms, heard, action, fields, done, doneAt = 2600 }: { ms: number; heard: string; action: string; fields: [string, string][]; done?: string; doneAt?: number }) {
  return (
    <MidCard label="Voice note · read by the assistant" tone="voice">
      <div className="f-step f-in">
        <span className="f-step-n">1</span>
        <div>
          <small>Heard · Emirati Arabic</small>
          <p className="f-ar" dir="rtl">
            {heard}
          </p>
        </div>
      </div>
      {ms > 900 && (
        <div className="f-step f-in">
          <span className="f-step-n">2</span>
          <div>
            <small>Understood</small>
            <div className="f-fields">
              <span className="f-field cmd">
                <small>Action</small>
                <strong>{action}</strong>
              </span>
              {fields.map(([k, v], i) => (
                <span key={k} className="f-field" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
                  <small>{k}</small>
                  <strong>{v}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {done && ms > doneAt && (
        <div className="f-step f-in">
          <span className="f-step-n done">
            <Icon name="check" size={13} />
          </span>
          <div>
            <small>Done</small>
            <p className="f-done-line">{done}</p>
          </div>
        </div>
      )}
    </MidCard>
  )
}

function midCard(scene: Scene, ms: number): ReactNode {
  switch (scene.id) {
    case 'token':
      return (
        ms > 2600 && (
          <MidCard label="Festival token" key="token">
            <p className="f-mid-big">One scan opens the family’s page. One tap follows it.</p>
            <p className="f-mid-small">Salem is told on WhatsApp. Nothing for Anna to install.</p>
          </MidCard>
        )
      )
    case 'news':
      return (
        ms > 3900 && (
          <Parsed
            key="news"
            ms={ms - 3900}
            heard={NEWS.t['ar-AE']!}
            action="Note for the followers"
            fields={[
              ['About', 'pollination'],
              ['To', `${FOLLOWERS} followers`],
            ]}
            done="On the family page and in every follower’s feed, in English, Egyptian Arabic and Hindi"
            doneAt={1300}
          />
        )
      )
    case 'adopt':
      return (
        ms > 3000 && (
          <MidCard label="Translated for the farmer" key="adopt">
            <div className="f-trans">
              <span className="f-lang">EN</span>
              <span>Anna would like a Barhi palm.</span>
            </div>
            <div className="f-trans ar">
              <span className="f-lang">AR · UAE</span>
              <span dir="rtl">Anna تبا تتبنى نخلة برحي</span>
            </div>
          </MidCard>
        )
      )
    case 'approve':
      return (
        ms > 1900 && (
          <MidCard label="Palm assigned" key="approve">
            <p className="f-mid-big">
              Palm #{PALM_NO} · Barhi · 5 kg kept for Anna
            </p>
            <p className="f-mid-small">From now on, every update about Barhi reaches her palm.</p>
          </MidCard>
        )
      )
    case 'voice':
      return (
        ms > 4400 && (
          <Parsed
            key="voice"
            ms={ms - 4400}
            heard={NOTE.ar}
            action="Harvest update"
            fields={[
              ['Variety', tr(VARIETY[SUMMARY.variety], 'en')],
              ['Stage', SUMMARY.stage!],
              ['Quantity', tr(QTY[SUMMARY.qty], 'en')],
              ['When', tr(TIMING[SUMMARY.timing], 'en')],
            ]}
          />
        )
      )
    case 'broadcast':
      return (
        <MidCard label={`Sent to ${FOLLOWERS} followers, each in their language`} key="broadcast">
          {(
            [
              ['EN', NOTE.en, false],
              ['AR · Egypt', NOTE.egy, true],
              ['हिन्दी', NOTE.hi, false],
            ] as const
          ).map(([l, text, rtl], i) => (
            <div key={l} className={cls('f-trans f-in', rtl && 'ar')} style={{ animationDelay: `${0.3 + i * 0.45}s` }}>
              <span className="f-lang">{l}</span>
              <span dir={rtl ? 'rtl' : 'ltr'}>{text}</span>
            </div>
          ))}
          <p className="f-mid-small">Barhi moves to “Reported available” on the family page; Anna’s palm #{PALM_NO} turns ripe.</p>
        </MidCard>
      )
    case 'pickup':
      return (
        ms > 3800 && (
          <MidCard label="Harvest share" key="pickup">
            <p className="f-mid-big">
              Palm #{PALM_NO} · 5 kg Barhi · delivery to Dubai
            </p>
            <p className="f-mid-small">Salem gets it in Arabic, with the buyer’s name, on the same chat.</p>
          </MidCard>
        )
      )
    default:
      return null
  }
}

// ---------------- the list of voice commands ----------------

const COMMANDS: { ar: string; does: string; who: string }[] = [
  { ar: NOTE.ar, does: 'Harvest update', who: '“Reported available” on the family page; palms and alerts change' },
  { ar: COMING, does: 'Coming up', who: '“Coming up” on the family page, with when' },
  { ar: SOLD_OUT, does: 'Sold out', who: 'the harvest card says so, in every language' },
  { ar: NEWS.t['ar-AE']!, does: 'Note from the family', who: 'every follower’s feed, in their language' },
  { ar: '✅ موافق', does: 'One tap', who: 'gives a buyer their palm' },
]

function Commands({ ms }: { ms: number }) {
  return (
    <div className="f-wide f-in">
      <span className="f-mid-label">
        <Icon name="mic" size={13} /> The family page, by voice
      </span>
      <h2 className="f-wide-title">Salem only speaks. The assistant decides what it is and who needs it.</h2>
      <ol className="f-commands">
        {COMMANDS.map((c, i) => (
          <li key={c.does} className={cls(ms > 400 + i * 600 && 'on')}>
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
      <p className="f-mid-small center">Any dialect in, any language out. No app, no forms, no typing for the farmer.</p>
    </div>
  )
}

// ---------------- opening and closing ----------------

function Intro({ t = 0, cover, onPlay }: { t?: number; cover?: boolean; onPlay?: () => void }) {
  return (
    <div className={cls('f-intro', !cover && t > 5700 && 'out')}>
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
            <b>Left</b> Salem, the farmer · WhatsApp, Emirati Arabic
          </span>
          <span>
            <b>Right</b> Anna, the buyer · the Nakhlati site, English
          </span>
        </div>
        {cover && (
          <button className="f-play" onClick={onPlay} autoFocus>
            <Icon name="play" size={26} />
            <span>Play the demo · {fmt(TOTAL)}</span>
          </button>
        )}
      </div>
      <div className="f-sadu" />
    </div>
  )
}

/** Not another marketplace: a way to stay close to the people who grow your dates. */
function NotAMarketplace({ t }: { t: number }) {
  return (
    <div className={cls('f-promise', t > 5400 && 'out')}>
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
    ['All year', 'Comes back to the same family'],
  ]
  return (
    <div className="f-outro">
      <div className="f-sadu top" />
      <h2>The farm you met at the festival, all year round.</h2>
      <ol className="f-year">
        {year.map(([when, what], i) => (
          <li key={when} style={{ animationDelay: `${0.4 + i * 0.35}s` }}>
            <i />
            <strong>{when}</strong>
            <span>{what}</span>
          </li>
        ))}
      </ol>
      <div className="f-stats">
        {(
          [
            ['1', 'WhatsApp chat runs the family page'],
            [String(FOLLOWERS), 'followers told at once'],
            ['3', 'languages, from Emirati Arabic'],
            ['0', 'new apps for the farmer'],
          ] as const
        ).map(([n, l], i) => (
          <div key={l} style={{ animationDelay: `${2 + i * 0.25}s` }}>
            <strong>{n}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>
      {t > 3600 && (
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
  onToggle,
  onSeek,
  onRestart,
  onFull,
}: {
  t: number
  playing: boolean
  onToggle: () => void
  onSeek: (t: number) => void
  onRestart: () => void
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
