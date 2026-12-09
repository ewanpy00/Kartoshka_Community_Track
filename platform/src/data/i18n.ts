import type { Lang, Qty, Stage, Status, Summary, T, Timing, VarietyId } from './types'

const FALLBACK: Record<Lang, Lang[]> = {
  en: ['en'],
  'ar-AE': ['ar-AE', 'ar-EG', 'en'],
  'ar-EG': ['ar-EG', 'ar-AE', 'en'],
  hi: ['hi', 'en'],
}

export function tr(t: T, lang: Lang): string {
  for (const l of FALLBACK[lang]) {
    const v = t[l]
    if (v) return v
  }
  return Object.values(t)[0] ?? ''
}

export const isArabic = (lang: Lang) => lang.startsWith('ar')
export const dirOf = (lang: Lang) => (isArabic(lang) ? 'rtl' : 'ltr')

export const LANG_NAME: Record<Lang, string> = {
  en: 'English',
  'ar-AE': 'Emirati Arabic',
  'ar-EG': 'Egyptian Arabic',
  hi: 'Hindi',
}

export const VARIETY: Record<VarietyId, T> = {
  khenaizi: { en: 'Khenaizi', 'ar-AE': 'خنيزي', 'ar-EG': 'خنيزي', hi: 'ख़नेज़ी' },
  khalas: { en: 'Khalas', 'ar-AE': 'خلاص', 'ar-EG': 'خلاص', hi: 'ख़लास' },
  barhi: { en: 'Barhi', 'ar-AE': 'برحي', 'ar-EG': 'برحي', hi: 'बरही' },
  lulu: { en: 'Lulu', 'ar-AE': 'لولو', 'ar-EG': 'لولو', hi: 'लुलु' },
  fard: { en: 'Fard', 'ar-AE': 'فرض', 'ar-EG': 'فرض', hi: 'फ़र्द' },
}

export const VARIETY_INFO: Record<VarietyId, { taste: T; months: number[]; color: string }> = {
  khenaizi: { taste: { en: 'Dark red, soft, caramel sweetness', 'ar-AE': 'أحمر غامق، طري، حلاوة الكراميل' }, months: [6, 7], color: '#9c3b1e' },
  khalas: { taste: { en: 'Golden and buttery, the Emirates’ favourite', 'ar-AE': 'ذهبي وطري، المفضل في الإمارات' }, months: [7, 8], color: '#c58b2a' },
  barhi: { taste: { en: 'Crunchy yellow khalal that melts as rutab', 'ar-AE': 'خلال أصفر مقرمش، يذوب لما يرطب' }, months: [7], color: '#e0b324' },
  lulu: { taste: { en: 'Small, round, honey-like', 'ar-AE': 'صغير ومدوّر، طعمه مثل العسل' }, months: [7, 8], color: '#8a5a2b' },
  fard: { taste: { en: 'Dark and firm, keeps well as tamr', 'ar-AE': 'غامق وقاسي، يتخزن زين تمر' }, months: [8, 9], color: '#4e2c18' },
}

export const STAGE: Record<Stage, T> = {
  kimri: { en: 'kimri (green)', 'ar-AE': 'كمري', 'ar-EG': 'كمري', hi: 'किमरी (कच्चा)' },
  khalal: { en: 'khalal (crunchy)', 'ar-AE': 'خلال', 'ar-EG': 'خلال', hi: 'ख़लाल (कुरकुरा)' },
  rutab: { en: 'rutab (fresh ripe)', 'ar-AE': 'رطب', 'ar-EG': 'رطب', hi: 'रुतब (ताज़ा पका)' },
  tamr: { en: 'tamr (dried)', 'ar-AE': 'تمر', 'ar-EG': 'تمر', hi: 'तमर (सूखा)' },
}

export const QTY: Record<Qty, T> = {
  limited: { en: 'limited quantity', 'ar-AE': 'الكمية محدودة', 'ar-EG': 'الكمية محدودة', hi: 'मात्रा सीमित' },
  plenty: { en: 'plenty', 'ar-AE': 'وايد', 'ar-EG': 'كتير', hi: 'भरपूर' },
  sold_out: { en: 'sold out', 'ar-AE': 'خلص', 'ar-EG': 'خلص', hi: 'ख़त्म' },
  unknown: { en: 'quantity not stated', 'ar-AE': 'الكمية مب محددة', 'ar-EG': 'الكمية مش محددة', hi: 'मात्रा नहीं बताई' },
}

