/**
 * What the farmer sees: his WhatsApp chat with the Nakhlati bot. He sends a voice
 * note (or text); the bot tells him what it understood and how many followers it
 * reached. Visitors' questions arrive here in Arabic.
 */
import { useEffect, useRef, useState } from 'react'
import { farmById, SAMPLE_VOICE } from '../data/content'
import { QTY, STAGE, TIMING, tr, VARIETY } from '../data/i18n'
import type { Note, Question } from '../data/types'
import { listen, sttSupported, type SpeechSession } from '../speech/stt'
import { translate } from '../speech/translate'
import { href } from '../router'
import { useApp, useFollowers, useNotes } from '../state'
import { useT } from '../strings'
import { cls, Icon, VoiceNote } from '../ui'

const FARM_ID = 'oasis'
const fmtClock = (ts: number) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(ts)
const fmtDay = (ts: number) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(ts)

type Item = { kind: 'note'; ts: number; note: Note } | { kind: 'question'; ts: number; q: Question }

export function FarmerPage() {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const farm = farmById(FARM_ID)!
  const notes = useNotes(FARM_ID)
  const allQuestions = useApp((s) => s.questions)
  const questions = allQuestions.filter((q) => q.farmId === FARM_ID)
  const followers = useFollowers(FARM_ID)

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
        <div className="farmer-stats">
          <span>
            <strong>{followers}</strong> {lang === 'en' ? 'followers' : 'متابع'}
          </span>
          {questions.length > 0 && <span>{t('waitingQuestions', { n: questions.length })}</span>}
        </div>
        <a className="btn btn-ghost" href={href(`/farm/${FARM_ID}`)}>
          {t('seeFarmPage')}
          <Icon name="arrow" size={18} />
        </a>
      </div>

      <WhatsAppPhone notes={notes} questions={questions} followers={followers} farmerName={tr(farm.short, 'ar-AE')} farmerNameEn={tr(farm.short, 'en')} />
    </div>
  )
}

function WhatsAppPhone({
  notes,
  questions,
  followers,
  farmerName,
  farmerNameEn,
}: {
  notes: Note[]
  questions: Question[]
  followers: number
  farmerName: string
  farmerNameEn: string
}) {
  const addNote = useApp((s) => s.addNote)
  const setTranslation = useApp((s) => s.setTranslation)
  const [text, setText] = useState('')
  const [rec, setRec] = useState<{ session: SpeechSession; started: number; interim: string; finals: string[] } | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(0)
  const media = useRef<{ recorder: MediaRecorder; chunks: Blob[]; stream: MediaStream } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  // The chat shows the five most recent notes and every visitor question, oldest at the top.
  const items: Item[] = [
    ...notes.slice(0, 5).map((note) => ({ kind: 'note' as const, ts: note.ts, note })),
    ...questions.map((q) => ({ kind: 'question' as const, ts: q.ts, q })),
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

  /** Save a note and fill in the English translation in the background. */
  const publish = (original: string, audio?: Note['audio'], known?: string) => {
    const n = addNote(FARM_ID, original, audio, known ? { en: known } : undefined)
    if (!known) void translate(original, 'ar-AE', 'en').then((r) => r.text && setTranslation(n.id, 'en', r.text))
  }

  const sendText = () => {
    const clean = text.trim()
    if (!clean) return
    publish(clean)
    setText('')
  }

  const sendSample = () => publish(SAMPLE_VOICE.t['ar-AE']!, SAMPLE_VOICE.audio, SAMPLE_VOICE.t.en)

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
    if (spoken) publish(spoken, audio)
    else setError('Nothing was heard. Try again, closer to the microphone.')
  }

  const secs = rec ? Math.max(0, Math.floor((now - rec.started) / 1000)) : 0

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
            <div key={it.kind === 'note' ? it.note.id : it.q.id} className="wa-group">
              {showDay && (
                <div className="wa-day" dir="ltr">
                  {fmtDay(it.ts)}
                </div>
              )}
              {it.kind === 'note' ? <NoteBubbles note={it.note} followers={followers} /> : <QuestionBubble q={it.q} />}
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
