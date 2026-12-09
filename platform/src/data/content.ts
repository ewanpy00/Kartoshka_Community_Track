/**
 * Sample farms for the prototype. The families, their stories and the notes are
 * illustrative: a real farm fills the same fields from one short interview.
 */
import { extractSummary } from './extract'
import type { Farm, Note, T } from './types'

const FARM_IMG = '/img/date-farm.jpg'
const FESTIVAL_IMG = '/img/liwa-festival.jpg'

export const FARMS: Farm[] = [
  {
    id: 'oasis',
    family: { en: 'The Al Mansoori family', 'ar-AE': 'عائلة المنصوري' },
    farmName: { en: 'Oasis Farm', 'ar-AE': 'مزرعة الواحة' },
    farmer: { en: 'Salem Al Mansoori', 'ar-AE': 'سالم المنصوري' },
    short: { en: 'Salem', 'ar-AE': 'سالم' },
    place: { en: 'Liwa · Al Dhafra', 'ar-AE': 'ليوا · الظفرة' },
    founded: 1987,
    generations: 3,
    palms: 320,
    varieties: ['khenaizi', 'khalas', 'barhi', 'lulu', 'fard'],
    quote: {
      'ar-AE': 'النخلة مثل الولد، تبا لها صبر وعناية.',
      en: 'A palm is like a child: it needs patience and care.',
    },
    cover: FARM_IMG,
    coverFocus: '50% 60%',
    chapters: [
      {
        year: '1987',
        title: { en: 'A well and forty palms', 'ar-AE': 'بئر وأربعين نخلة' },
        text: {
          en: 'Salem’s father, Mohammed, dug a well at the edge of the Liwa dunes and planted forty Khenaizi offshoots from his brother’s farm.',
          'ar-AE': 'حفر محمد، أبو سالم، بئر على طرف رمال ليوا، وزرع أربعين فسيلة خنيزي من مزرعة أخوه.',
        },
        img: FARM_IMG,
        focus: '12% 70%',
        age: 1,
      },
      {
        year: '1998',
        title: { en: 'Salem takes over', 'ar-AE': 'سالم يستلم المزرعة' },
        text: {
          en: 'Salem added Khalas, Barhi and Lulu, and laid the first drip lines. The same water now feeds three times as many palms.',
          'ar-AE': 'زاد سالم الخلاص والبرحي واللولو، ومدّ أول خطوط ري بالتنقيط. نفس الماي صار يسقي ثلاث أضعاف النخل.',
        },
        img: FARM_IMG,
        focus: '88% 35%',
        age: 0.65,
      },
      {
        year: '2024',
        title: { en: 'A first booth at Liwa Festival', 'ar-AE': 'أول جناح في مهرجان ليوا' },
        text: {
          en: 'Visitors tasted the rutab and kept asking the same thing: how can we buy from you in summer? Nobody had an answer yet.',
          'ar-AE': 'ذاقوا الزوار الرطب وكلهم سألوا نفس السؤال: كيف نشتري منكم في الصيف؟ وما كان عند حد جواب.',
        },
        img: FESTIVAL_IMG,
        focus: '50% 75%',
        age: 0.3,
      },
      {
        year: 'Today',
        title: { en: 'Three generations on the same land', 'ar-AE': 'ثلاث أجيال على نفس الأرض' },
        text: {
          en: 'Salem still walks the grove every morning. His son Hamdan connected the farm to Nakhlati: when the dates ripen, Salem sends one voice note and every follower hears it.',
          'ar-AE': 'سالم لين اليوم يمشي بين النخل كل صبح. وولده حمدان ربط المزرعة بنخلتي: لما يرطب التمر، يرسل سالم فويس واحد ويوصل لكل المتابعين.',
        },
        img: FARM_IMG,
        focus: '50% 45%',
        age: 0,
      },
    ],
  },
  {
    id: 'hamim',
    family: { en: 'The Al Hameli family', 'ar-AE': 'عائلة الحاملي' },
    farmName: { en: 'Hamim Palms', 'ar-AE': 'نخيل حميم' },
    farmer: { en: 'Aisha Al Hameli', 'ar-AE': 'عائشة الحاملي' },
    short: { en: 'Aisha', 'ar-AE': 'عائشة' },
    place: { en: 'Hamim · Al Dhafra', 'ar-AE': 'حميم · الظفرة' },
    founded: 2003,
    generations: 2,
    palms: 140,
    varieties: ['khalas', 'barhi', 'fard'],
    quote: {
      'ar-AE': 'الخلاص يبا شمس الصيف وصبر الشتا.',
      en: 'Khalas needs the summer sun and the patience of winter.',
    },
    cover: FARM_IMG,
    coverFocus: '92% 18%',
    chapters: [
      {
        year: '2003',
        title: { en: 'A gift from her father', 'ar-AE': 'هدية من أبوها' },
        text: {
          en: 'Aisha’s father gave her a plot near Hamim. She planted Khalas, the variety her mother loved most.',
          'ar-AE': 'عطاها أبوها أرض قريب من حميم، وزرعت فيها الخلاص، الصنف اللي كانت تحبه أمها.',
        },
        img: FARM_IMG,
        focus: '95% 80%',
        age: 0.8,
      },
      {
        year: 'Today',
        title: { en: 'Mother and daughter', 'ar-AE': 'الأم وبنتها' },
        text: {
          en: 'Aisha’s daughter Mariam packs the boxes. Aisha still decides, palm by palm, when the Barhi is ready.',
          'ar-AE': 'بنتها مريم تجهّز الصناديق، وعائشة لين اليوم تقرر، نخلة نخلة، متى البرحي جاهز.',
        },
        img: FARM_IMG,
        focus: '70% 40%',
        age: 0,
      },
    ],
  },
  {
    id: 'mezairaa',
    family: { en: 'The Al Qubaisi family', 'ar-AE': 'عائلة القبيسي' },
    farmName: { en: 'Mezaira’a Date Garden', 'ar-AE': 'بستان مزيرعة' },
    farmer: { en: 'Khalfan Al Qubaisi', 'ar-AE': 'خلفان القبيسي' },
    short: { en: 'Khalfan', 'ar-AE': 'خلفان' },
    place: { en: 'Mezaira’a · Liwa', 'ar-AE': 'مزيرعة · ليوا' },
    founded: 1995,
    generations: 2,
    palms: 90,
    varieties: ['khenaizi', 'lulu', 'khalas'],
    quote: {
      'ar-AE': 'اللي يزرع نخلة، يزرع لعياله.',
      en: 'Whoever plants a palm plants it for his children.',
    },
    cover: FARM_IMG,
    coverFocus: '8% 85%',
    chapters: [
      {
        year: '1995',
        title: { en: 'A garden by the road', 'ar-AE': 'بستان على الشارع' },
        text: {
          en: 'Khalfan planted his first palms beside the Mezaira’a road, so travellers could stop for coffee and dates.',
          'ar-AE': 'زرع خلفان أول نخله جنب شارع مزيرعة، عشان المسافرين يوقفون يتقهوون وياكلون رطب.',
        },
        img: FARM_IMG,
        focus: '5% 30%',
        age: 0.85,
      },
      {
        year: 'Today',
        title: { en: 'Still a place to stop', 'ar-AE': 'لين اليوم محطة للناس' },
        text: {
          en: 'His sons run the garden now. The coffee is still free for anyone who stops by.',
          'ar-AE': 'عياله اليوم يديرون البستان، والقهوة لين الحين ببلاش لأي حد يمر.',
        },
        img: FARM_IMG,
        focus: '30% 55%',
        age: 0,
      },
    ],
  },
]

