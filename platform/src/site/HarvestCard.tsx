import { useEffect, useRef, useState } from 'react'
import type { Farm, HarvestUpdate, Lang } from '../data/types'
import { dirOf, LANG_NAME, QTY, STAGE, TIMING, tr, VARIETY } from '../data/i18n'
import { UpdateAudio, updateRecording, type Clip } from '../components/UpdateAudio'
import { Icon, StatusPill } from '../components/ui'

/** One representation of an update, reused in the feed, details and illustrated farm. */
export function HarvestCard({
  update,
  farm,
  lang,
  onOpen,
  onFarm,
  onExplore,
  expanded = false,
  historical = false,
  previewAudio,
}: {
  update: HarvestUpdate
  farm: Farm
  lang: Lang
  onOpen?: () => void
  onFarm?: () => void
  onExplore?: () => void
  expanded?: boolean
  historical?: boolean
  previewAudio?: Clip
}) {
  const [original, setOriginal] = useState(false)
  const stamp = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(update.ts)
  const summary = update.summary
  const translated = update.translations[lang] ?? (lang === update.originalLang ? update.original : undefined)
  const clip = previewAudio ?? updateRecording(update.id, 'ar-AE', update.original)
  const text = translated ?? update.original
  const textLang = translated ? lang : update.originalLang
  const variety = summary ? tr(VARIETY[summary.variety], lang) : null
  const facts = summary
    ? [
        summary.stage && tr(STAGE[summary.stage], lang),
        summary.qty !== 'unknown' && tr(QTY[summary.qty], lang),
        summary.timing !== 'unknown' && tr(TIMING[summary.timing], lang),
      ].filter(Boolean)
    : []
  return (
    <article className="harvest-card">
      <header className="harvest-byline">
        <button className="farm-identity" onClick={onFarm} disabled={!onFarm}>
          <span className="family-avatar">
            <Icon name="palm" size={22} />
          </span>
          <span>
            <strong>{farm.name}</strong>
            <small>
              {farm.farmer.split(' ')[0]} · {farm.area}
            </small>
          </span>
        </button>
        <time dateTime={new Date(update.ts).toISOString()}>{stamp}</time>
      </header>
      <div className="harvest-heading">
        <span className="eyebrow">{summary ? 'From the harvest' : 'Life on the farm'}</span>
        <h3 dir={dirOf(lang)}>{variety ?? (update.kind === 'diary' ? 'A little closer to the farm' : 'A note from the family')}</h3>
        {summary &&
          (historical ? <span className="harvest-history">Earlier update</span> : <StatusPill status={summary.status} lang={lang} />)}
      </div>
      {facts.length > 0 && (
        <p className="harvest-facts" dir={dirOf(lang)}>
          {facts.join(' · ')}
        </p>
      )}
      <blockquote dir={dirOf(textLang)} lang={textLang}>
        {text}
      </blockquote>
      {!translated && <p className="small muted">Original message · {LANG_NAME[update.originalLang]}. Translation is not available yet.</p>}
      <div className="harvest-audio">
        {clip && <UpdateAudio key={clip.src} clip={clip} lang={previewAudio ? lang : "ar-AE"} />}
        <button className="link small" aria-expanded={original} onClick={() => setOriginal(!original)}>
          {original ? 'Hide original' : 'Read original'}
        </button>
      </div>
      {original && (
        <div className="harvest-original">
          <p className="ar" dir="rtl" lang="ar">
            {update.original}
          </p>
        </div>
      )}
      {expanded && (
        <p className="harvest-note">
          {historical ? 'This is an earlier update. ' : ''}Reported by the family on {stamp}. Availability can change; details not mentioned
          by the farmer are left unspecified.
        </p>
      )}
      <footer className="harvest-card-actions">
        {!expanded && onOpen && (
          <button className="btn btn-primary" onClick={onOpen}>
            {summary ? 'View harvest' : 'Read update'} <span aria-hidden="true">↗</span>
          </button>
        )}
        {onExplore && (
          <button className="link small" onClick={onExplore}>
            <Icon name="cube" size={16} /> See in the farm
          </button>
        )}
      </footer>
    </article>
  )
}

export function HarvestDialog({
  update,
  farm,
  lang,
  onClose,
  onFarm,
  onExplore,
  historical = false,
}: {
  update: HarvestUpdate
  farm: Farm
  lang: Lang
  historical?: boolean
  onClose: () => void
  onFarm: () => void
  onExplore?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const prior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = prior
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className="harvest-dialog"
      aria-label="Harvest update"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="harvest-dialog-inner">
        <div className="row between">
          <span className="eyebrow">A message from the farm</span>
          <button autoFocus className="icon-btn" aria-label="Close harvest details" onClick={onClose}>
            ×
          </button>
        </div>
        <HarvestCard update={update} farm={farm} lang={lang} onFarm={onFarm} onExplore={onExplore} historical={historical} expanded />
        <button className="btn btn-ghost" onClick={onFarm}>
          Visit the family’s page →
        </button>
      </div>
    </dialog>
  )
}
