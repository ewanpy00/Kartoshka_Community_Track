import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { SUGGESTED_QUESTIONS } from '../data/content'
import { assistantAnswer, monthName, nextSeason, varietyStates, type VarietyState } from '../data/harvest'
import { fmtDate, fmtSeason, QTY, STAGE, STATUS, TIMING, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Chapter, Farm, Note, UiLang, VarietyId } from '../data/types'
import { translate } from '../speech/translate'
import { useAdoption, useApp, useFollowers, useNotes } from '../state'
import { AdoptInvite, MyPalm } from '../components/AdoptPalm'
import { useT } from '../strings'
import { cls, Icon, Reveal, Sheet, useReveal, VoiceNote } from '../ui'

const Grove3D = lazy(() => import('../components/Grove3D'))

export function FarmPage({ farm, viaToken }: { farm: Farm; viaToken: boolean }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const following = useApp((s) => s.follows.find((f) => f.farmId === farm.id))
  const notes = useNotes(farm.id)
  const states = varietyStates(farm, notes)
  const [sheet, setSheet] = useState<'none' | 'follow' | 'ask'>('none')
  const heroRef = useRef<HTMLElement>(null)
  const heroVisible = useVisible(heroRef)
  const name = tr(farm.short, lang)
  const followers = useFollowers(farm.id)
  const adoption = useAdoption(farm.id)

  const followBtn = following ? (
    <button className="btn btn-done" onClick={() => setSheet('follow')}>
      <Icon name="check" size={18} />
      {t('following')}
    </button>
  ) : (
    <button className="btn btn-light" onClick={() => setSheet('follow')}>
      <Icon name="bell" size={18} />
      {t('follow')}
    </button>
  )

  return (
    <div className="farm-page">
      <section className="hero hero-farm" ref={heroRef}>
        <img className="hero-img" src={farm.cover} alt="" style={{ objectPosition: farm.coverFocus }} />
        <div className="hero-shade" />
        <div className="hero-content wrap">
          {viaToken && (
            <p className="token-pill">
              <span className="token-coin">
                <Icon name="palm" size={14} />
              </span>
              {t('welcomeToken')}
            </p>
          )}
          <p className="eyebrow eyebrow-light">
            {tr(farm.place, lang)} · {t('since', { year: farm.founded })}
          </p>
          <h1 className="display">{tr(farm.family, lang)}</h1>
          <p className="hero-sub">
            {tr(farm.farmName, lang)} · {tr(farm.farmer, lang)}
          </p>
          <div className="hero-actions">
            {followBtn}
            <button className="btn btn-glass" onClick={() => setSheet('ask')}>
              <Icon name="chat" size={18} />
              {t('ask', { name })}
            </button>
          </div>
        </div>
      </section>

      <div className="facts wrap">
        <Fact value={farm.generations} label={t('generations')} />
        <Fact value={farm.founded} label={t('sinceLabel')} />
        <Fact value={farm.palms} label={t('palms')} />
        <Fact value={farm.varieties.length} label={t('varieties')} />
      </div>

      {adoption && (
        <section className="wrap section section-tight">
          <MyPalm farm={farm} adoption={adoption} states={states} />
        </section>
      )}

      <section className="wrap section section-tight">
        <LatestNotes farm={farm} notes={notes} />
      </section>

      {!adoption && (
        <section className="wrap section section-tight">
          <AdoptInvite farm={farm} viaToken={viaToken} />
        </section>
      )}

      <section className="section story">
        <div className="wrap">
          <h2 className="section-title">{t('storyTitle')}</h2>
          <div className="chapters">
            {farm.chapters.map((c) => (
              <ChapterView key={c.year} chapter={c} lang={lang} />
            ))}
          </div>
          <Reveal className="quote">
            <p className="quote-ar" dir="rtl" lang="ar">
              {farm.quote['ar-AE']}
            </p>
            {lang === 'en' && <p className="quote-en">“{farm.quote.en}”</p>}
            <p className="quote-by">— {tr(farm.farmer, lang)}</p>
          </Reveal>
        </div>
      </section>

      <section className="wrap section">
        <GroveSection farm={farm} states={states} lang={lang} mine={adoption?.status === 'approved' ? adoption.variety : undefined} />
      </section>

      <section className="wrap section section-tight">
        <h2 className="section-title">{t('growTitle')}</h2>
        <ul className="varieties">
          {states.map((s) => (
            <VarietyRow key={s.variety} s={s} lang={lang} />
          ))}
        </ul>
      </section>

      <section className="wrap section">
        <div className="closing">
          <h2 className="display-sm">{t('closingTitle')}</h2>
          <p>
            {following
              ? t('followingNote', { name, lang: t(following.lang === 'en' ? 'langEn' : 'langAr') })
              : t('closingSub', { name, lang: t(lang === 'en' ? 'langEn' : 'langAr') })}
          </p>
          <div className="hero-actions">
            {followBtn}
            <button className="btn btn-glass" onClick={() => setSheet('ask')}>
              <Icon name="chat" size={18} />
              {t('ask', { name })}
            </button>
          </div>
          <p className="closing-count">{t('followers', { n: followers })}</p>
        </div>
      </section>

      {!following && !heroVisible && (
        <div className="sticky-follow">
          <button className="btn btn-primary" onClick={() => setSheet('follow')}>
            <Icon name="bell" size={18} />
            {t('follow')}
          </button>
        </div>
      )}

      <Sheet open={sheet === 'follow'} onClose={() => setSheet('none')} label={t('followTitle')}>
        <FollowSheet farm={farm} viaToken={viaToken} onClose={() => setSheet('none')} />
      </Sheet>
      <Sheet open={sheet === 'ask'} onClose={() => setSheet('none')} label={t('askTitle', { name })}>
        <AskSheet farm={farm} notes={notes} />
      </Sheet>
    </div>
  )
}

