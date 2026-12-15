import { useEffect, useRef, useState } from 'react'
import { fmtDate, fmtTime, isArabic, LANG_NAME, QTY, STAGE, summarySentence, TIMING, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { COMMENT_VOICE_DEMO } from '../data/phrases'
import type { Comment, Farm, HarvestUpdate, Lang, LiveSegment, PostKind, Stage, VarietyId } from '../data/types'
import { UpdateAudio, updateRecording } from './UpdateAudio'
import { speak, stopSpeaking, ttsSupported } from '../speech/tts'
import { translate } from '../speech/translate'
import { useAutoTranslate } from '../speech/useAutoTranslate'
import { useStore } from '../store'
import { InterpreterSheet } from './Interpreter'
import { cls, Icon, StatusPill, Txt, Voice } from './ui'

export const KIND: Record<PostKind, { label: string; icon: string; cls: string }> = {
  harvest: { label: 'Harvest', icon: '🌴', cls: 'chip-harvest' },
  diary: { label: 'Farm diary', icon: '📖', cls: 'chip-diary' },
  news: { label: 'News', icon: '📣', cls: 'chip-news' },
  offer: { label: 'Offer', icon: '🏷', cls: 'chip-offer' },
  live: { label: 'Live replay', icon: '🔴', cls: 'chip-live' },
}
const REACTIONS = ['❤️', '🌴', '🙏']

/** Reads a text aloud in the listener's language (browser voices). */
export function ListenButton({ text, lang }: { text?: string; lang: Lang }) {
  const [on, setOn] = useState(false)
  if (!text || !ttsSupported()) return null
  return (
    <button
      className={cls('link small listen', on && 'on')}
      onClick={() => {
        if (on) {
          stopSpeaking()
          setOn(false)
          return
        }
        speak(text, lang)
        setOn(true)
        setTimeout(() => setOn(false), Math.min(15000, 900 + text.length * 70))
      }}
      title={`Read aloud in ${LANG_NAME[lang]}`}
    >
      🔊 {on ? 'Stop' : 'Listen'}
    </button>
  )
}

// ---------------- post card ----------------

export function PostCard({
  u,
  lang,
  buyerId,
  farm,
  onFarm,
  compact,
}: {
  u: HarvestUpdate
  lang: Lang
  buyerId?: string
  farm?: Farm
  onFarm?: () => void
  compact?: boolean
}) {
  const st = useStore()
  const [orig, setOrig] = useState(false)
  const [comments, setComments] = useState(false)
  const have = u.translations[lang] ?? (lang === u.originalLang ? u.original : undefined)
  const auto = useAutoTranslate(u.id, u.original, u.originalLang, lang, !have, (t) => st.patchUpdate(u.id, lang, t), `A ${u.kind} post by a date farmer`)
  const clip = updateRecording(u.id, 'ar-AE', u.original)
  const text = have ?? auto.streaming
  const k = KIND[u.kind]
  const nComments = u.comments?.length ?? 0

  return (
    <article className={cls('card update', u.pinned && 'pinned')}>
      <div className="row between small">
        <span className="row gap">
          {farm && (
            <button className="link strong" onClick={onFarm}>
              {farm.name}
            </button>
          )}
          <span className="muted">
            {fmtDate(u.ts)} · {fmtTime(u.ts)}
          </span>
        </span>
        <span className="row gap">
          {u.pinned && <span className="small muted">📌 Pinned</span>}
          <span className={cls('chip', k.cls)}>
            {k.icon} {k.label}
          </span>
        </span>
      </div>
      {u.photo && !compact && <img className="post-photo" src={u.photo} alt="" />}
      {u.audio?.src && <Voice audio={u.audio} />}
      {text ? (
        <p className={cls('update-text', !have && 'streaming')}>
          <Txt t={text} lang={lang} />
        </p>
      ) : (
        <p className="update-text">
          {u.summary && <Txt t={summarySentence(u.summary, lang)} lang={lang} />}
          {!u.summary && <span className="ar" dir="rtl">{u.original}</span>}
          <span className="note">{auto.busy ? 'Translating…' : 'Offline: summary from extracted fields. Live translation needs the model.'}</span>
        </p>
      )}
      {u.kind === 'live' && u.transcript && (
        <details className="small">
          <summary>Transcript · {u.transcript.length} phrases</summary>
          {u.transcript.map((l, i) => (
            <div key={i} className="ar" dir="rtl">
              {l}
            </div>
          ))}
        </details>
      )}
      {u.summary && <SummaryChips s={u.summary} lang={lang} />}
      <div className="row gap wrap post-actions">
        <button className="link small" onClick={() => setOrig(!orig)}>
          {orig ? 'Hide original' : 'Show original'}
        </button>
        {clip && <UpdateAudio key={clip.src} clip={clip} lang="ar-AE" />}
        {!compact && (
          <>
            <span className="grow" />
            {REACTIONS.map((e) => {
              const who = u.reactions?.[e] ?? []
              return (
                <button
                  key={e}
                  className={cls('react', buyerId && who.includes(buyerId) && 'on')}
                  disabled={!buyerId}
                  onClick={() => buyerId && st.react(u.id, buyerId, e)}
                >
                  {e} {who.length || ''}
                </button>
              )
            })}
            <button className={cls('react', comments && 'on')} onClick={() => setComments(!comments)}>
              💬 {nComments || ''}
            </button>
          </>
        )}
      </div>
      {orig && (
        <div className="original">
          <span className={cls(isArabic(u.originalLang) && 'ar')} dir="auto">
            {u.original}
          </span>
          <span className="small muted">
            {u.audio ? 'Voice note transcript' : 'Text'} · {LANG_NAME[u.originalLang]}
          </span>
        </div>
      )}
      {comments && <Comments u={u} lang={lang} buyerId={buyerId} />}
    </article>
  )
}

function Comments({ u, lang, buyerId }: { u: HarvestUpdate; lang: Lang; buyerId?: string }) {
  const st = useStore()
  const [text, setText] = useState('')
  const [mic, setMic] = useState(false)
  const buyer = st.buyers.find((b) => b.id === buyerId)
  const post = (t: string, translations?: Record<string, string>) => {
    if (!buyerId || !t.trim()) return
    st.comment(u.id, buyerId, t.trim(), translations)
    setText('')
  }
  return (
    <div className="comments">
      {(u.comments ?? []).map((c) => (
        <CommentRow key={c.id} c={c} postId={u.id} lang={lang} />
      ))}
      {(u.comments ?? []).length === 0 && <p className="small muted">No comments yet. Write in your language — everyone reads it in theirs.</p>}
      {buyer && (
        <div className="row gap comment-box">
          <input value={text} dir="auto" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && post(text)} placeholder={`Comment in ${buyer.langLabel}…`} />
          <button className="icon-btn" onClick={() => setMic(true)} title="Speak your comment">
            <Icon name="mic" size={16} />
          </button>
          <button className="icon-btn" disabled={!text.trim()} onClick={() => post(text)}>
            <Icon name="send" size={16} />
          </button>
        </div>
      )}
      {mic && buyer && (
        <InterpreterSheet
          from={buyer.lang}
          to="ar-AE"
          title="Comment by voice"
          demo={[COMMENT_VOICE_DEMO[buyer.lang]!]}
          sendLabel="Post comment"
          onClose={() => setMic(false)}
          onSend={(r) => {
            post(r.original, r.translated ? { 'ar-AE': r.translated } : undefined)
            setMic(false)
          }}
        />
      )}
    </div>
  )
}

