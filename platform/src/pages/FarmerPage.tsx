/**
 * What the farmer sees: his WhatsApp chat with the Nakhlati bot. He sends a voice
 * note (or text); the bot tells him what it understood and how many followers it
 * reached. Visitors' questions and palm requests arrive here in Arabic; a palm
 * request has two reply buttons, as WhatsApp interactive messages do.
 */
import { useEffect, useRef, useState } from 'react'
import { nextSeason } from '../data/harvest'
import { SAMPLE_VOICE } from '../data/content'
import { QTY, STAGE, STATUS, TIMING, tr, VARIETY } from '../data/i18n'
import type { Adoption, City, Farm, Note, PickupMethod, Question, Stage, VarietyId } from '../data/types'
import { listen, sttSupported, type SpeechSession } from '../speech/stt'
import { translate } from '../speech/translate'
import { href } from '../router'
import { useApp, useFollowers, useNotes } from '../state'
import { useT } from '../strings'
import { cls, Icon, VoiceNote } from '../ui'

const fmtClock = (ts: number) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(ts)
const fmtDay = (ts: number) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(ts)

type Item =
  | { kind: 'note'; ts: number; note: Note }
  | { kind: 'question'; ts: number; q: Question }
  | { kind: 'palm'; ts: number; a: Adoption }
  | { kind: 'palmReply'; ts: number; a: Adoption }
  | { kind: 'pickup'; ts: number; a: Adoption }

/** Save a note and fill in the English translation in the background. */
function publish(farmId: string, original: string, audio?: Note['audio'], known?: string) {
  const st = useApp.getState()
  const n = st.addNote(farmId, original, audio, known ? { en: known } : undefined)
  if (!known) void translate(original, 'ar-AE', 'en').then((r) => r.text && useApp.getState().setTranslation(n.id, 'en', r.text))
}

/** Short notes, one per stage, so a tester can walk a palm through the season without speaking Arabic. */
const STAGE_NOTES: { key: Stage | 'sold_out'; ar: (v: string) => string; en: (v: string) => string }[] = [
  { key: 'kimri', ar: (v) => `ال${v} بعده كمري أخضر.`, en: (v) => `The ${v} is still green kimri.` },
  { key: 'khalal', ar: (v) => `ال${v} صار خلال، بيرطب الأسبوع الياي.`, en: (v) => `The ${v} has turned khalal; it will ripen next week.` },
  { key: 'rutab', ar: (v) => `ال${v} رطب الحين، وايد.`, en: (v) => `The ${v} is ripe now, plenty of it.` },
  { key: 'tamr', ar: (v) => `خرفنا ال${v} وصار تمر، وايد.`, en: (v) => `We picked the ${v} and it is now tamr, plenty of it.` },
  { key: 'sold_out', ar: (v) => `ال${v} خلص هالموسم.`, en: (v) => `The ${v} is sold out for this season.` },
]