function useVisible(ref: React.RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return visible
}

function Fact({ value, label }: { value: number; label: string }) {
  return (
    <div className="fact">
      <span className="fact-value">{value}</span>
      <span className="fact-label">{label}</span>
    </div>
  )
}

/** The farmer's latest note, large, with the two before it underneath. */
function LatestNotes({ farm, notes }: { farm: Farm; notes: Note[] }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const [showOriginal, setShowOriginal] = useState(false)
  const name = tr(farm.short, lang)
  const [latest, ...rest] = notes
  if (!latest) return null
  const text = lang === 'en' ? latest.translations.en : latest.original
  const s = latest.summary

  return (
    <Reveal className="note-card">
      <div className="note-head">
        <span className="avatar">{name[0]}</span>
        <div>
          <strong>{t('latestFrom', { name })}</strong>
          <span className="muted small">{fmtDate(latest.ts, lang, true)}</span>
        </div>
      </div>
      {latest.audio && <VoiceNote audio={latest.audio} />}
      {text ? (
        <p className={cls('note-text', lang !== 'en' && 'ar')}>{text}</p>
      ) : (
        <>
          <p className="note-text ar" dir="rtl">
            {latest.original}
          </p>
          <p className="muted small">{t('notTranslated')}</p>
        </>
      )}
      {s && (
        <div className="chips">
          <span className="chip chip-variety">
            <span className="dot" style={{ background: VARIETY_INFO[s.variety].color }} />
            {tr(VARIETY[s.variety], lang)}
          </span>
          {s.stage && <span className="chip">{tr(STAGE[s.stage], lang)}</span>}
          {s.qty !== 'unknown' && <span className="chip">{tr(QTY[s.qty], lang)}</span>}
          {s.timing !== 'unknown' && <span className="chip">{tr(TIMING[s.timing], lang)}</span>}
          <span className={cls('chip', `status-${s.status}`)}>{tr(STATUS[s.status], lang)}</span>
        </div>
      )}
      {lang === 'en' && text && (
        <div className="note-original">
          <button className="link-btn" onClick={() => setShowOriginal(!showOriginal)}>
            {showOriginal ? t('hideOriginal') : t('showOriginal', { name })}
          </button>
          {showOriginal && (
            <p className="ar original" dir="rtl" lang="ar">
              {latest.original} <span className="muted small">· {t('saidIn')}</span>
            </p>
          )}
        </div>
      )}
      {rest.length > 0 && (
        <ul className="earlier">
          {rest.slice(0, 2).map((n) => (
            <li key={n.id}>
              <span className="earlier-date">{fmtDate(n.ts, lang)}</span>
              <span className={cls(lang !== 'en' && 'ar')}>{(lang === 'en' ? n.translations.en : n.original) ?? n.original}</span>
            </li>
          ))}
        </ul>
      )}
    </Reveal>
  )
}