function CommentRow({ c, postId, lang }: { c: Comment; postId: string; lang: Lang }) {
  const st = useStore()
  const have = c.translations[lang]
  const auto = useAutoTranslate(c.id, c.original, c.lang, lang, !have, (t) => st.patchComment(postId, c.id, lang, t), 'A comment under a date farm post')
  const text = have ?? auto.streaming
  return (
    <div className="comment">
      <strong className="small">{c.authorName}</strong>
      <span dir="auto">{text || c.original}</span>
      <span className="small muted">
        {fmtDate(c.ts)}
        {c.lang !== lang && ` · ${text ? 'translated from' : 'in'} ${LANG_NAME[c.lang]}`}
      </span>
    </div>
  )
}

export function SummaryChips({ s, lang }: { s: NonNullable<HarvestUpdate['summary']>; lang: Lang }) {
  return (
    <div className="summary-chips">
      <span className="chip chip-variety">
        <span className="dot" style={{ background: VARIETY_INFO[s.variety].color }} />
        <Txt t={VARIETY[s.variety]} lang={lang} />
      </span>
      {s.stage && (
        <span className="chip">
          <Txt t={STAGE[s.stage]} lang={lang} />
        </span>
      )}
      {s.qty !== 'unknown' && (
        <span className="chip">
          <Txt t={QTY[s.qty]} lang={lang} />
        </span>
      )}
      {s.timing !== 'unknown' && (
        <span className="chip">
          <Txt t={TIMING[s.timing]} lang={lang} />
        </span>
      )}
      <StatusPill status={s.status} lang={lang} />
    </div>
  )
}

