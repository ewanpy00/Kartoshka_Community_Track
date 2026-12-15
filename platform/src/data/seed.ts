import { extractSummary } from './extract'
import type {
  Buyer,
  BuyerUi,
  Conversation,
  Farm,
  Follow,
  HarvestUpdate,
  LogEntry,
  Message,
  Order,
  Review,
  Status,
  T,
  WaItem,
} from './types'

/** Demo "today": harvest season in Liwa. */
export const DEMO_NOW = new Date('2026-07-14T09:30:00+04:00').getTime()
const d = (iso: string) => new Date(iso + '+04:00').getTime()

export const FARMS: Farm[] = [
  {
    id: 'oasis',
    name: 'Oasis Farm',
    nameAr: 'مزرعة الواحة',
    farmer: 'Salem Al Mansoori',
    farmerAr: 'سالم',
    area: 'Liwa · Al Dhafra',
    founded: 1987,
    verified: true,
    badges: ['Verified farm', 'Liwa Festival 2024', 'Liwa Festival 2025'],
    varieties: ['khenaizi', 'khalas', 'barhi', 'lulu', 'fard'],
    responseTime: '~2 h',
    seasons: 3,
    ordersFulfilled: 42,
    palms: 240,
  },
  {
    id: 'hamim',
    name: 'Hamim Palms',
    nameAr: 'نخيل حميم',
    farmer: 'Aisha Al Hameli',
    farmerAr: 'عائشة',
    area: 'Hamim · Al Dhafra',
    founded: 2003,
    verified: true,
    badges: ['Verified farm', 'Liwa Festival 2025'],
    varieties: ['khalas', 'barhi', 'fard'],
    responseTime: '~5 h',
    seasons: 2,
    ordersFulfilled: 17,
    palms: 130,
  },
  {
    id: 'mezairaa',
    name: 'Mezaira’a Date Garden',
    nameAr: 'بستان مزيرعة',
    farmer: 'Khalfan Al Qubaisi',
    farmerAr: 'خلفان',
    area: 'Mezaira’a · Liwa',
    founded: 1995,
    verified: false,
    badges: ['Liwa Festival 2025'],
    varieties: ['khenaizi', 'lulu', 'khalas'],
    responseTime: '~1 day',
    seasons: 1,
    ordersFulfilled: 6,
    palms: 85,
  },
]

export const BUYERS: Buyer[] = [
  { id: 'anna', name: 'Anna', city: 'Dubai', lang: 'en', langLabel: 'EN', waAlerts: false },
  { id: 'omar', name: 'Omar', city: 'Abu Dhabi', lang: 'ar-EG', langLabel: 'عربي مصري', waAlerts: true },
  { id: 'ravi', name: 'Ravi', city: 'Al Ain', lang: 'hi', langLabel: 'हिन्दी', waAlerts: false },
]

function upd(
  id: string,
  farmId: string,
  ts: number,
  kind: 'harvest' | 'diary',
  t: T,
  audioSeconds?: number,
): HarvestUpdate {
  const original = t['ar-AE']!
  return {
    id,
    farmId,
    ts,
    kind,
    original,
    originalLang: 'ar-AE',
    translations: t,
    audio: audioSeconds ? { seconds: audioSeconds } : undefined,
    summary: kind === 'harvest' ? extractSummary(original) : undefined,
  }
}

