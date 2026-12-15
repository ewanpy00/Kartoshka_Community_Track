import { useEffect, useRef, useState } from 'react'
import { fmtDate, LANG_NAME, STAGE, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { FARMER_VOICE_DEMO, LIVE_SCRIPT, STORY_VOICE_DEMO } from '../data/phrases'
import type { Lang, PostKind, Stage, T } from '../data/types'
import { listen, simulateSpeech, sttSupported, type SpeechSession } from '../speech/stt'
import { translate } from '../speech/translate'
import { useStore } from '../store'
import { KIND, PostCard, stageOf } from './FarmPosts'
import { EngineBadge, InterpreterSheet } from './Interpreter'
import { cls, Icon } from './ui'

const FARM = 'oasis'
const READERS: Lang[] = ['en', 'ar-EG', 'hi']
const STAGES: Stage[] = ['kimri', 'khalal', 'rutab', 'tamr']

/**
 * Farm Studio: the farmer's own page manager. Opened from a link the WhatsApp
 * bot sends, so the farmer still installs nothing. Large buttons, Arabic first.
 */
export function FarmStudio() {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === FARM)!
  const posts = st.updates.filter((u) => u.farmId === FARM).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts)
  const followers = st.follows.filter((f) => f.farmId === FARM).length
  const views = posts.reduce((a, u) => a + (u.views ?? 0), 0)
  const reactions = posts.reduce((a, u) => a + Object.values(u.reactions ?? {}).reduce((x, l) => x + l.length, 0), 0)
  const open = st.wa.filter((w) => w.link && !w.answered && !w.link.orderId).length
  const pendingOrders = st.orders.filter((o) => o.farmId === FARM && o.status === 'requested').length
  const adopted = st.adoptions.filter((a) => a.farmId === FARM && a.status === 'approved')

  return (
    <div className="studio">
      <header className="studio-head">
        <div>
          <div className="ar strong" dir="rtl">
            استوديو المزرعة · {farm.nameAr}
          </div>
          <div className="small muted">Farm Studio · opened from a WhatsApp link</div>
        </div>
        <EngineBadge />
      </header>
      <div className="studio-body">
        <div className="studio-kpis">
          <Kpi n={followers} ar="متابع" en="followers" />
          <Kpi n={views} ar="مشاهدة" en="post views" />
          <Kpi n={reactions} ar="تفاعل" en="reactions" />
          <Kpi n={open} ar="سؤال مفتوح" en="open questions" />
          <Kpi n={pendingOrders} ar="طلب جديد" en="new orders" />
          <Kpi n={adopted.length} ar="نخلة متبناة" en="adopted palms" />
        </div>

        <LiveControl />
        <Composer />

        <section className="card">
          <div className="row between">
            <strong className="ar" dir="rtl">
              مراحل النضج
            </strong>
            <span className="small muted">Ripeness board · tap the stage</span>
          </div>
          {farm.varieties.map((v) => {
            const s = stageOf(st, FARM, v)
            return (
              <div key={v} className="journey-row">
                <span className="journey-name">
                  <span className="dot" style={{ background: VARIETY_INFO[v].color }} />
                  <span className="ar">{tr(VARIETY[v], 'ar-AE')}</span>
                </span>
                <div className="journey-track">
                  {STAGES.map((x) => (
                    <button key={x} className={cls('journey-step', s === x && 'now')} onClick={() => st.setStage(FARM, v, x)}>
                      {tr(STAGE[x], 'ar-AE')}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
          {adopted.length > 0 && (
            <p className="small muted">
              🌴 Adopted:{' '}
              {adopted.map((a) => `${st.buyers.find((b) => b.id === a.buyerId)?.name} (${tr(VARIETY[a.variety], 'en')} #${a.palm})`).join(', ')}
            </p>
          )}
        </section>

        <h3 className="section-title">
          <span className="ar">منشوراتي</span> · My posts
        </h3>
        {posts.map((u) => (
          <div key={u.id} className="studio-post">
            <div className="row between small muted">
              <span>
                👁 {u.views ?? 0} · {Object.values(u.reactions ?? {}).reduce((x, l) => x + l.length, 0)} reactions · {u.comments?.length ?? 0} comments
              </span>
              <button className="link small" onClick={() => st.pinPost(u.id)}>
                {u.pinned ? '📌 Unpin' : '📌 Pin'}
              </button>
            </div>
            <PostCard u={u} lang="ar-AE" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Kpi({ n, ar, en }: { n: number; ar: string; en: string }) {
  return (
    <div className="kpi-mini">
      <strong>{n}</strong>
      <span className="ar">{ar}</span>
      <span className="small muted">{en}</span>
    </div>
  )
}

// ---------------- composer: voice → AI draft in every language → publish ----------------

function Composer() {
  const st = useStore()
  const [kind, setKind] = useState<Exclude<PostKind, 'live'>>('harvest')
  const [text, setText] = useState('')
  const [voiceSeconds, setVoiceSeconds] = useState<number | undefined>()
  const [photo, setPhoto] = useState(false)
  const [mic, setMic] = useState(false)
  const [preview, setPreview] = useState<T | null>(null)
  const [busy, setBusy] = useState(false)

  const makePreview = async (src: string) => {
    if (!src.trim()) return
    setBusy(true)
    const out: T = { 'ar-AE': src }
    setPreview({ ...out })
    await Promise.all(
      READERS.map((l) =>
        translate(src, 'ar-AE', l, (soFar) => setPreview((p) => ({ ...(p ?? {}), [l]: soFar })), { context: `A ${kind} post by a date farmer` }).then(
          (r) => {
            out[l] = r.text
            setPreview((p) => ({ ...(p ?? {}), [l]: r.text }))
          },
        ),
      ),
    )
    setBusy(false)
  }

  const publish = () => {
    const translations = preview ? Object.fromEntries(Object.entries(preview).filter(([, v]) => v)) : undefined
    st.publishPost({ kind, text, translations, voiceSeconds, photo: photo ? '/img/date-farm.jpg' : undefined })
    setText('')
    setPreview(null)
    setVoiceSeconds(undefined)
    setPhoto(false)
  }

  return (
    <section className="card composer-card">
      <strong className="ar" dir="rtl">
        منشور جديد
      </strong>
      <div className="row gap wrap">
        {(['harvest', 'diary', 'news', 'offer'] as const).map((k) => (
          <button key={k} className={cls('chip', kind === k && 'on')} onClick={() => setKind(k)}>
            {KIND[k].icon} {KIND[k].label}
          </button>
        ))}
      </div>
      <div className="row gap">
        <textarea
          value={text}
          dir="rtl"
          rows={2}
          onChange={(e) => {
            setText(e.target.value)
            setPreview(null)
            setVoiceSeconds(undefined)
          }}
          placeholder="اكتب أو سجّل بصوتك…"
        />
        <button className="mic-big" onClick={() => setMic(true)} title="Record by voice">
          <Icon name="mic" size={22} />
        </button>
      </div>
      <label className="small row gap">
        <input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} /> 📷 Attach today’s photo
      </label>
      {preview && (
        <div className="preview">
          <div className="small muted">What followers will read:</div>
          {READERS.map((l) => (
            <div key={l} className="preview-row">
              <span className="small strong">{LANG_NAME[l]}</span>
              <span dir="auto" className={cls(!preview[l] && 'muted')}>
                {preview[l] || (busy ? '…' : 'translated when read (offline now)')}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="row gap">
        <button className="btn btn-ghost btn-sm" disabled={!text.trim() || busy} onClick={() => void makePreview(text)}>
          Preview translations
        </button>
        <button className="btn btn-primary btn-sm grow" disabled={!text.trim() || busy} onClick={publish}>
          Publish to {st.follows.filter((f) => f.farmId === FARM).length} followers
        </button>
      </div>
      {mic && (
        <InterpreterSheet
          from="ar-AE"
          to="en"
          title="Record a post"
          demo={[(kind === 'harvest' ? FARMER_VOICE_DEMO : STORY_VOICE_DEMO)['ar-AE']!]}
          sendLabel="Use this"
          onClose={() => setMic(false)}
          onSend={(r) => {
            setText(r.original)
            setVoiceSeconds(r.seconds)
            setMic(false)
            void makePreview(r.original)
          }}
        />
      )}
    </section>
  )
}

// ---------------- Majlis Live: broadcaster ----------------

function LiveControl() {
  const st = useStore()
  const session = useRef<SpeechSession | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => () => session.current?.stop(), [])
  const followers = st.follows.filter((f) => f.farmId === FARM).length

  const go = (useMic: boolean) => {
    setErr(null)
    const handlers = {
      onInterim: (t: string) => useStore.getState().liveInterim(t),
      onFinal: (t: string) => useStore.getState().liveSegment(t),
      onEnd: () => {
        session.current = null
      },
      onError: (m: string) => setErr(m),
    }
    const s = useMic ? listen('ar-AE', handlers) : simulateSpeech(LIVE_SCRIPT.map((l) => l['ar-AE']!), handlers, 2)
    if (!s) {
      setErr('No speech recognition in this browser — use the demo broadcast.')
      return
    }
    session.current = s
    st.startLive(s.kind)
  }
  const end = () => {
    session.current?.stop()
    session.current = null
    st.endLive()
  }

  if (!st.live.active)
    return (
      <section className="card live-control">
        <div className="row between">
          <strong>
            <span className="ar">مجلس مباشر</span> · Majlis Live
          </strong>
          <span className="small muted">{followers} followers will be notified</span>
        </div>
        <p className="small muted">
          Talk from the grove in Emirati Arabic. Every viewer reads live captions — and can hear a voice-over — in their own language.
        </p>
        <div className="row gap">
          {sttSupported() && (
            <button className="btn btn-primary btn-sm" onClick={() => go(true)}>
              <span className="rec-dot" /> Go live (microphone)
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => go(false)}>
            ▶ Demo broadcast
          </button>
        </div>
        {err && <p className="small error">{err}</p>}
      </section>
    )
  const last = st.live.segments.slice(-2)
  return (
    <section className="card live-control on">
      <div className="row between">
        <strong>
          <span className="rec-dot" /> LIVE · {st.live.source === 'microphone' ? 'microphone' : 'demo voice'}
        </strong>
        <span className="small">
          {st.live.reactions.length} ❤️ · {st.live.segments.length} phrases
        </span>
      </div>
      <div className="live-transcript ar" dir="rtl">
        {last.map((s) => (
          <div key={s.id}>{s.original}</div>
        ))}
        {st.live.interim && <div className="muted">{st.live.interim}</div>}
        {!last.length && !st.live.interim && <div className="muted">تكلم… (speak)</div>}
      </div>
      <button className="btn btn-ghost btn-sm" onClick={end}>
        ■ End and save replay
      </button>
      {err && <p className="small error">{err}</p>}
      <p className="small muted">Started {fmtDate(st.live.startedAt)} · replay is saved as a post with the transcript.</p>
    </section>
  )
}