// ---------------- posts tab ----------------

const FILTERS: { id: string; label: string; kinds: PostKind[] }[] = [
  { id: 'all', label: 'All', kinds: ['harvest', 'diary', 'news', 'offer', 'live'] },
  { id: 'harvest', label: '🌴 Harvest', kinds: ['harvest'] },
  { id: 'stories', label: '📖 Stories', kinds: ['diary', 'live'] },
  { id: 'news', label: '📣 News & offers', kinds: ['news', 'offer'] },
]

export function PostsTab({ farmId, buyerId }: { farmId: string; buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const farm = st.farms.find((f) => f.id === farmId)!
  const [filter, setFilter] = useState('all')
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds
  const posts = st.updates
    .filter((u) => u.farmId === farmId && kinds.includes(u.kind))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts)
  return (
    <section>
      {farmId === 'oasis' && st.live.active && <LiveViewer buyerId={buyerId} />}
      <RipenessJourney farmId={farmId} lang={buyer.lang} />
      <div className="row gap wrap filters">
        {FILTERS.map((f) => (
          <button key={f.id} className={cls('chip', filter === f.id && 'on')} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {posts.map((u) => (
        <PostCard key={u.id} u={u} lang={buyer.lang} buyerId={buyerId} />
      ))}
      {posts.length === 0 && <p className="muted">{farm.farmer.split(' ')[0]} hasn’t posted anything here yet.</p>}
    </section>
  )
}

// ---------------- ripeness journey ----------------

const STAGES: Stage[] = ['kimri', 'khalal', 'rutab', 'tamr']

export function stageOf(st: ReturnType<typeof useStore.getState>, farmId: string, v: VarietyId): Stage | undefined {
  const manual = st.stages[`${farmId}:${v}`]
  if (manual) return manual
  const u = [...st.updates].filter((x) => x.farmId === farmId && x.summary?.variety === v && x.summary.stage).sort((a, b) => b.ts - a.ts)[0]
  return u?.summary?.stage
}

export function RipenessJourney({ farmId, lang }: { farmId: string; lang: Lang }) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId)!
  return (
    <div className="card journey">
      <div className="row between">
        <strong>Ripeness journey</strong>
        <span className="small muted">kimri → khalal → rutab → tamr</span>
      </div>
      {farm.varieties.map((v) => {
        const s = stageOf(st, farmId, v)
        const idx = s ? STAGES.indexOf(s) : -1
        return (
          <div key={v} className="journey-row">
            <span className="journey-name">
              <span className="dot" style={{ background: VARIETY_INFO[v].color }} /> {tr(VARIETY[v], lang)}
            </span>
            <div className="journey-track">
              {STAGES.map((x, i) => (
                <span key={x} className={cls('journey-step', i < idx && 'past', i === idx && 'now')} title={tr(STAGE[x], 'en')}>
                  {tr(STAGE[x], lang).split(' (')[0]}
                </span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ---------------- adopt a palm ----------------

export function AdoptCard({ farmId, buyerId }: { farmId: string; buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const farm = st.farms.find((f) => f.id === farmId)!
  const mine = st.adoptions.find((a) => a.buyerId === buyerId && a.farmId === farmId)
  const [v, setV] = useState<VarietyId>(farm.varieties[0])
  if (mine) {
    const s = stageOf(st, farmId, mine.variety)
    return (
      <div className="card adopt">
        <div className="row between">
          <strong>🌴 Your palm: {tr(VARIETY[mine.variety], buyer.lang)} #{mine.palm + 1}</strong>
          <StatusPill status={st.status[`${farmId}:${mine.variety}`]?.status ?? 'off_season'} lang={buyer.lang} />
        </div>
        <p className="small">
          Stage now: <strong>{s ? tr(STAGE[s], buyer.lang) : 'not reported yet'}</strong>. You get every update about this palm first, and 5 kg of its
          harvest is held for you. It glows gold in the 3D farm.
        </p>
        <button className="link small" onClick={() => st.setUi(buyerId, { farmTab: '3d' })}>
          See it in 3D →
        </button>
      </div>
    )
  }
  return (
    <div className="card adopt">
      <strong>Adopt a palm</strong>
      <p className="small muted">Follow one palm through the season. {farm.farmer.split(' ')[0]} keeps 5 kg of its harvest for you.</p>
      <div className="row gap">
        <select value={v} onChange={(e) => setV(e.target.value as VarietyId)}>
          {farm.varieties.map((x) => (
            <option key={x} value={x}>
              {tr(VARIETY[x], 'en')}
            </option>
          ))}
        </select>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            const taken = st.adoptions.filter((a) => a.farmId === farmId && a.variety === v).map((a) => a.palm)
            st.adoptPalm(buyerId, farmId, v, [0, 1, 2, 3].find((p) => !taken.includes(p)) ?? 0)
          }}
        >
          Adopt
        </button>
      </div>
    </div>
  )
}

// ---------------- Majlis Live (viewer) ----------------

export function LiveViewer({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const [voice, setVoice] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [st.live.segments.length, st.live.interim])
  useEffect(() => () => stopSpeaking(), [])
  const hearts = st.live.reactions.slice(-6)
  return (
    <div className="card live">
      <div className="row between">
        <strong>
          <span className="rec-dot" /> Salem is live from the grove
        </strong>
        <label className="small row gap">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> 🔊 voice-over
        </label>
      </div>
      <div className="live-video">
        <img src="/img/date-farm.jpg" alt="" />
        <div className="live-hearts">
          {hearts.map((r) => (
            <span key={r.id}>{r.emoji}</span>
          ))}
        </div>
        <div className="live-captions" ref={box}>
          {st.live.segments.slice(-4).map((s) => (
            <LiveLine key={s.id} s={s} lang={buyer.lang} voice={voice} />
          ))}
          {st.live.interim && (
            <div className="live-line interim ar" dir="rtl">
              {st.live.interim}
            </div>
          )}
          {st.live.segments.length === 0 && !st.live.interim && <div className="live-line muted">Waiting for Salem to speak…</div>}
        </div>
      </div>
      <div className="row between small">
        <span className="muted">Captions: Emirati Arabic → {LANG_NAME[buyer.lang]}, translated phrase by phrase</span>
        <span className="row gap">
          {['❤️', '🌴', '👏'].map((e) => (
            <button key={e} className="react" onClick={() => st.liveReact(buyerId, e)}>
              {e}
            </button>
          ))}
        </span>
      </div>
    </div>
  )
}

function LiveLine({ s, lang, voice }: { s: LiveSegment; lang: Lang; voice: boolean }) {
  const [t, setT] = useState('')
  const [done, setDone] = useState(lang === 'ar-AE')
  useEffect(() => {
    if (lang === 'ar-AE') return
    let alive = true
    void translate(s.original, 'ar-AE', lang, (x) => alive && setT(x), { context: 'Live broadcast from a date farm' }).then((r) => {
      if (!alive) return
      setT(r.text)
      setDone(true)
      if (voice && r.text) speak(r.text, lang, { queue: true })
    })
    return () => {
      alive = false
    }
    // voice is read once, when the phrase is translated
  }, [s.id, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="live-line">
      {lang !== 'ar-AE' && <div className={cls(isArabic(lang) && 'ar', !done && 'streaming')} dir="auto">{t || (done ? '' : '…')}</div>}
      <div className={cls('ar small', lang !== 'ar-AE' && 'muted')} dir="rtl">
        {s.original}
      </div>
    </div>
  )
}