export const UPDATES: HarvestUpdate[] = [
  upd('h1', 'oasis', d('2025-07-08T07:10:00'), 'harvest', {
    'ar-AE': 'الخنيزي رطب هالأسبوع وايد.',
    en: 'The Khenaizi is ripe this week, plenty of it.',
    'ar-EG': 'الخنيزي رطب الأسبوع ده، وكتير.',
    hi: 'इस हफ़्ते ख़नेज़ी पका हुआ है, भरपूर।',
  }, 6),
  upd('h2', 'oasis', d('2025-07-29T06:40:00'), 'harvest', {
    'ar-AE': 'الخلاص جاهز الحين، الكمية محدودة.',
    en: 'The Khalas is ready now, limited quantity.',
    'ar-EG': 'الخلاص جاهز دلوقتي، والكمية محدودة.',
    hi: 'ख़लास अभी तैयार है, मात्रा सीमित।',
  }, 5),
  upd('h3', 'oasis', d('2025-12-18T16:00:00'), 'diary', {
    'ar-AE': 'حياكم في مهرجان ليوا! زورونا في الجناح وجربوا الرطب.',
    en: 'Welcome to Liwa Festival! Visit our booth and taste the dates.',
    'ar-EG': 'أهلاً بيكم في مهرجان ليوا! زورونا في الجناح ودوقوا البلح.',
    hi: 'लिवा फ़ेस्टिवल में स्वागत है! हमारे स्टॉल पर आइए और खजूर चखिए।',
  }),
  upd('h4', 'oasis', d('2026-03-10T08:20:00'), 'diary', {
    'ar-AE': 'خلصنا التنبيت هالأسبوع، والموسم باين زين.',
    en: 'We finished pollinating the palms this week; the season looks good.',
    'ar-EG': 'خلصنا التلقيح الأسبوع ده، والموسم باين كويس.',
    hi: 'इस हफ़्ते परागण पूरा हुआ; मौसम अच्छा लग रहा है।',
  }, 8),
  upd('h5', 'oasis', d('2026-07-07T06:50:00'), 'harvest', {
    'ar-AE': 'الخنيزي بعده خلال، بعد أسبوع بيرطب.',
    en: 'The Khenaizi is still khalal; it will turn rutab in a week.',
    'ar-EG': 'الخنيزي لسه خلال، كمان أسبوع هيرطّب.',
    hi: 'ख़नेज़ी अभी ख़लाल है, एक हफ़्ते में रुतब बनेगा।',
  }, 5),
  upd('h6', 'oasis', d('2026-07-14T07:50:00'), 'harvest', {
    'ar-AE': 'البرحي رطب هالأسبوع وايد، حياكم.',
    en: 'The Barhi is ripe this week and there is plenty — you’re welcome.',
    'ar-EG': 'البرحي رطب الأسبوع ده وكتير، أهلاً بيكم.',
    hi: 'इस हफ़्ते बरही पका हुआ और भरपूर है — स्वागत है।',
  }, 4),
  upd('h7', 'hamim', d('2026-07-12T18:15:00'), 'harvest', {
    'ar-AE': 'البرحي رطب هالأسبوع، الكمية محدودة.',
    en: 'Barhi is ripe this week, limited quantity.',
    'ar-EG': 'البرحي رطب الأسبوع ده، والكمية محدودة.',
    hi: 'इस हफ़्ते बरही पका है, मात्रा सीमित।',
  }, 4),
  upd('h8', 'hamim', d('2026-07-09T17:30:00'), 'harvest', {
    'ar-AE': 'الخلاص بعده خلال، بعد أسبوعين إن شاء الله.',
    en: 'The Khalas is still khalal — in two weeks, God willing.',
    'ar-EG': 'الخلاص لسه خلال، كمان أسبوعين إن شاء الله.',
    hi: 'ख़लास अभी ख़लाल है — इंशाअल्लाह दो हफ़्ते में।',
  }, 5),
  upd('h9', 'mezairaa', d('2026-07-13T06:30:00'), 'harvest', {
    'ar-AE': 'الخنيزي رطب الحين وايد.',
    en: 'The Khenaizi is ripe now, plenty of it.',
    'ar-EG': 'الخنيزي رطب دلوقتي، وكتير.',
    hi: 'ख़नेज़ी अभी पका हुआ है, भरपूर।',
  }, 3),
]

