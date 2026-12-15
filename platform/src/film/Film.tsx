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
import { QTY, STAGE, summarySentence, TIMING, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Stage, Status } from '../data/types'
import { navigate } from '../site/router'
import {
  at,
  CHAPTERS,
  COOP,
  COOP_VARIETIES,
  DAY_Q,
  FARM,
  FOLLOWERS,
  LIVE,
  LIVE_LINES,
  NOTE,
  OFFER,
  PALM_NO,
  QUESTION,
  REPLY,
  REVIEW,
  SCENES,
  sceneAt,
  START,
  SUMMARY,
  TOTAL,
  type Scene,
  type SceneId,
} from './script'

const W = 1600
const H = 900
const BARHI = VARIETY_INFO.barhi.color
const KHALAS = VARIETY_INFO.khalas.color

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
  const wide = scene.id === 'coop' || scene.id === 'commands'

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
        {!wide && <Middle t={t} scene={scene} />}
        <div className={cls('f-side f-buyer', (focus === 'farmer' || focus === 'none') && 'dim', focus === 'none' && 'far')}>
          <Phone time={CLOCK[scene.id]}>
            <BuyerScreen t={t} />
          </Phone>
        </div>
        {scene.id === 'coop' && <Coop />}
        {scene.id === 'commands' && <Commands ms={t - START.commands} />}
        <Caption scene={scene} />
        {scene.id === 'intro' && started && <Intro t={t - START.intro} />}
        {!started && <Intro cover onPlay={play} />}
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
  [at('token', 3000), 'both'],
  [at('offer'), 'farmer'],
  [at('offer', 6000), 'buyer'],
  [at('live'), 'farmer'],
  [at('live', 4300), 'buyer'],
  [at('adopt'), 'buyer'],
  [at('adopt', 3400), 'farmer'],
  [at('approve', 2600), 'buyer'],
  [at('voice'), 'farmer'],
  [at('broadcast', 2400), 'buyer'],
  [at('pickup', 4400), 'farmer'],
  [at('reply'), 'buyer'],
  [at('reply', 2600), 'farmer'],
  [at('reply', 7300), 'buyer'],
  [at('order', 2600), 'farmer'],
  [at('order', 4900), 'buyer'],
  [at('order', 8600), 'farmer'],
  [at('coop'), 'none'],
  [at('outro'), 'both'],
]
function focusAt(t: number): Focus {
  let f: Focus = 'both'
  for (const [x, v] of FOCUS) if (t >= x) f = v
  return f
}

const CLOCK: Record<SceneId, string> = {
  intro: '19:20',
  token: '19:20',
  offer: '18:05',
  live: '17:40',
  adopt: '10:05',
  approve: '10:06',
  voice: '07:50',
  broadcast: '07:51',
  ask: '08:30',
  pickup: '08:32',
  reply: '12:10',
  order: '09:15',
  coop: '09:20',
  commands: '09:20',
  outro: '09:20',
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
    <div className={cls('f-label', `f-label-${side}`, focus !== 'both' && focus !== side && 'dim')}>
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
  | { at: number; kind: 'system'; ar: string; en: string }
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
  [at('offer', 600), at('offer', 3600)],
  [at('live', 400), at('live', 1900)],
  [at('voice', 700), at('voice', 4200)],
  [at('reply', 3800), at('reply', 6000)],
]

