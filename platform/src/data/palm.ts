/**
 * What an adopted palm looks like today, read only from what the farmer said:
 * his harvest updates and the stage he taps on the Farm Studio ripeness board.
 */
import type { Data } from '../store'
import type { Adoption, HarvestUpdate, Stage, Status, T, VarietyId } from './types'

export type PalmPhase = 'resting' | 'kimri' | 'khalal' | 'rutab' | 'tamr' | 'harvested'

/** The stage set by hand on the ripeness board, else the newest update that names one. */
export function stageOf(st: Pick<Data, 'stages' | 'updates'>, farmId: string, v: VarietyId): Stage | undefined {
  const manual = st.stages[`${farmId}:${v}`]
  if (manual) return manual
  const u = [...st.updates].filter((x) => x.farmId === farmId && x.summary?.variety === v && x.summary.stage).sort((a, b) => b.ts - a.ts)[0]
  return u?.summary?.stage
}

export function palmPhase(st: Pick<Data, 'stages' | 'updates' | 'status'>, farmId: string, v: VarietyId): PalmPhase {
  const status: Status = st.status[`${farmId}:${v}`]?.status ?? 'off_season'
  if (status === 'sold_out') return 'harvested'
  if (status === 'off_season') return 'resting'
  const stage = stageOf(st, farmId, v)
  if (status === 'ready') return stage === 'tamr' ? 'tamr' : 'rutab'
  return stage === 'kimri' ? 'kimri' : 'khalal'
}

/** Fresh rutab or stored tamr: the adopter's share can be collected. */
export const harvestReady = (p: PalmPhase) => p === 'rutab' || p === 'tamr'

/** Every update the farmer sent about the palm's variety since it became the buyer's, newest first. */
export function palmDiary(st: Pick<Data, 'updates'>, a: Adoption): HarvestUpdate[] {
  const since = a.decidedTs ?? a.ts
  return st.updates.filter((u) => u.farmId === a.farmId && u.summary?.variety === a.variety && u.ts >= since).sort((x, y) => y.ts - x.ts)
}

/** The newest update about the variety, from any time. */
export function latestAbout(st: Pick<Data, 'updates'>, farmId: string, v: VarietyId): HarvestUpdate | undefined {
  return st.updates.filter((u) => u.farmId === farmId && u.summary?.variety === v).sort((a, b) => b.ts - a.ts)[0]
}

export const PHASE_NAME: Record<PalmPhase, T> = {
  resting: { en: 'Resting', 'ar-AE': 'ترتاح', 'ar-EG': 'بترتاح', hi: 'आराम में' },
  kimri: { en: 'Kimri', 'ar-AE': 'كمري', 'ar-EG': 'كمري', hi: 'किमरी' },
  khalal: { en: 'Khalal', 'ar-AE': 'خلال', 'ar-EG': 'خلال', hi: 'ख़लाल' },
  rutab: { en: 'Rutab', 'ar-AE': 'رطب', 'ar-EG': 'رطب', hi: 'रुतब' },
  tamr: { en: 'Tamr', 'ar-AE': 'تمر', 'ar-EG': 'تمر', hi: 'तमर' },
  harvested: { en: 'Season over', 'ar-AE': 'خلص الموسم', 'ar-EG': 'خلص الموسم', hi: 'मौसम ख़त्म' },
}

/** The headline for each phase (the site's interface is in English; the farmer's words are translated). */
export const PHASE_TITLE: Record<PalmPhase, string> = {
  resting: 'Your palm is resting',
  kimri: 'Green dates are forming',
  khalal: 'The dates are turning colour',
  rutab: 'Your harvest is waiting',
  tamr: 'Your harvest is waiting',
  harvested: 'This season is over',
}

export function phaseSub(p: PalmPhase, variety: string, months: string, farmer: string): string {
  switch (p) {
    case 'resting':
      return `${variety} ripens in ${months}. Until then the palm rests; ${farmer}’s first update of the season will wake it.`
    case 'kimri':
      return `Small, hard and green. ${variety} stays like this for a few weeks while the dates grow.`
    case 'khalal':
      return `Crunchy and coloured, not soft yet. Rutab is usually two or three weeks away.`
    case 'rutab':
      return `${farmer} says your ${variety} is fresh and ripe. 5 kg from your palm is kept for you: choose how to collect it.`
    case 'tamr':
      return `Your ${variety} is picked and dried into tamr, which keeps for months. 5 kg is kept for you: choose how to collect it.`
    case 'harvested':
      return `${farmer} has finished the ${variety} harvest. Your palm rests until next season, and you keep it.`
  }
}