// Farm-page extras: a pinned news post, an offer, photos, reactions and comments.
UPDATES.push(
  {
    ...upd('p1', 'oasis', d('2026-07-12T17:00:00'), 'diary', {
      'ar-AE': 'حياكم يوم السبت: المزرعة مفتوحة للزوار من الساعة سبع لين عشر الصبح.',
      en: 'Come by on Saturday: the farm is open to visitors from 7 to 10 in the morning.',
      'ar-EG': 'أهلاً بيكم يوم السبت: المزرعة مفتوحة للزوار من سبعة لعشرة الصبح.',
      hi: 'शनिवार को आइए: फ़ार्म सुबह 7 से 10 बजे तक मेहमानों के लिए खुला है।',
    }),
    kind: 'news',
    pinned: true,
    photo: '/img/date-farm.jpg',
    views: 214,
    reactions: { '🌴': ['omar', 'ravi'], '❤️': ['omar'] },
  },
  {
    ...upd('p2', 'oasis', d('2026-07-10T20:30:00'), 'diary', {
      'ar-AE': 'صندوق رطب للعيد، خمسة كيلو خنيزي وبرحي، بالحجز المسبق.',
      en: 'Eid rutab box: five kilos of Khenaizi and Barhi, by pre-order.',
      'ar-EG': 'صندوق رطب للعيد، خمسة كيلو خنيزي وبرحي، بالحجز المسبق.',
      hi: 'ईद रुतब बॉक्स: पाँच किलो ख़नेज़ी और बरही, प्री-ऑर्डर पर।',
    }),
    kind: 'offer',
    views: 138,
    reactions: { '❤️': ['ravi'] },
  },
)
for (const u of UPDATES) {
  u.views ??= 40 + ((u.id.charCodeAt(1) * 37) % 160)
  u.reactions ??= {}
}
const barhi = UPDATES.find((u) => u.id === 'h6')!
barhi.photo = '/img/date-farm.jpg'
barhi.reactions = { '🌴': ['omar'], '❤️': ['ravi', 'omar'], '🙏': [] }
barhi.comments = [
  {
    id: 'cm1',
    authorId: 'omar',
    authorName: 'Omar',
    lang: 'ar-EG',
    ts: d('2026-07-14T08:20:00'),
    original: 'البرحي ده تحفة! هاجي السبت.',
    translations: { 'ar-EG': 'البرحي ده تحفة! هاجي السبت.', en: 'This Barhi is amazing! I’ll come on Saturday.', 'ar-AE': 'هالبرحي روعة! بيي يوم السبت.', hi: 'यह बरही कमाल का है! मैं शनिवार को आऊँगा।' },
  },
  {
    id: 'cm2',
    authorId: 'ravi',
    authorName: 'Ravi',
    lang: 'hi',
    ts: d('2026-07-14T09:05:00'),
    original: 'क्या आप बरही दुबई भेज सकते हैं?',
    translations: { hi: 'क्या आप बरही दुबई भेज सकते हैं?', en: 'Can you send Barhi to Dubai?', 'ar-AE': 'تقدر ترسل برحي لدبي؟', 'ar-EG': 'ممكن تبعت برحي لدبي؟' },
  },
]

/** Latest status per farm × variety, derived from the newest update. */
export function initialStatus(): Record<string, { status: Status; updateId?: string }> {
  const out: Record<string, { status: Status; updateId?: string }> = {}
  for (const f of FARMS) for (const v of f.varieties) out[`${f.id}:${v}`] = { status: 'off_season' }
  // ripening by season even without an update
  for (const f of FARMS)
    for (const v of f.varieties) if (v === 'khalas' || v === 'lulu') out[`${f.id}:${v}`] = { status: 'ripening' }
  const sorted = [...UPDATES].sort((a, b) => a.ts - b.ts)
  for (const u of sorted) {
    if (!u.summary || u.ts < d('2026-01-01T00:00:00')) continue
    out[`${u.farmId}:${u.summary.variety}`] = { status: u.summary.status, updateId: u.id }
  }
  return out
}

export const FOLLOWS: Follow[] = [
  { buyerId: 'omar', farmId: 'oasis', source: 'nfc', since: d('2025-12-19T19:05:00'), alerts: ['khenaizi'] },
  { buyerId: 'omar', farmId: 'hamim', source: 'search', since: d('2026-06-30T12:00:00'), alerts: [] },
  { buyerId: 'ravi', farmId: 'oasis', source: 'search', since: d('2026-02-02T10:00:00'), alerts: ['khalas', 'lulu'] },
]

export const CONVERSATIONS: Conversation[] = [{ id: 'c_omar_oasis', farmId: 'oasis', buyerId: 'omar' }]