const WA: Wa[] = [
  { at: at('token', 2900), kind: 'day', text: 'Dec 18 · Liwa Festival' },
  {
    at: at('token', 3200),
    kind: 'in',
    ar: `👋 Anna بدت تتابع مزرعتك من توكن المهرجان. صار عندك ${FOLLOWERS - 1} متابع.`,
    en: `Anna started following your farm from the festival token. You now have ${FOLLOWERS - 1} followers.`,
  },
  // a voice command: an offer on the farm page
  { at: at('offer', 300), kind: 'day', text: 'Feb 10' },
  { at: at('offer', 3700), kind: 'voice', ar: OFFER.t['ar-AE']!, en: OFFER.t.en!, seconds: OFFER.audio?.seconds ?? 5, time: '18:05' },
  {
    at: at('offer', 5400),
    kind: 'in',
    ar: `🏷 نزّلت العرض على صفحة المزرعة، ووصل لـ ${FOLLOWERS} متابع.`,
    en: `Offer posted on your farm page; ${FOLLOWERS} followers told.`,
  },
  // a voice command: Majlis Live
  { at: at('live', 200), kind: 'day', text: 'Mar 21' },
  { at: at('live', 2000), kind: 'voice', ar: LIVE.t['ar-AE']!, en: LIVE.t.en!, seconds: LIVE.audio?.seconds ?? 2, time: '17:40' },
  {
    at: at('live', 2600),
    kind: 'in',
    ar: '🔴 جاهز للبث المباشر. اضغط وتكلم، والمتابعين يقرون كلامك مترجم.',
    en: 'Ready to go live. Tap and talk; followers read your words translated.',
    buttons: ['🔴 ابدأ البث'],
    tapAt: at('live', 3600),
    answeredAt: at('live', 3900),
  },
  { at: at('live', 4000), kind: 'system', ar: `🔴 على الهواء · وصل التنبيه لـ ${FOLLOWERS} متابع`, en: `Live · ${FOLLOWERS} followers notified` },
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
  { at: at('ask', 3400), kind: 'system', ar: 'سؤال من Anna · جاوب عليه المساعد من تحديثك', en: 'Anna asked what’s ready · answered from your update' },
  {
    at: at('pickup', 4800),
    kind: 'in',
    ar: `📦 صاحبة النخلة رقم ${PALM_NO} (Anna) تبا توصيل إلى دبي. كلمها واتفقوا على اليوم.`,
    en: `The owner of palm #${PALM_NO} (Anna) wants delivery to Dubai. Message her to agree on the day.`,
  },
  // a question only Salem can answer, and a voice command that answers it
  { at: at('reply', 2700), kind: 'day', text: 'Jul 16' },
  { at: at('reply', 2900), kind: 'in', from: '💬 Anna · Dubai', ar: DAY_Q.ar, en: DAY_Q.en },
  { at: at('reply', 6100), kind: 'voice', ar: REPLY.t['ar-AE']!, en: REPLY.t.en!, seconds: REPLY.audio?.seconds ?? 3, time: '12:10' },
  { at: at('reply', 6900), kind: 'in', ar: '✓ وصل ردك لـ Anna', en: 'Your reply was delivered to Anna, in English.' },
  // an order and a review
  { at: at('order', 300), kind: 'day', text: 'Oct 22' },
  {
    at: at('order', 2800),
    kind: 'in',
    from: '🧺 Anna · Dubai',
    ar: 'طلب جديد: خلاص · ٥ كيلو · استلام السبت',
    en: 'New order from Anna: Khalas, 5 kg, pickup Saturday',
    buttons: ['أكد الطلب ✅', 'اعتذر ❌'],
    tapAt: at('order', 4000),
    answeredAt: at('order', 4300),
  },
  { at: at('order', 4300), kind: 'out', ar: 'أكد الطلب ✅' },
  {
    at: at('order', 8900),
    kind: 'in',
    from: '⭐ Anna · ★★★★★',
    ar: 'البرحي من نخلتنا كان أطيب برحي ذقناه. نشوفكم في ديسمبر!',
    en: 'Anna left a 5★ review on your farm page (verified purchase).',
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
  if (w.kind === 'system')
    return (
      <div className="f-wa-system">
        <span dir="rtl">{w.ar}</span>
        <small>{w.en}</small>
      </div>
    )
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

type Screen = 'token' | 'farm' | 'offer' | 'live' | 'adopt' | 'pending' | 'palm' | 'ripe' | 'chat' | 'pickup' | 'question' | 'order' | 'review'

const SCREENS: [number, Screen][] = [
  [0, 'token'],
  [at('token', 2600), 'farm'],
  [at('offer', 6600), 'offer'],
  [at('live', 4800), 'live'],
  [at('adopt'), 'adopt'],
  [at('adopt', 3100), 'pending'],
  [at('approve', 3000), 'palm'],
  [at('broadcast', 4000), 'ripe'],
  [at('ask'), 'chat'],
  [at('pickup'), 'pickup'],
  [at('reply'), 'question'],
  [at('order'), 'order'],
  [at('order', 6200), 'review'],
]
function screenAt(t: number): Screen {
  let s: Screen = 'token'
  for (const [x, v] of SCREENS) if (t >= x) s = v
  return s
}

const NOTICES: { from: number; to: number; text: string; icon: string }[] = [
  { from: at('offer', 6000), to: at('offer', 8600), text: '🏷 New offer from Oasis Farm', icon: 'bag' },
  { from: at('live', 4300), to: at('live', 6200), text: '🔴 Salem is live from the grove', icon: 'play' },
  { from: at('approve', 2700), to: at('approve', 5000), text: `Salem gave you palm #${PALM_NO} (Barhi).`, icon: 'palm' },
  { from: at('broadcast', 2500), to: at('broadcast', 5200), text: `Your palm #${PALM_NO} is rutab. Your dates are ready.`, icon: 'palm' },
  { from: at('reply', 7300), to: at('reply', 9400), text: 'Salem replied to your question', icon: 'chat' },
]

function BuyerScreen({ t }: { t: number }) {
  const screen = screenAt(t)
  const notice = NOTICES.find((n) => t >= n.from && t < n.to)
  return (
    <div className="f-app">
      {screen !== 'token' && screen !== 'live' && (
        <div className="f-app-bar">
          <Icon name="palm" size={18} />
          <span>Nakhlati</span>
          <em>نخلتي</em>
          <span className="f-app-lang">EN</span>
        </div>
      )}
      <div className="f-app-body" key={screen}>
        {screen === 'token' && <TokenScreen t={t} />}
        {screen === 'farm' && <FarmScreen t={t} />}
        {screen === 'offer' && <OfferScreen />}
        {screen === 'live' && <LiveScreen t={t} />}
        {screen === 'adopt' && <AdoptScreen t={t} />}
        {screen === 'pending' && <PendingScreen />}
        {screen === 'palm' && <PalmScreen phase="kimri" />}
        {screen === 'ripe' && <PalmScreen phase="rutab" />}
        {screen === 'chat' && <ChatScreen t={t} />}
        {screen === 'pickup' && <PickupScreen t={t} />}
        {screen === 'question' && <QuestionScreen t={t} />}
        {screen === 'order' && <OrderScreen t={t} />}
        {screen === 'review' && <ReviewScreen t={t} />}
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
        <strong>{tapped ? 'Opening Oasis Farm…' : 'Hold your phone to the farm’s token'}</strong>
        <span>No app. No account.</span>
      </div>
    </div>
  )
}

function FarmHeader({ compact }: { compact?: boolean }) {
  return (
    <div className={cls('f-farm-banner', compact && 'compact')}>
      <img src="/img/date-farm.jpg" alt="" />
      <div>
        <span className="f-ar-name">{FARM.nameAr}</span>
        <strong>{FARM.name}</strong>
        {!compact && <span>{FARM.farmer} · Liwa · since {FARM.founded}</span>}
      </div>
    </div>
  )
}

function FarmScreen({ t }: { t: number }) {
  const follows = t >= at('token', 3300)
  return (
    <>
      <FarmHeader />
      <div className="f-pad">
        <div className="f-row">
          <span className={cls('f-btn', follows ? 'done' : 'primary')}>{follows ? '✓ Following' : 'Follow'}</span>
          <span className="f-btn ghost">
            <Icon name="chat" size={14} /> Message Salem
          </span>
        </div>
        <p className="f-muted">Salem has grown dates in Liwa since {FARM.founded}. Updates come as Arabic voice notes; you read them in English.</p>
        <div className="f-section">Varieties</div>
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

function Tabs({ on }: { on: 'Overview' | 'Posts' | 'Reviews' }) {
  return (
    <div className="f-tabs">
      {(['Overview', 'Posts', 'Reviews'] as const).map((x) => (
        <span key={x} className={cls(x === on && 'on')}>
          {x}
        </span>
      ))}
    </div>
  )
}

function OfferScreen() {
  return (
    <>
      <FarmHeader compact />
      <Tabs on="Posts" />
      <div className="f-pad">
        <div className="f-post f-in">
          <div className="f-post-head">
            <span className="f-avatar sm farmer">S</span>
            <div>
              <strong>Salem</strong>
              <small>just now · voice note 0:0{OFFER.audio?.seconds}</small>
            </div>
            <span className="f-badge">🏷 Offer</span>
          </div>
          <p className="f-post-text">{OFFER.body!.en}</p>
          <small className="f-tr">Translated from Emirati Arabic · Show original</small>
          <div className="f-row">
            <span className="f-btn primary">Order Khalas</span>
            <span className="f-btn ghost">❤️ 12</span>
          </div>
        </div>
        <div className="f-post faded">
          <div className="f-post-head">
            <span className="f-avatar sm farmer">S</span>
            <div>
              <strong>Salem</strong>
              <small>Jan 28 · diary</small>
            </div>
          </div>
          <p className="f-post-text">Pollinating the Khalas palms this week.</p>
        </div>
      </div>
    </>
  )
}

function LiveScreen({ t }: { t: number }) {
  const ms = t - at('live', 4800)
  const line = LIVE_LINES[Math.min(LIVE_LINES.length - 1, Math.max(0, Math.floor(ms / 1500)))]
  return (
    <div className="f-live">
      <img src="/img/date-farm.jpg" alt="" />
      <div className="f-live-top">
        <span className="f-live-badge">● LIVE</span>
        <span>Salem · Oasis Farm</span>
        <span className="f-live-eye">👁 {FOLLOWERS - 160}</span>
      </div>
      <div className="f-live-hearts">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ animationDelay: `${i * 0.55}s` }}>
            ❤️
          </i>
        ))}
      </div>
      <div className="f-live-cap" key={line.en}>
        <strong>{line.en}</strong>
        <span dir="rtl">{line['ar-AE']}</span>
      </div>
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
          <PalmArt phase="rutab" color={picked ? BARHI : VARIETY_INFO.khenaizi.color} />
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
          <PalmArt phase="sapling" color={BARHI} />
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

function ChatHead({ sub }: { sub: string }) {
  return (
    <div className="f-chat-head">
      <span className="f-avatar sm farmer">S</span>
      <div>
        <strong>{FARM.name}</strong>
        <small>{sub}</small>
      </div>
    </div>
  )
}

function Typing() {
  return (
    <div className="f-bubble bot typing f-in">
      <i />
      <i />
      <i />
    </div>
  )
}

function ChatScreen({ t }: { t: number }) {
  const asked = t >= at('ask', 1300)
  const typing = t >= at('ask', 1800) && t < at('ask', 3000)
  const answered = t >= at('ask', 3000)
  return (
    <div className="f-chat">
      <ChatHead sub="The assistant answers from Salem’s updates" />
      <div className="f-chat-body">
        {asked && <div className="f-bubble me f-in">{QUESTION}</div>}
        {typing && <Typing />}
        {answered && (
          <div className="f-bubble bot f-in">
            <span className="f-bot-name">Nakhlati assistant</span>
            {summarySentence(SUMMARY, 'en')}
            <small>From Salem’s voice note, Jul 14</small>
          </div>
        )}
      </div>
      {!asked && (
        <div className="f-suggest">
          <span className="f-chip">
            {QUESTION}
            <Tap t={t} at={at('ask', 1000)} />
          </span>
          <span className="f-chip">How much per kilo?</span>
        </div>
      )}
      <div className="f-chat-input">Ask Oasis Farm…</div>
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

function QuestionScreen({ t }: { t: number }) {
  const asked = t >= at('reply', 1000)
  const forwarded = t >= at('reply', 1700)
  const answered = t >= at('reply', 7600)
  return (
    <div className="f-chat">
      <ChatHead sub="Questions for Salem go to him, translated" />
      <div className="f-chat-body">
        {asked && <div className="f-bubble me f-in">{DAY_Q.en}</div>}
        {asked && !forwarded && <Typing />}
        {forwarded && (
          <div className="f-bubble bot f-in">
            <span className="f-bot-name">Nakhlati assistant</span>
            This one is for Salem. I’ve sent it in Arabic.
          </div>
        )}
        {answered && (
          <div className="f-bubble farmer f-in">
            <span className="f-bot-name">Salem</span>
            {REPLY.body!.en}
            <small>Voice note 0:0{REPLY.audio?.seconds} · translated from Emirati Arabic</small>
          </div>
        )}
      </div>
      {!asked && (
        <div className="f-suggest">
          <span className="f-chip">
            {DAY_Q.en}
            <Tap t={t} at={at('reply', 700)} />
          </span>
        </div>
      )}
      <div className="f-chat-input">Ask Oasis Farm…</div>
    </div>
  )
}

function OrderScreen({ t }: { t: number }) {
  const sent = t >= at('order', 1800)
  const confirmed = t >= at('order', 5000)
  return (
    <>
      <FarmHeader compact />
      <div className="f-card">
        <div className="f-art short">
          <PalmArt phase="rutab" color={KHALAS} />
        </div>
        <div className="f-pad">
          <span className="f-eyebrow red">Order · Khalas</span>
          <h3 className="f-title">5 kg, for the family</h3>
          <div className="f-chips">
            {['Thu', 'Fri', 'Sat'].map((d) => (
              <span key={d} className={cls('f-chip', d === 'Sat' && 'on')}>
                Pickup {d}
              </span>
            ))}
          </div>
          {confirmed ? (
            <div className="f-done f-in">
              <span>
                <Icon name="check" size={18} />
              </span>
              <div>
                <strong>Salem confirmed your order</strong>
                <small>Khalas · 5 kg · pickup Saturday</small>
              </div>
            </div>
          ) : sent ? (
            <span className="f-pending">
              <i /> Sent to Salem · waiting for a yes
            </span>
          ) : (
            <span className="f-btn primary wide">
              <Icon name="bag" size={14} /> Send order
              <Tap t={t} at={at('order', 1500)} />
            </span>
          )}
        </div>
      </div>
    </>
  )
}

function ReviewScreen({ t }: { t: number }) {
  const ms = t - at('order', 6200)
  const stars = Math.max(0, Math.min(5, Math.floor((ms - 200) / 130)))
  const typed = REVIEW.slice(0, Math.max(0, Math.floor(((ms - 900) / 900) * REVIEW.length)))
  const posted = ms >= 2000
  return (
    <div className="f-pad f-review">
      <span className="f-eyebrow red">Your order · Khalas · 5 kg</span>
      <h3 className="f-title">How were the dates?</h3>
      <div className="f-stars">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cls(i <= stars && 'on')}>
            ★
          </span>
        ))}
      </div>
      <div className="f-textarea">{typed || <span className="f-muted">Tell other buyers…</span>}</div>
      <span className="f-verified">
        <Icon name="check" size={12} /> Verified purchase · order of Oct 22
      </span>
      {posted ? (
        <div className="f-done f-in">
          <span>
            <Icon name="star" size={18} />
          </span>
          <div>
            <strong>Posted on Oasis Farm’s page</strong>
            <small>Salem reads it in Arabic.</small>
          </div>
        </div>
      ) : (
        <span className="f-btn primary wide">
          Post review
          <Tap t={t} at={at('order', 8000)} />
        </span>
      )}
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
  { from: at('token', 2600), path: [1, 0], label: 'New follower', icon: 'bell' },
  { from: at('offer', 3700), path: [0, 0.5], label: 'Voice note · 5 s', icon: 'mic' },
  { from: at('offer', 5000), path: [0.5, 1], label: 'Offer · 3 languages', icon: 'bag' },
  { from: at('live', 2000), path: [0, 0.5], label: 'Voice note · 2 s', icon: 'mic' },
  { from: at('live', 3900), path: [0.5, 1], label: 'Live · captions', icon: 'play' },
  { from: at('adopt', 3000), path: [1, 0], label: 'Palm request · translated', icon: 'palm' },
  { from: at('approve', 1900), path: [0, 1], label: `Palm #${PALM_NO}`, icon: 'check' },
  { from: at('voice', 4300), path: [0, 0.5], label: 'Voice note · 4 s', icon: 'mic' },
  { from: at('broadcast', 1900), path: [0.5, 1], label: 'Barhi is ripe', icon: 'bell' },
  { from: at('ask', 1300), path: [1, 0.5], label: 'What’s ready?', icon: 'chat' },
  { from: at('ask', 2300), path: [0.5, 1], label: 'Answer', icon: 'check' },
  { from: at('pickup', 3900), path: [1, 0], label: 'Delivery · Dubai', icon: 'truck' },
  { from: at('reply', 1700), path: [1, 0], label: 'Question · in Arabic', icon: 'chat' },
  { from: at('reply', 6100), path: [0, 0.5], label: 'Voice note · 3 s', icon: 'mic' },
  { from: at('reply', 6600), path: [0.5, 1], label: 'Reply · in English', icon: 'reply' },
  { from: at('order', 1800), path: [1, 0], label: 'Order · 5 kg Khalas', icon: 'bag' },
  { from: at('order', 4300), path: [0, 1], label: 'Confirmed', icon: 'check' },
  { from: at('order', 8200), path: [1, 0], label: '★★★★★ review', icon: 'star' },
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
      <div className="f-mid-card-wrap">{midCard(scene, local, t)}</div>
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

function midCard(scene: Scene, ms: number, t: number): ReactNode {
  switch (scene.id) {
    case 'token':
      return (
        ms > 2600 && (
          <MidCard label="Festival token" key="token">
            <p className="f-mid-big">One tap opens the farm’s page and follows the farm.</p>
            <p className="f-mid-small">Salem is told on WhatsApp. Nothing for Anna to install.</p>
          </MidCard>
        )
      )
    case 'offer':
      return (
        ms > 3900 && (
          <Parsed
            key="offer"
            ms={ms - 3900}
            heard={OFFER.t['ar-AE']!}
            action="New offer post"
            fields={[
              ['Variety', 'Khalas'],
              ['Price', '20 AED / kg'],
              ['Until', 'Thursday'],
            ]}
            done={`On the farm page, and sent to ${FOLLOWERS} followers in English, Egyptian Arabic and Hindi`}
            doneAt={1300}
          />
        )
      )
    case 'live':
      if (ms > 4800) {
        const line = LIVE_LINES[Math.min(LIVE_LINES.length - 1, Math.floor((ms - 4800) / 1500))]
        return (
          <MidCard label="Majlis Live · captions translated per viewer" key="live-cap">
            <div className="f-trans ar" key={line.en}>
              <span className="f-lang">AR · UAE</span>
              <span dir="rtl">{line['ar-AE']}</span>
            </div>
            <div className="f-trans">
              <span className="f-lang">EN</span>
              <span>{line.en}</span>
            </div>
            <div className="f-trans">
              <span className="f-lang">हिन्दी</span>
              <span>{line.hi}</span>
            </div>
          </MidCard>
        )
      }
      return (
        ms > 2200 && (
          <Parsed key="live" ms={ms - 2200} heard={LIVE.t['ar-AE']!} action="Start Majlis Live" fields={[['From', 'the grove']]} done="Followers notified; a start button sent to Salem" doneAt={1200} />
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
          <p className="f-mid-small">Barhi alerts go to whoever asked for them; Anna’s palm #{PALM_NO} turns ripe.</p>
        </MidCard>
      )
    case 'ask':
      return (
        ms > 1500 && (
          <MidCard label="Answered from the latest update" key="ask">
            <div className="f-fields">
              {['Barhi', 'rutab', 'plenty', 'this week'].map((x) => (
                <span key={x} className="f-field">
                  <strong>{x}</strong>
                </span>
              ))}
            </div>
            <p className="f-mid-small">Questions about what’s ready never interrupt Salem. Price, delivery or wholesale questions go to him, translated.</p>
          </MidCard>
        )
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
    case 'reply':
      if (ms > 6200)
        return (
          <Parsed
            key="reply"
            ms={ms - 6200}
            heard={REPLY.t['ar-AE']!}
            action="Reply to one buyer"
            fields={[
              ['To', 'Anna'],
              ['In', 'English'],
            ]}
            done={`Only Anna gets it: “${REPLY.body!.en}”`}
            doneAt={1100}
          />
        )
      return (
        ms > 1700 && (
          <MidCard label="Not in any update → to Salem, translated" key="reply-q">
            <div className="f-trans">
              <span className="f-lang">EN</span>
              <span>{DAY_Q.en}</span>
            </div>
            <div className="f-trans ar">
              <span className="f-lang">AR · UAE</span>
              <span dir="rtl">{DAY_Q.ar}</span>
            </div>
          </MidCard>
        )
      )
    case 'order':
      if (ms > 8200)
        return (
          <MidCard label="Verified review" key="review">
            <p className="f-mid-big">★★★★★ from a real order</p>
            <p className="f-mid-small">Only buyers with a completed order can review. Salem reads it in Arabic on WhatsApp.</p>
          </MidCard>
        )
      return (
        ms > 1900 && (
          <MidCard label="Order" key="order">
            <p className="f-mid-big">5 kg Khalas · pickup Saturday</p>
            <p className="f-mid-small">{t >= at('order', 4300) ? 'Confirmed with one tap on WhatsApp. Anna is told at once.' : 'On Salem’s WhatsApp in Arabic, with two buttons.'}</p>
          </MidCard>
        )
      )
    default:
      return null
  }
}

// ---------------- the wide scenes ----------------

const STATUS_LABEL: Record<Status, string> = { ready: 'ripe', ripening: 'ripening', sold_out: 'sold out', off_season: 'resting' }

function Coop() {
  return (
    <div className="f-wide f-in">
      <span className="f-mid-label">Al Dhafra co-op · harvest overview</span>
      <h2 className="f-wide-title">What is ripe where, from the farmers’ own voice notes</h2>
      <table className="f-coop">
        <thead>
          <tr>
            <th />
            {COOP_VARIETIES.map((v) => (
              <th key={v}>{tr(VARIETY[v], 'en')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COOP.map(({ farm, cells }, r) => (
            <tr key={farm.id} style={{ animationDelay: `${0.3 + r * 0.25}s` }}>
              <td>
                <strong>{farm.name}</strong>
                <small>{farm.area}</small>
              </td>
              {cells.map((c, i) => (
                <td key={i}>{c ? <span className={cls('f-status', c)}>{STATUS_LABEL[c]}</span> : <span className="f-muted">—</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="f-kpis">
        {(
          [
            ['3', 'farms'],
            [String(FOLLOWERS), 'buyers following'],
            ['0', 'questions waiting'],
            ['1', 'voice note per update'],
          ] as const
        ).map(([n, l], i) => (
          <div key={l} style={{ animationDelay: `${1.2 + i * 0.2}s` }}>
            <strong>{n}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const COMMANDS: { ar: string; does: string; who: string }[] = [
  { ar: NOTE.ar, does: 'Harvest update', who: 'every follower, in their language · palms and alerts change' },
  { ar: OFFER.t['ar-AE']!, does: 'Offer post', who: 'the farm page and every follower' },
  { ar: LIVE.t['ar-AE']!, does: 'Majlis Live', who: 'followers watch with translated captions' },
  { ar: REPLY.t['ar-AE']!, does: 'Reply to one buyer', who: 'only Anna, in English' },
  { ar: 'ثبّت آخر منشور.', does: 'Pin a post', who: 'the top of the farm page' },
  { ar: '✅ موافق · أكد الطلب ✅', does: 'One tap', who: 'approve a palm · confirm an order' },
]

function Commands({ ms }: { ms: number }) {
  return (
    <div className="f-wide f-in">
      <span className="f-mid-label">
        <Icon name="mic" size={13} /> The farm page, by voice
      </span>
      <h2 className="f-wide-title">Salem only speaks. The assistant decides what it is and who needs it.</h2>
      <ol className="f-commands">
        {COMMANDS.map((c, i) => (
          <li key={c.does} className={cls(ms > 400 + i * 550 && 'on')}>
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
        <p className="f-intro-sub">The farmer runs everything with voice notes on WhatsApp. The buyer reads it all in their own language.</p>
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

function Outro({ t }: { t: number }) {
  const year = [
    ['December', 'Taps the farm’s token'],
    ['Between visits', 'Offers, a live visit, a palm'],
    ['July', 'Hears what’s ripe'],
    ['All year', 'Orders, reviews, comes back'],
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
            ['1', 'WhatsApp chat runs the farm page'],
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
