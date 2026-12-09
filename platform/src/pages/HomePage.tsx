import { useEffect, useRef } from 'react'
import { FARMS } from '../data/content'
import { monthName, nextSeason, varietyStates } from '../data/harvest'
import { summarySentence, tr, VARIETY } from '../data/i18n'
import type { Farm } from '../data/types'
import { href } from '../router'
import { useApp, useNotes } from '../state'
import { useT } from '../strings'
import { Icon, Reveal } from '../ui'

export function HomePage({ scrollToFarms }: { scrollToFarms: boolean }) {
  const t = useT()
  const farmsRef = useRef<HTMLElement>(null)
  const toFarms = () => farmsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  useEffect(() => {
    if (scrollToFarms) farmsRef.current?.scrollIntoView({ block: 'start' })
  }, [scrollToFarms])

  return (
    <>
      <section className="hero hero-home">
        <img className="hero-img" src="/img/liwa-festival.jpg" alt="" style={{ objectPosition: '50% 45%' }} />
        <div className="hero-shade" />
        <div className="hero-content wrap">
          <p className="eyebrow eyebrow-light">{t('homeEyebrow')}</p>
          <h1 className="display">{t('homeTitle')}</h1>
          <p className="hero-sub">{t('homeSub')}</p>
          <div className="hero-actions">
            <button className="btn btn-light" onClick={toFarms}>
              {t('homeCta')}
              <Icon name="down" size={18} />
            </button>
          </div>
        </div>
      </section>

      <section className="wrap section">
        <h2 className="section-title">{t('howTitle')}</h2>
        <ol className="steps">
          {(
            [
              ['step1', 'step1d'],
              ['step2', 'step2d'],
              ['step3', 'step3d'],
            ] as const
          ).map(([title, text], i) => (
            <Reveal as="li" key={title} className="step" delay={i * 120}>
              <span className="step-num">0{i + 1}</span>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="wrap section" ref={farmsRef} id="farms">
        <h2 className="section-title">{t('farmsTitle')}</h2>
        <div className="farm-cards">
          {FARMS.map((f, i) => (
            <Reveal key={f.id} delay={i * 120}>
              <FarmCard farm={f} />
            </Reveal>
          ))}
        </div>
      </section>
    </>
  )
}

function FarmCard({ farm }: { farm: Farm }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const notes = useNotes(farm.id)
  const ready = varietyStates(farm, notes).filter((s) => s.fresh && s.status === 'ready' && s.note?.summary)
  const next = nextSeason(farm)

  return (
    <a className="farm-card" href={href(`/farm/${farm.id}`)}>
      <div className="farm-card-img">
        <img src={farm.cover} alt="" style={{ objectPosition: farm.coverFocus, transformOrigin: farm.coverFocus }} loading="lazy" />
        <span className="farm-card-since">{t('since', { year: farm.founded })}</span>
      </div>
      <div className="farm-card-body">
        <p className="eyebrow">{tr(farm.place, lang)}</p>
        <h3 className="farm-card-title">{tr(farm.family, lang)}</h3>
        <p className="muted">
          {tr(farm.farmName, lang)} · {farm.generations} {t('generations')} · {farm.palms} {t('palms')}
        </p>
        <p className="farm-card-status">
          {ready.length ? (
            <>
              <span className="dot dot-ready" />
              {summarySentence(ready[0].note!.summary!, lang)}
            </>
          ) : (
            <>
              <span className="dot" />
              {t('nextHarvest', { variety: tr(VARIETY[next.variety], lang), month: monthName(next.month, lang) })}
            </>
          )}
        </p>
      </div>
    </a>
  )
}