export const MESSAGES: Message[] = [
  {
    id: 'm1',
    convId: 'c_omar_oasis',
    sender: 'buyer',
    ts: d('2025-12-20T10:12:00'),
    original: 'هتبيع خنيزي الصيف ده؟ عايز أحجز بدري.',
    originalLang: 'ar-EG',
    translations: {
      'ar-EG': 'هتبيع خنيزي الصيف ده؟ عايز أحجز بدري.',
      'ar-AE': 'بتبيع خنيزي هالصيف؟ أبا أحجز من وقت.',
      en: 'Will you sell Khenaizi this summer? I’d like to reserve early.',
    },
    channel: 'app',
  },
  {
    id: 'm2',
    convId: 'c_omar_oasis',
    sender: 'farmer',
    ts: d('2025-12-20T13:40:00'),
    original: 'إن شاء الله في يوليو، بعلمك أول ما يرطب.',
    originalLang: 'ar-AE',
    translations: {
      'ar-AE': 'إن شاء الله في يوليو، بعلمك أول ما يرطب.',
      'ar-EG': 'إن شاء الله في يوليو، هقولك أول ما يرطّب.',
      en: 'God willing, in July. I’ll let you know as soon as it ripens.',
    },
    audio: { seconds: 4 },
    channel: 'whatsapp',
  },
]

export const ORDERS: Order[] = []

export const REVIEWS: Review[] = [
  {
    id: 'rv1',
    farmId: 'oasis',
    buyerName: 'Fatima K.',
    rating: 5,
    lang: 'en',
    ts: d('2025-07-20T12:00:00'),
    text: { en: 'The rutab was exactly as described — limited, but perfect.' },
  },
  {
    id: 'rv2',
    farmId: 'oasis',
    buyerName: 'محمد',
    rating: 5,
    lang: 'ar-AE',
    ts: d('2025-08-03T12:00:00'),
    text: { 'ar-AE': 'رطب طازج والمزارع محترم وايد.', en: 'Fresh rutab, and the farmer is very respectful.' },
  },
  {
    id: 'rv3',
    farmId: 'oasis',
    buyerName: 'Priya S.',
    rating: 4,
    lang: 'en',
    ts: d('2025-08-10T12:00:00'),
    text: { en: 'Great Khalas and an easy pickup. Wish they delivered to Dubai.' },
  },
  {
    id: 'rv4',
    farmId: 'hamim',
    buyerName: 'Saeed',
    rating: 5,
    lang: 'ar-AE',
    ts: d('2025-07-25T12:00:00'),
    text: { 'ar-AE': 'أحلى برحي ذقته.', en: 'The best Barhi I have tasted.' },
  },
]

export const WA: WaItem[] = [
  {
    id: 'w1',
    ts: d('2025-12-15T09:00:00'),
    dir: 'in',
    text: 'هلا سالم 👋 أنا مساعد نخلتي. أرسل لي فويس عن الحصاد، وأنا أبلغ المتابعين وأترجم أسئلتهم لك.',
    hint: 'Hi Salem, I’m the Nakhlati assistant. Send me a voice note about the harvest, I’ll notify followers and translate their questions for you.',
  },
  {
    id: 'w2',
    ts: d('2026-07-07T06:50:00'),
    dir: 'out',
    text: 'الخنيزي بعده خلال، بعد أسبوع بيرطب.',
    audio: { seconds: 5 },
  },
  {
    id: 'w3',
    ts: d('2026-07-07T06:51:00'),
    dir: 'in',
    text: '✅ وصل التحديث: خنيزي · خلال · الأسبوع الياي. أرسلته لـ 2 متابعين.',
  },
  {
    id: 'w4',
    ts: d('2026-07-14T07:50:00'),
    dir: 'out',
    text: 'البرحي رطب هالأسبوع وايد، حياكم.',
    audio: { seconds: 4 },
  },
  {
    id: 'w5',
    ts: d('2026-07-14T07:51:00'),
    dir: 'in',
    text: '✅ وصل التحديث: برحي · رطب · وايد · هالأسبوع. أرسلته لـ 2 متابعين.',
  },
]

export const WA_LAST_INBOUND = d('2026-07-14T07:50:00')

export const LOG: LogEntry[] = [
  { id: 'l0', ts: DEMO_NOW, kind: 'store', text: 'Demo loaded: 3 farms, 3 buyers, 9 harvest updates.' },
]

export const UI: Record<string, BuyerUi> = {
  anna: { onboarded: false, screen: 'home', farmId: 'oasis', farmTab: 'overview' },
  omar: { onboarded: true, screen: 'feed', farmId: 'oasis', farmTab: 'overview' },
  ravi: { onboarded: true, screen: 'feed', farmId: 'oasis', farmTab: 'overview' },
}