function ChapterView({ chapter, lang }: { chapter: Chapter; lang: UiLang }) {
  const t = useT()
  const [ref, seen] = useReveal<HTMLElement>(0.25)
  const old = chapter.age >= 0.5
  return (
    <article ref={ref} className={cls('chapter', seen && 'in', old && 'chapter-old')} style={{ ['--age' as string]: chapter.age }}>
      <div className="chapter-year">{chapter.year === 'Today' ? t('today') : chapter.year}</div>
      <figure className="chapter-photo">
        <img src={chapter.img} alt="" style={{ objectPosition: chapter.focus }} loading="lazy" />
      </figure>
      <div className="chapter-text">
        <h3>{tr(chapter.title, lang)}</h3>
        <p>{tr(chapter.text, lang)}</p>
      </div>
    </article>
  )
}

function GroveSection({ farm, states, lang, mine }: { farm: Farm; states: VarietyState[]; lang: UiLang; mine?: VarietyId }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const name = tr(farm.short, lang)
  return (
    <div className="grove">
      <div className="grove-head">
        <h2 className="section-title">{t('groveTitle')}</h2>
        <p className="muted">{t('groveSub', { name })}</p>
      </div>
      {open ? (
        <Suspense fallback={<div className="grove-stage grove-loading">{t('groveLoading')}</div>}>
          <Grove3D farm={farm} states={states} lang={lang} mine={mine} />
        </Suspense>
      ) : (
        <button className="grove-stage grove-poster" onClick={() => setOpen(true)}>
          <img src={farm.cover} alt="" style={{ objectPosition: '50% 70%' }} loading="lazy" />
          <span className="grove-poster-btn">
            <Icon name="cube" size={20} />
            {t('groveBtn')}
          </span>
        </button>
      )}
    </div>
  )
}

function VarietyRow({ s, lang }: { s: VarietyState; lang: UiLang }) {
  const t = useT()
  const info = VARIETY_INFO[s.variety]
  return (
    <li className="variety">
      <span className="variety-dot" style={{ background: info.color }} />
      <div className="variety-main">
        <strong>{tr(VARIETY[s.variety], lang)}</strong>
        <span className="muted">{tr(info.taste, lang)}</span>
      </div>
      <div className="variety-side">
        {s.fresh ? (
          <span className={cls('chip', `status-${s.status}`)}>
            {tr(STATUS[s.status], lang)}
            {s.note?.summary?.stage === 'tamr' && ` · ${tr(STAGE.tamr, lang).split(' (')[0]}`}
          </span>
        ) : (
          <span className="muted small">{t('season', { months: fmtSeason(info.months, lang) })}</span>
        )}
      </div>
    </li>
  )
}