export const TIMING: Record<Timing, T> = {
  now: { en: 'now', 'ar-AE': 'الحين', 'ar-EG': 'دلوقتي', hi: 'अभी' },
  tomorrow: { en: 'tomorrow', 'ar-AE': 'باجر', 'ar-EG': 'بكرة', hi: 'कल' },
  this_week: { en: 'this week', 'ar-AE': 'هالأسبوع', 'ar-EG': 'الأسبوع ده', hi: 'इस हफ़्ते' },
  next_week: { en: 'next week', 'ar-AE': 'الأسبوع الياي', 'ar-EG': 'الأسبوع الجاي', hi: 'अगले हफ़्ते' },
  two_weeks: { en: 'in two weeks', 'ar-AE': 'بعد أسبوعين', 'ar-EG': 'كمان أسبوعين', hi: 'दो हफ़्ते में' },
  unknown: { en: 'timing not stated', 'ar-AE': '', 'ar-EG': '', hi: '' },
}

export const STATUS: Record<Status, T> = {
  ready: { en: 'Ready', 'ar-AE': 'جاهز', 'ar-EG': 'جاهز', hi: 'तैयार' },
  ripening: { en: 'Ripening', 'ar-AE': 'يستوي', 'ar-EG': 'بيستوي', hi: 'पक रहा है' },
  sold_out: { en: 'Sold out', 'ar-AE': 'خلص', 'ar-EG': 'خلص', hi: 'ख़त्म' },
  off_season: { en: 'Off season', 'ar-AE': 'مب موسمه', 'ar-EG': 'مش موسمه', hi: 'मौसम नहीं' },
}

const LANGS: Lang[] = ['en', 'ar-AE', 'ar-EG', 'hi']
/** Build a T by running a per-language function. */
export const all = (fn: (l: Lang) => string): T => Object.fromEntries(LANGS.map((l) => [l, fn(l)])) as T

/** One sentence describing a harvest summary, in the reader's language. */
export function summarySentence(s: Summary, lang: Lang): string {
  const v = tr(VARIETY[s.variety], lang)
  const st = s.stage ? ` (${tr(STAGE[s.stage], lang).split(' (')[0]})` : ''
  const tm = s.timing === 'unknown' ? '' : tr(TIMING[s.timing], lang)
  const q = s.qty === 'unknown' ? '' : tr(QTY[s.qty], lang)
  if (s.status === 'sold_out') {
    return { en: `${v} is sold out for this season.`, 'ar-AE': `${v} خلص هالموسم.`, 'ar-EG': `${v} خلص الموسم ده.`, hi: `इस मौसम का ${v} ख़त्म हो गया है।` }[lang]
  }
  if (s.status === 'ready') {
    return {
      en: `${v}${st} is available${tm ? ' ' + tm : ''}${q ? ', ' + q : ''}.`,
      'ar-AE': `${v}${st} متوفر${tm ? ' ' + tm : ''}${q ? '، ' + q : ''}.`,
      'ar-EG': `${v}${st} موجود${tm ? ' ' + tm : ''}${q ? '، ' + q : ''}.`,
      hi: `${v}${st} ${tm ? tm + ' ' : ''}उपलब्ध है${q ? ', ' + q : ''}।`,
    }[lang]
  }
  return {
    en: `${v}${st} is still ripening${tm ? ', expected ' + tm : ''}${q ? ' — ' + q : ''}.`,
    'ar-AE': `${v}${st} بعده يستوي${tm ? '، متوقع ' + tm : ''}${q ? ' — ' + q : ''}.`,
    'ar-EG': `${v}${st} لسه بيستوي${tm ? '، متوقع ' + tm : ''}${q ? ' — ' + q : ''}.`,
    hi: `${v}${st} अभी पक रहा है${tm ? ', ' + tm + ' तक' : ''}${q ? ' — ' + q : ''}।`,
  }[lang]
}

export function fmtDate(ts: number, lang: Lang = 'en', withYear = false) {
  return new Intl.DateTimeFormat(lang.startsWith('ar') ? 'ar-AE' : lang, {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(ts)
}

/** "Jun–Jul" for a variety's usual season. */
export function fmtSeason(months: number[], lang: Lang) {
  const f = new Intl.DateTimeFormat(lang.startsWith('ar') ? 'ar-AE' : lang, { month: 'short' })
  const name = (m: number) => f.format(new Date(2026, m - 1, 15))
  const a = name(months[0])
  const b = name(months[months.length - 1])
  return a === b ? a : `${a}–${b}`
}
export function fmtTime(ts: number) {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(ts)
}
export function fmtDateTime(ts: number) {
  return new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ts)
}