export function FarmerPage({ farm }: { farm: Farm }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const notes = useNotes(farm.id)
  const allQuestions = useApp((s) => s.questions)
  const allAdoptions = useApp((s) => s.adoptions)
  const questions = allQuestions.filter((q) => q.farmId === farm.id)
  const adoptions = allAdoptions.filter((a) => a.farmId === farm.id)
  const followers = useFollowers(farm.id)
  const pending = adoptions.filter((a) => a.status === 'pending').length
  const adopted = adoptions.filter((a) => a.status === 'approved').length
  // The ready-made notes are about the adopted palm's variety, so the tester sees it change.
  const sampleVariety: VarietyId = (adoptions.find((a) => a.status === 'approved') ?? adoptions[0])?.variety ?? nextSeason(farm).variety

  return (
    <div className="farmer-page wrap">
      <div className="farmer-copy">
        <p className="eyebrow">{t('farmerEyebrow')}</p>
        <h1 className="display-sm">{t('farmerTitle')}</h1>
        <p className="lead">{t('farmerSub')}</p>
        <ol className="farmer-steps">
          <li>
            <span>1</span>
            {t('fStep1')}
          </li>
          <li>
            <span>2</span>
            {t('fStep2')}
          </li>
          <li>
            <span>3</span>
            {t('fStep3')}
          </li>
        </ol>
        <p className="muted">{t('tryIt')}</p>
        <div className="try-notes">
          <span className="muted small">{t('tryStages', { variety: tr(VARIETY[sampleVariety], lang) })}</span>
          <div className="suggestions">
            {STAGE_NOTES.map((s) => (
              <button
                key={s.key}
                className="suggestion"
                onClick={() => publish(farm.id, s.ar(tr(VARIETY[sampleVariety], 'ar-AE')), undefined, s.en(tr(VARIETY[sampleVariety], 'en')))}
              >
                {s.key === 'sold_out' ? tr(STATUS.sold_out, lang) : tr(STAGE[s.key], lang).split(' (')[0]}
              </button>
            ))}
          </div>
        </div>
        <div className="farmer-stats">
          <span>
            <strong>{followers}</strong> {lang === 'en' ? 'followers' : 'متابع'}
          </span>
          {questions.length > 0 && <span>{t('waitingQuestions', { n: questions.length })}</span>}
          {pending > 0 && <span className="stat-hot">{t('palmRequests', { n: pending })}</span>}
          {adopted > 0 && <span>{t('adoptedPalms', { n: adopted })}</span>}
        </div>
        <a className="btn btn-ghost" href={href(`/farm/${farm.id}`)}>
          {t('seeFarmPage', { name: tr(farm.short, lang) })}
          <Icon name="arrow" size={18} />
        </a>
      </div>

      <WhatsAppPhone farm={farm} notes={notes} questions={questions} adoptions={adoptions} followers={followers} />
    </div>
  )
}

