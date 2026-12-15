import { useState } from 'react'
import { STAGE, tr, VARIETY } from '../data/i18n'
import type { Farm, HarvestUpdate, Lang, VarietyId } from '../data/types'
import { latestUpdate, useStore } from '../store'
import { cls, Icon } from '../components/ui'

/** The existing per-farm palm selection, presented as a continuing family relationship. */
export function PalmStory({
  farm,
  buyerId,
  lang,
  onExplore,
  onViewUpdate,
}: {
  farm: Farm
  buyerId: string
  lang: Lang
  onExplore: (variety: VarietyId) => void
  onViewUpdate: (update: HarvestUpdate) => void
}) {
  const store = useStore()
  const mine = store.adoptions.find((item) => item.buyerId === buyerId && item.farmId === farm.id)
  const [choosing, setChoosing] = useState(false)
  const [variety, setVariety] = useState<VarietyId>(mine?.variety ?? farm.varieties[0])
  const [palm, setPalm] = useState<number | null>(mine?.palm ?? null)
  const occupied = store.adoptions
    .filter((item) => item.farmId === farm.id && item.variety === variety && item.buyerId !== buyerId)
    .map((item) => item.palm)
  const latest = mine ? latestUpdate(store, farm.id, mine.variety) : undefined
  const stage = mine ? latest?.summary?.stage ?? store.stages[`${farm.id}:${mine.variety}`] : undefined
  const canChoose = palm !== null && !occupied.includes(palm)
  const start = () => {
    if (!canChoose) return
    store.adoptPalm(buyerId, farm.id, variety, palm!)
    const saved = useStore.getState().adoptions.find((item) => item.buyerId === buyerId && item.farmId === farm.id)
    if (saved?.variety === variety && saved.palm === palm) setChoosing(false)
  }
  return (
    <section className={cls('palm-story', mine && 'has-palm')} aria-labelledby={`palm-story-${farm.id}`}>
      <div className="palm-story-art" aria-hidden="true">
        <span className="palm-story-orbit" />
        <Icon name="palm" size={120} />
        <span>{mine ? `No. ${String(mine.palm + 1).padStart(2, '0')}` : 'One palm. A whole season.'}</span>
      </div>
      <div className="palm-story-content">
        <div className="row between wrap gap">
          <span className="eyebrow">A closer connection</span>
          <span className="ar palm-story-ar" dir="rtl">
            حكاية نخلتك
          </span>
        </div>
        <h2 id={`palm-story-${farm.id}`}>Your Palm Story</h2>
        {mine && !choosing ? (
          <>
            <p className="palm-story-selection" role="status">
              Your {tr(VARIETY[mine.variety], lang)} palm · No. {String(mine.palm + 1).padStart(2, '0')}
            </p>
            <p>
              A small part of {farm.name}’s season to call your own. Follow the family’s {tr(VARIETY[mine.variety], lang)} updates and find
              your palm’s gold ring in the illustrated grove.
            </p>
            <div className="palm-story-stage">
              <span className="availability-dot" />
              <span>{stage ? `Latest reported stage: ${tr(STAGE[stage], lang)}` : 'Waiting for the family’s first harvest update.'}</span>
            </div>
            <div className="row gap wrap">
              <button className="btn btn-primary" onClick={() => onExplore(mine.variety)}>
                <Icon name="cube" size={17} /> Visit my palm
              </button>
              {latest && (
                <button className="link" onClick={() => onViewUpdate(latest)}>
                  Latest harvest update →
                </button>
              )}
            </div>
            <button
              className="link small palm-story-change"
              onClick={() => {
                setVariety(mine.variety)
                setPalm(mine.palm)
                setChoosing(true)
              }}
            >
              Choose a different palm
            </button>
          </>
        ) : (
          <>
            <p>
              Follow one palm through the season, from its first fruit to harvest. Choose a variety, find your place in the grove, and keep
              a little connection to {farm.farmer.split(' ')[0]}’s family.
            </p>
            {!choosing ? (
              <button className="btn btn-primary" onClick={() => setChoosing(true)}>
                Choose my palm <span aria-hidden="true">↗</span>
              </button>
            ) : (
              <div className="palm-story-picker">
                <label htmlFor={`palm-variety-${farm.id}`}>Choose your date variety</label>
                <select
                  id={`palm-variety-${farm.id}`}
                  value={variety}
                  onChange={(event) => {
                    setVariety(event.target.value as VarietyId)
                    setPalm(null)
                  }}
                >
                  {farm.varieties.map((value) => (
                    <option key={value} value={value}>
                      {tr(VARIETY[value], lang)}
                    </option>
                  ))}
                </select>
                <fieldset>
                  <legend>Choose a palm in the illustrated grove</legend>
                  <div className="palm-options">
                    {[0, 1, 2, 3].map((index) => (
                      <button
                        type="button"
                        key={index}
                        className={cls('palm-option', palm === index && 'on')}
                        disabled={occupied.includes(index)}
                        aria-pressed={palm === index}
                        aria-label={`Palm ${index + 1}${occupied.includes(index) ? ', already chosen' : ''}`}
                        onClick={() => setPalm(index)}
                      >
                        <Icon name="palm" size={26} />
                        <strong>{String(index + 1).padStart(2, '0')}</strong>
                        <small>{occupied.includes(index) ? 'Chosen' : palm === index ? 'Selected' : 'Available'}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                {occupied.length === 4 && (
                  <p className="small" role="status">
                    Every palm in this variety has a story already. Try another variety.
                  </p>
                )}
                <div className="row gap wrap">
                  <button className="btn btn-primary" disabled={!canChoose} onClick={start}>
                    {mine ? 'Save my new palm' : 'Start my palm story'}
                  </button>
                  <button className="link small" onClick={() => setChoosing(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        <small className="palm-story-note">
          Your selection is saved on this device. Updates describe the variety; harvest arrangements are confirmed with the family.
        </small>
      </div>
    </section>
  )
}
