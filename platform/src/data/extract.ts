/**
 * Rule-based stand-in for the LLM extraction step.
 * It understands the short Emirati Arabic harvest updates used in the demo
 * (and similar text typed by hand), and the buyer's question intent.
 */
import type { Intent, Qty, Stage, Status, Summary, Timing, VarietyId } from './types'

const VARIETY_WORDS: [VarietyId, RegExp][] = [
  ['khenaizi', /خنيزي|khenaizi|khunaizi|ख़?नेज़ी/i],
  ['khalas', /خلاص|khalas|ख़?लास/i],
  ['barhi', /برحي|barhi|barhee|बरही/i],
  ['lulu', /لولو|lulu|लुलु/i],
  ['fard', /فرض|fard|फ़?र्द/i],
]

export function findVariety(text: string): VarietyId | undefined {
  for (const [id, re] of VARIETY_WORDS) if (re.test(text)) return id
  return undefined
}

export function extractSummary(text: string): Summary | undefined {
  const variety = findVariety(text)
  if (!variety) return undefined

  const turning = /يرطب|بيرطب|يستوي|بيستوي|بدا|بدأ/.test(text)

  let stage: Stage | undefined
  if (/خلال|بسر/.test(text)) stage = 'khalal'
  else if (/رطب/.test(text)) stage = turning ? 'khalal' : 'rutab'
  else if (/\bتمر\b|^تمر|\sتمر/.test(text)) stage = 'tamr'
  else if (/كمري/.test(text)) stage = 'kimri'

  let qty: Qty = 'unknown'
  if (/خلص|انتهى|ما بقى|خلصت/.test(text)) qty = 'sold_out'
  else if (/محدود|شوي|قليل/.test(text)) qty = 'limited'
  else if (/وايد|واجد|كثير|كتير/.test(text)) qty = 'plenty'

  let timing: Timing = 'unknown'
  if (/بعد [أا]سبوعين/.test(text)) timing = 'two_weeks'
  else if (/بعد [أا]سبوع|ال[أا]سبوع الياي/.test(text)) timing = 'next_week'
  else if (/باجر|بكرة/.test(text)) timing = 'tomorrow'
  else if (/الحين|اليوم/.test(text)) timing = 'now'
  else if (/هال[أا]سبوع|هذا ال[أا]سبوع/.test(text)) timing = 'this_week'

  let status: Status
  if (qty === 'sold_out') status = 'sold_out'
  else if (turning || timing === 'next_week' || timing === 'two_weeks' || stage === 'khalal' || stage === 'kimri')
    status = 'ripening'
  else status = 'ready'

  return { variety, stage, qty, timing, status }
}

export function detectIntent(text: string): Intent {
  const t = text.toLowerCase()
  if (/wholesale|bulk|جملة|थोक/.test(t)) return 'wholesale'
  if (/price|cost|how much|per kilo|aed|dirham|بكم|بكام|سعر|दाम|कीमत/.test(t)) return 'price'
  if (/pick ?up|collect|deliver|visit|أستلم|استلم|آجي|اجي|توصيل|लेने|ले सकता|डिलीवरी/.test(t)) return 'pickup'
  if (/ready|available|ripe|have|harvest|this week|جاهز|موجود|متوفر|عندك|رطب|तैयार|उपलब्ध|पक/.test(t)) return 'availability'
  if (findVariety(text)) return 'availability'
  return 'other'
}