function WhatsAppPhone({ farm, notes, questions, adoptions, followers }: { farm: Farm; notes: Note[]; questions: Question[]; adoptions: Adoption[]; followers: number }) {
  const [text, setText] = useState('')
  const [rec, setRec] = useState<{ session: SpeechSession; started: number; interim: string; finals: string[] } | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(0)
  const media = useRef<{ recorder: MediaRecorder; chunks: Blob[]; stream: MediaStream } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const farmerName = tr(farm.short, 'ar-AE')
  const farmerNameEn = tr(farm.short, 'en')

  // The chat shows the five most recent notes, every visitor question and every palm request, oldest at the top.
  const items: Item[] = [
    ...notes.slice(0, 5).map((note) => ({ kind: 'note' as const, ts: note.ts, note })),
    ...questions.map((q) => ({ kind: 'question' as const, ts: q.ts, q })),
    ...adoptions.map((a) => ({ kind: 'palm' as const, ts: a.ts, a })),
    ...adoptions.filter((a) => a.decidedTs).map((a) => ({ kind: 'palmReply' as const, ts: a.decidedTs!, a })),
    ...adoptions.filter((a) => a.pickup).map((a) => ({ kind: 'pickup' as const, ts: a.pickup!.ts, a })),
  ].sort((a, b) => a.ts - b.ts)

  // Follow the newest message (the chat keeps a fixed number of notes, so watch the last one, not the count).
  const last = items.at(-1)
  const lastKey = last ? `${last.kind}:${last.ts}` : ''
  const firstScroll = useRef(true)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current ? 'instant' : 'smooth' })
    firstScroll.current = false
  }, [lastKey])

  useEffect(() => {
    if (!rec) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [rec])

  const sendText = () => {
    const clean = text.trim()
    if (!clean) return
    publish(farm.id, clean)
    setText('')
  }

  const sendSample = () => publish(farm.id, SAMPLE_VOICE.t['ar-AE']!, SAMPLE_VOICE.audio, SAMPLE_VOICE.t.en)

  const startRecording = async () => {
    setError('')
    if (!sttSupported()) {
      setError('Voice input needs Chrome, Edge or Safari. Send the sample voice note instead.')
      return
    }
    // Keep the farmer's real voice too, so followers can hear him.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      recorder.start()
      media.current = { recorder, chunks, stream }
    } catch {
      media.current = null
    }
    const finals: string[] = []
    const session = listen('ar-AE', {
      onInterim: (interim) => setRec((r) => (r ? { ...r, interim } : r)),
      onFinal: (f) => {
        finals.push(f)
        setRec((r) => (r ? { ...r, finals: [...finals] } : r))
      },
      onEnd: () => {},
      onError: (m) => setError(m),
    })
    if (!session) return
    setRec({ session, started: Date.now(), interim: '', finals })
  }

  const stopRecording = async () => {
    if (!rec) return
    rec.session.stop()
    const spoken = [...rec.finals, rec.interim].join(' ').replace(/\s+/g, ' ').trim()
    const seconds = Math.max(1, Math.round((Date.now() - rec.started) / 1000))
    setRec(null)
    const audio = await finishMedia(media.current, seconds)
    media.current = null
    if (spoken) publish(farm.id, spoken, audio)
    else setError('Nothing was heard. Try again, closer to the microphone.')
  }

  const secs = rec ? Math.max(0, Math.floor((now - rec.started) / 1000)) : 0
  const key = (it: Item) => (it.kind === 'note' ? it.note.id : it.kind === 'question' ? it.q.id : `${it.kind}:${it.a.id}`)

  return (
    <div className="phone" dir="rtl">
      <div className="wa-top">
        <span className="wa-avatar">
          <Icon name="palm" size={20} />
        </span>
        <div>
          <strong>نخلتي</strong>
          <span>Nakhlati · bot</span>
        </div>
      </div>
      <div className="wa-chat" ref={scroller}>
        <div className="wa-bubble wa-in wa-system">
          هلا {farmerName} 👋 أرسل لي فويس عن الحصاد، وأنا أبلغ كل اللي يتابعون مزرعتك.
          <span className="wa-hint" dir="ltr">
            Hi {farmerNameEn}, send me a voice note about the harvest and I’ll tell everyone who follows your farm.
          </span>
        </div>
        {items.map((it, i) => {
          const showDay = i === 0 || fmtDay(items[i - 1].ts) !== fmtDay(it.ts)
          return (
            <div key={key(it)} className="wa-group">
              {showDay && (
                <div className="wa-day" dir="ltr">
                  {fmtDay(it.ts)}
                </div>
              )}
              {it.kind === 'note' && <NoteBubbles note={it.note} followers={followers} />}
              {it.kind === 'question' && <QuestionBubble q={it.q} />}
              {it.kind === 'palm' && <PalmRequestBubble a={it.a} />}
              {it.kind === 'palmReply' && <PalmReplyBubbles a={it.a} />}
              {it.kind === 'pickup' && <PickupBubble a={it.a} />}
            </div>
          )
        })}
      </div>

      {rec && (
        <div className="wa-live">
          <span className="rec-dot" />
          <span className="wa-live-time" dir="ltr">
            0:{String(secs).padStart(2, '0')}
          </span>
          <span className="wa-live-text">{[...rec.finals, rec.interim].join(' ') || '…'}</span>
        </div>
      )}
      {error && (
        <div className="wa-error" dir="ltr">
          {error}
        </div>
      )}
      {!rec && (
        <button className="wa-sample" onClick={sendSample} dir="ltr">
          ▶ Send the real voice note from Liwa (19 s)
        </button>
      )}
      <form
        className="wa-composer"
        onSubmit={(e) => {
          e.preventDefault()
          sendText()
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالة" disabled={!!rec} />
        {text.trim() ? (
          <button className="wa-round" type="submit" aria-label="Send">
            <Icon name="send" size={20} />
          </button>
        ) : (
          <button
            type="button"
            className={cls('wa-round', rec && 'recording')}
            onClick={() => void (rec ? stopRecording() : startRecording())}
            aria-label={rec ? 'Stop and send' : 'Record a voice note'}
          >
            {rec ? <Icon name="send" size={20} /> : <Icon name="mic" size={20} />}
          </button>
        )}
      </form>
    </div>
  )
}

function finishMedia(m: { recorder: MediaRecorder; chunks: Blob[]; stream: MediaStream } | null, seconds: number): Promise<Note['audio']> {
  if (!m) return Promise.resolve({ seconds })
  return new Promise((resolve) => {
    m.recorder.onstop = () => {
      m.stream.getTracks().forEach((tr) => tr.stop())
      const blob = new Blob(m.chunks, { type: m.recorder.mimeType || 'audio/webm' })
      // A data URL survives a page reload (localStorage); a 20-second note is ~40 KB.
      const reader = new FileReader()
      reader.onload = () => resolve({ src: String(reader.result), seconds })
      reader.onerror = () => resolve({ seconds })
      reader.readAsDataURL(blob)
    }
    m.recorder.stop()
  })
}

function NoteBubbles({ note, followers }: { note: Note; followers: number }) {
  const s = note.summary
  const fields = s
    ? [tr(VARIETY[s.variety], 'ar-AE'), s.stage && tr(STAGE[s.stage], 'ar-AE'), s.qty !== 'unknown' && tr(QTY[s.qty], 'ar-AE'), s.timing !== 'unknown' && tr(TIMING[s.timing], 'ar-AE')].filter(Boolean)
    : []
  return (
    <>
      <div className="wa-bubble wa-out">
        {note.audio && <VoiceNote audio={note.audio} tone="wa" />}
        <p>{note.original}</p>
        <span className="wa-time">{fmtClock(note.ts)} ✓✓</span>
      </div>
      <div className="wa-bubble wa-in">
        {s ? (
          <>
            ✅ وصلني: <strong>{fields.join(' · ')}</strong>
            <br />
            أرسلته لـ {followers} متابع.
            <span className="wa-hint" dir="ltr">
              Got it: {[tr(VARIETY[s.variety], 'en'), s.stage && tr(STAGE[s.stage], 'en').split(' (')[0], s.qty !== 'unknown' && tr(QTY[s.qty], 'en'), s.timing !== 'unknown' && tr(TIMING[s.timing], 'en')].filter(Boolean).join(' · ')}. Sent to {followers} followers.
            </span>
          </>
        ) : (
          <>
            ✅ وصلني، ونشرته في صفحة المزرعة لـ {followers} متابع.
            <span className="wa-hint" dir="ltr">
              Got it. Posted on your farm page for {followers} followers.
            </span>
          </>
        )}
        <span className="wa-time">{fmtClock(note.ts + 4000)}</span>
      </div>
    </>
  )
}

function QuestionBubble({ q }: { q: Question }) {
  return (
    <div className="wa-bubble wa-in">
      <span className="wa-from">سؤال من زائر{q.lang === 'en' ? ' (English)' : ''}</span>
      <p>{q.arabic === undefined ? '…' : q.arabic || q.text}</p>
      {q.lang === 'en' && (
        <span className="wa-hint" dir="ltr">
          “{q.text}”
        </span>
      )}
      {q.answer && <span className="wa-note">🤖 جاوبته من آخر تحديث لك.</span>}
      <span className="wa-time">{fmtClock(q.ts)}</span>
    </div>
  )
}

/** A palm request with WhatsApp-style reply buttons while it waits for an answer. */
function PalmRequestBubble({ a }: { a: Adoption }) {
  const decide = useApp((s) => s.decidePalm)
  const ar = tr(VARIETY[a.variety], 'ar-AE')
  const en = tr(VARIETY[a.variety], 'en')
  return (
    <>
      <div className="wa-bubble wa-in wa-request">
        <span className="wa-from">🌴 طلب نخلة</span>
        <p>
          زائر{a.lang === 'en' ? ' (English)' : ''} يبا يتبنى نخلة <strong>{ar}</strong> من مزرعتك هالموسم. نحفظ له ٥ كيلو من تمرها، ويتابعها من تحديثاتك. توافق؟
        </p>
        <span className="wa-hint" dir="ltr">
          A visitor wants to adopt one of your {en} palms this season. 5 kg of its dates are kept for them, and they follow it through your notes. Agree?
        </span>
        <span className="wa-time">{fmtClock(a.ts)}</span>
      </div>
      {a.status === 'pending' && (
        <div className="wa-buttons">
          <button onClick={() => decide(a.id, true)}>✅ موافق</button>
          <button onClick={() => decide(a.id, false)}>مب هالموسم</button>
        </div>
      )}
    </>
  )
}

const PICKUP_AR: Record<PickupMethod, string> = { farm: 'بيستلمه من المزرعة', festival: 'بيستلمه من جناحكم في مهرجان ليوا', delivery: 'يبا توصيل' }
const PICKUP_EN: Record<PickupMethod, string> = { farm: 'will pick it up at the farm', festival: 'will collect it at your Liwa Festival booth', delivery: 'wants it delivered' }
const CITY_AR: Record<City, string> = { abudhabi: 'أبوظبي', alain: 'العين', dubai: 'دبي', sharjah: 'الشارقة', other: 'إمارة ثانية' }
const CITY_EN: Record<City, string> = { abudhabi: 'Abu Dhabi', alain: 'Al Ain', dubai: 'Dubai', sharjah: 'Sharjah', other: 'another emirate' }

/** The adopter chose how to collect the palm's share. */
function PickupBubble({ a }: { a: Adoption }) {
  const p = a.pickup!
  const city = p.method === 'delivery' && p.city
  return (
    <div className="wa-bubble wa-in">
      📦 صاحب النخلة رقم <strong>{a.palm}</strong> {PICKUP_AR[p.method]}
      {city && ` إلى ${CITY_AR[city]}`}. كلمه واتفقوا على اليوم.
      <span className="wa-hint" dir="ltr">
        The owner of palm #{a.palm} {PICKUP_EN[p.method]}
        {city && ` to ${CITY_EN[city]}`}. Message them to agree on the day.
      </span>
      <span className="wa-time">{fmtClock(p.ts)}</span>
    </div>
  )
}

function PalmReplyBubbles({ a }: { a: Adoption }) {
  const ar = tr(VARIETY[a.variety], 'ar-AE')
  const en = tr(VARIETY[a.variety], 'en')
  const ok = a.status === 'approved'
  return (
    <>
      <div className="wa-bubble wa-out">
        <p>{ok ? '✅ موافق' : 'مب هالموسم'}</p>
        <span className="wa-time">{fmtClock(a.decidedTs!)} ✓✓</span>
      </div>
      <div className="wa-bubble wa-in">
        {ok ? (
          <>
            تم 🌴 النخلة رقم <strong>{a.palm}</strong> ({ar}) صارت له. كل فويس ترسله عن ال{ar} بيشوفه على نخلته.
            <span className="wa-hint" dir="ltr">
              Done. Palm #{a.palm} ({en}) is theirs. Every note you send about {en} shows up on their palm.
            </span>
          </>
        ) : (
          <>
            وصلت. بنعلمه إن ما في نخلة فاضية هالموسم.
            <span className="wa-hint" dir="ltr">
              OK, we’ll let them know there’s no palm free this season.
            </span>
          </>
        )}
        <span className="wa-time">{fmtClock(a.decidedTs! + 2000)}</span>
      </div>
    </>
  )
}