/** People who followed each farm before this browser did (from last season). */
export const BASE_FOLLOWERS: Record<string, number> = { oasis: 46, hamim: 21, mezairaa: 9 }

export const farmById = (id: string) => FARMS.find((f) => f.id === id)

const at = (iso: string) => new Date(iso + '+04:00').getTime()

function note(id: string, farmId: string, iso: string, t: T, seconds?: number): Note {
  const original = t['ar-AE']!
  return {
    id,
    farmId,
    ts: at(iso),
    original,
    translations: t,
    audio: seconds ? { seconds } : undefined,
    summary: extractSummary(original),
  }
}

export const SEED_NOTES: Note[] = [
  note('n1', 'oasis', '2026-06-28T07:10:00', { 'ar-AE': 'الخنيزي رطب هالأسبوع وايد.', en: 'The Khenaizi is ripe this week, plenty of it.' }, 6),
  note('n2', 'oasis', '2026-07-14T07:50:00', { 'ar-AE': 'البرحي رطب هالأسبوع وايد، حياكم.', en: 'The Barhi is ripe this week and there is plenty. You’re welcome to come by.' }, 4),
  note('n3', 'oasis', '2026-07-29T06:40:00', { 'ar-AE': 'الخلاص جاهز الحين، الكمية محدودة.', en: 'The Khalas is ready now, limited quantity.' }, 5),
  note('n4', 'oasis', '2026-11-02T09:15:00', { 'ar-AE': 'عندنا تمر خلاص من الموسم، وايد.', en: 'We have Khalas tamr from this season, plenty of it.' }, 4),
  note('n5', 'oasis', '2026-12-08T16:00:00', { 'ar-AE': 'حياكم في مهرجان ليوا! زورونا في الجناح وذوقوا التمر.', en: 'Welcome to Liwa Festival! Visit our booth and taste the dates.' }, 6),
  note('n6', 'hamim', '2026-07-12T18:15:00', { 'ar-AE': 'البرحي رطب هالأسبوع، الكمية محدودة.', en: 'The Barhi is ripe this week, limited quantity.' }, 4),
  note('n7', 'hamim', '2026-11-15T10:30:00', { 'ar-AE': 'عندنا تمر فرض، الكمية محدودة.', en: 'We have Fard tamr, limited quantity.' }, 3),
  note('n8', 'mezairaa', '2026-07-13T06:30:00', { 'ar-AE': 'الخنيزي رطب الحين وايد.', en: 'The Khenaizi is ripe now, plenty of it.' }, 3),
]

/** The one real recording in the prototype: an older speaker from Al Dhafra. */
export const SAMPLE_VOICE: { audio: { src: string; seconds: number }; t: T } = {
  audio: { src: '/audio/elderly.wav', seconds: 19 },
  t: {
    'ar-AE': 'عندي رطب خنيزي هالأسبوع، والكمية محدودة.',
    en: 'I have Khenaizi rutab this week, and the quantity is limited.',
  },
}

/** Ready-made questions on the farm page. The Arabic is what the farmer reads. */
export const SUGGESTED_QUESTIONS: T[] = [
  { en: 'What’s ready now?', 'ar-AE': 'شو الجاهز الحين؟' },
  { en: 'When will the Khenaizi be ripe?', 'ar-AE': 'متى بيرطب الخنيزي؟' },
  { en: 'Do you deliver to Abu Dhabi?', 'ar-AE': 'توصلون لأبوظبي؟' },
]