function FollowSheet({ farm, viaToken, onClose }: { farm: Farm; viaToken: boolean; onClose: () => void }) {
  const t = useT()
  const st = useApp()
  const existing = st.follows.find((f) => f.farmId === farm.id)
  const [phone, setPhone] = useState(existing?.phone ?? '')
  const [readLang, setReadLang] = useState<UiLang>(existing?.lang ?? st.lang)
  const [done, setDone] = useState(!!existing)
  const name = tr(farm.short, st.lang)
  const next = nextSeason(farm)

  if (done) {
    return (
      <div className="sheet-body sheet-done">
        <span className="done-mark">
          <Icon name="check" size={28} />
        </span>
        <h2>{t('doneTitle', { farm: tr(farm.farmName, st.lang) })}</h2>
        <p className="muted">{t('doneSub', { variety: tr(VARIETY[next.variety], st.lang), month: monthName(next.month, st.lang), name })}</p>
        <button className="btn btn-primary btn-wide" onClick={onClose}>
          {t('close')}
        </button>
        <button
          className="link-btn"
          onClick={() => {
            st.unfollow(farm.id)
            setDone(false)
          }}
        >
          {t('unfollow')}
        </button>
      </div>
    )
  }

  return (
    <form
      className="sheet-body"
      onSubmit={(e) => {
        e.preventDefault()
        st.follow({ farmId: farm.id, lang: readLang, phone: phone.trim() || undefined, viaToken })
        setDone(true)
      }}
    >
      <h2>{t('followTitle')}</h2>
      <p className="muted">{t('followSub', { name })}</p>
      <label className="field">
        <span>{t('phoneLabel')}</span>
        <input type="tel" inputMode="tel" dir="ltr" placeholder="+971 5X XXX XXXX" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
        <small className="muted">{t('phoneHint')}</small>
      </label>
      <div className="field">
        <span>{t('readIn')}</span>
        <div className="segmented">
          <button type="button" className={cls(readLang === 'en' && 'on')} onClick={() => setReadLang('en')}>
            English
          </button>
          <button type="button" className={cls(readLang === 'ar-AE' && 'on')} onClick={() => setReadLang('ar-AE')}>
            العربية
          </button>
        </div>
      </div>
      <button className="btn btn-primary btn-wide" type="submit">
        <Icon name="bell" size={18} />
        {t('followConfirm')}
      </button>
    </form>
  )
}

function AskSheet({ farm, notes }: { farm: Farm; notes: Note[] }) {
  const t = useT()
  const st = useApp()
  const lang = st.lang
  const name = tr(farm.short, lang)
  const [text, setText] = useState('')
  const [qid, setQid] = useState<string | null>(null)
  const q = st.questions.find((x) => x.id === qid)

  const send = async (raw: string) => {
    const clean = raw.trim()
    if (!clean) return
    const answer = assistantAnswer(clean, farm, notes, lang)
    const asked = st.ask({ farmId: farm.id, from: lang === 'en' ? 'Visitor' : 'زائر', lang, text: clean, answer, arabic: lang === 'en' ? undefined : clean })
    setQid(asked.id)
    setText('')
    if (lang === 'en') {
      const r = await translate(clean, 'en', 'ar-AE')
      useApp.getState().patchQuestion(asked.id, { arabic: r.text || '' })
    }
  }

  if (q) {
    return (
      <div className="sheet-body">
        <h2>{t('askTitle', { name })}</h2>
        <div className="qa">
          <div className="qa-block">
            <span className="qa-label">{t('youAsked')}</span>
            <p className="bubble bubble-me">{q.text}</p>
          </div>
          {lang === 'en' && (
            <div className="qa-block">
              <span className="qa-label">{t('reads', { name })}</span>
              <p className="bubble bubble-ar ar" dir="rtl" lang="ar">
                {q.arabic === undefined ? t('translating') : q.arabic || <span className="muted">{t('notTranslated')}</span>}
              </p>
            </div>
          )}
          {q.answer ? (
            <div className="qa-block">
              <span className="qa-label">{t('answerLabel', { name })}</span>
              <p className="bubble bubble-answer">{q.answer}</p>
            </div>
          ) : (
            <p className="muted">{t('forwarded', { name, lang: t(lang === 'en' ? 'langEn' : 'langAr') })}</p>
          )}
        </div>
        <button className="btn btn-ghost btn-wide" onClick={() => setQid(null)}>
          {t('askAgain')}
        </button>
      </div>
    )
  }

  return (
    <form
      className="sheet-body"
      onSubmit={(e) => {
        e.preventDefault()
        void send(text)
      }}
    >
      <h2>{t('askTitle', { name })}</h2>
      <p className="muted">{t('askSub', { name })}</p>
      <div className="suggestions">
        {SUGGESTED_QUESTIONS.map((sq) => {
          const label = tr(sq, lang)
          return (
            <button type="button" key={label} className="suggestion" onClick={() => void send(label)}>
              {label}
            </button>
          )
        })}
      </div>
      <textarea className="ask-input" rows={3} placeholder={t('askPlaceholder')} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn btn-primary btn-wide" type="submit" disabled={!text.trim()}>
        <Icon name="send" size={18} />
        {t('send')}
      </button>
    </form>
  )
}
