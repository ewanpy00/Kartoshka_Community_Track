/** Every piece of interface text, in English and Arabic. `{name}` marks a value filled in at render time. */
import { useApp } from './state'
import type { UiLang } from './data/types'

const S = {
  farms: { en: 'Farms', ar: 'المزارع' },
  forFarmers: { en: 'For farmers', ar: 'للمزارعين' },
  otherLang: { en: 'العربية', ar: 'English' },
  langEn: { en: 'English', ar: 'الإنجليزية' },
  langAr: { en: 'Arabic', ar: 'العربية' },
  today: { en: 'Today', ar: 'اليوم' },

  homeEyebrow: { en: 'Liwa · Al Dhafra', ar: 'ليوا · الظفرة' },
  homeTitle: { en: 'Meet the family behind your dates.', ar: 'تعرّف على العائلة اللي وراء تمرك.' },
  homeSub: {
    en: 'Tap the palm token at a Liwa Festival booth, follow the farm, and hear from the farmer when the dates are ripe, in your language.',
    ar: 'المس شعار النخلة في جناح مهرجان ليوا، تابع المزرعة، واسمع من المزارع نفسه لما يرطب التمر، بلغتك.',
  },
  homeCta: { en: 'Meet the farms', ar: 'تعرّف على المزارع' },
  howTitle: { en: 'How it works', ar: 'كيف تشتغل' },
  step1: { en: 'Tap at the booth', ar: 'المس الشعار في الجناح' },
  step1d: { en: 'The palm token opens the family’s page. There is no app to install.', ar: 'شعار النخلة يفتح صفحة العائلة. بدون أي تطبيق.' },
  step2: { en: 'Follow the family', ar: 'تابع العائلة' },
  step2d: { en: 'Read their story, walk through their grove and see what they grow.', ar: 'اقرأ قصتهم، تمشّى في مزرعتهم، وشوف شو يزرعون.' },
  step3: { en: 'Hear when it’s ripe', ar: 'اسمع لما يرطب' },
  step3d: { en: 'The farmer sends a voice note in Emirati Arabic. It reaches you in your language.', ar: 'المزارع يرسل فويس باللهجة الإماراتية، ويوصلك بلغتك.' },
  farmsTitle: { en: 'Farms in Al Dhafra', ar: 'مزارع الظفرة' },
  since: { en: 'since {year}', ar: 'منذ {year}' },
  generations: { en: 'generations', ar: 'أجيال' },
  palms: { en: 'palms', ar: 'نخلة' },
  varieties: { en: 'varieties', ar: 'أصناف' },
  sinceLabel: { en: 'on this land since', ar: 'على هالأرض منذ' },
  availableNow: { en: 'Available now', ar: 'متوفر الحين' },
  nextHarvest: { en: 'Next harvest: {variety} in {month}', ar: 'الحصاد الياي: {variety} في {month}' },

  welcomeToken: { en: 'Welcome from the Liwa Festival booth', ar: 'حياك من جناح مهرجان ليوا' },
  follow: { en: 'Follow the harvest', ar: 'تابع الحصاد' },
  following: { en: 'Following', ar: 'تتابعهم' },
  ask: { en: 'Ask {name}', ar: 'اسأل {name}' },
  latestFrom: { en: 'Latest from {name}', ar: 'آخر خبر من {name}' },
  showOriginal: { en: 'Show what {name} said', ar: 'اعرض كلام {name}' },
  hideOriginal: { en: 'Hide the original', ar: 'إخفاء الأصل' },
  saidIn: { en: 'Said in Emirati Arabic', ar: 'باللهجة الإماراتية' },
  notTranslated: { en: 'Translation appears when the translation server is on.', ar: 'تظهر الترجمة لما يشتغل خادم الترجمة.' },
  storyTitle: { en: 'The family story', ar: 'قصة العائلة' },
  groveTitle: { en: 'Walk through the grove', ar: 'تمشّى في المزرعة' },
  groveSub: { en: 'Palms light up when {name} says they’re ripe.', ar: 'النخل يضوي لما يقول {name} إنه رطب.' },
  groveBtn: { en: 'Enter the grove', ar: 'ادخل المزرعة' },
  groveHint: { en: 'Drag to look around · tap a palm', ar: 'اسحب عشان تتلفت · المس نخلة' },
  groveLoading: { en: 'Planting the palms…', ar: 'نزرع النخل…' },
  growTitle: { en: 'What they grow', ar: 'شو يزرعون' },
  season: { en: 'Season: {months}', ar: 'موسمه: {months}' },
  noNoteYet: { en: 'No note about it this season yet.', ar: 'ما في تحديث عنه هالموسم.' },
  closingTitle: { en: 'Don’t lose touch after the festival.', ar: 'لا تنقطع عنهم بعد المهرجان.' },
  closingSub: {
    en: 'Follow the farm and {name}’s next harvest note will reach you in {lang}.',
    ar: 'تابع المزرعة ويوصلك تحديث {name} الياي عن الحصاد باللغة {lang}.',
  },
  followingNote: { en: 'You’re following. {name}’s next note will reach you in {lang}.', ar: 'أنت تتابعهم. تحديث {name} الياي بيوصلك باللغة {lang}.' },
  unfollow: { en: 'Stop following', ar: 'إلغاء المتابعة' },
  followers: { en: '{n} people follow this farm', ar: '{n} شخص يتابعون المزرعة' },

  followTitle: { en: 'Follow the harvest', ar: 'تابع الحصاد' },
  followSub: { en: '{name} will tell you when the dates are ripe. No app, no account.', ar: '{name} بيعلمك لما يرطب التمر. بدون تطبيق وبدون حساب.' },
  phoneLabel: { en: 'WhatsApp number (optional)', ar: 'رقم الواتساب (اختياري)' },
  phoneHint: { en: 'Leave it empty to follow on this page only.', ar: 'خلّه فاضي إذا تبا تتابع من هالصفحة بس.' },
  readIn: { en: 'Read the notes in', ar: 'اقرأ التحديثات بـ' },
  followConfirm: { en: 'Follow', ar: 'تابع' },
  doneTitle: { en: 'You’re following {farm}', ar: 'أنت الحين تتابع {farm}' },
  doneSub: { en: 'Next fresh dates: {variety} in {month}. {name} will let you know.', ar: 'أول رطب: {variety} في {month}. و{name} بيعلمك.' },
  close: { en: 'Close', ar: 'إغلاق' },

  askTitle: { en: 'Ask {name}', ar: 'اسأل {name}' },
  askSub: { en: 'Write in your language. {name} reads it in Arabic.', ar: 'اكتب بلغتك، و{name} يقراها بالعربي.' },
  askPlaceholder: { en: 'Write your question…', ar: 'اكتب سؤالك…' },
  send: { en: 'Send', ar: 'إرسال' },
  youAsked: { en: 'You asked', ar: 'سؤالك' },
  reads: { en: '{name} reads', ar: '{name} يقرا' },
  translating: { en: 'Translating…', ar: 'نترجم…' },
  answerLabel: { en: 'Answer from {name}’s latest notes', ar: 'الجواب من آخر تحديثات {name}' },
  forwarded: { en: '{name} will reply on WhatsApp, and you’ll get the answer in {lang}.', ar: '{name} بيرد على الواتساب، ويوصلك الرد باللغة {lang}.' },
  askAgain: { en: 'Ask something else', ar: 'اسأل شي ثاني' },

  farmerEyebrow: { en: 'For farmers', ar: 'للمزارعين' },
  farmerTitle: { en: 'One voice note. Every follower hears it.', ar: 'فويس واحد، ويوصل لكل المتابعين.' },
  farmerSub: {
    en: 'Salem doesn’t install anything. He sends a WhatsApp voice note in his own words. Nakhlati picks out the variety, ripeness, quantity and timing, translates it, and sends it to everyone who follows his farm.',
    ar: 'سالم ما يحمّل أي شي. يرسل فويس على الواتساب بكلامه. ونخلتي تطلع منه الصنف والنضج والكمية والوقت، تترجمه، وترسله لكل اللي يتابعون مزرعته.',
  },
  fStep1: { en: 'Speak in your own dialect', ar: 'تكلم بلهجتك' },
  fStep2: { en: 'Nakhlati picks out what matters', ar: 'نخلتي تطلع المهم' },
  fStep3: { en: 'Followers read it in their language', ar: 'المتابعين يقرونه بلغتهم' },
  tryIt: { en: 'Try it: press the microphone and say which dates are ripe, or send the real voice note from Liwa.', ar: 'جرّب: اضغط المايك وقول شو الرطب الجاهز، أو أرسل الفويس الحقيقي من ليوا.' },
  seeFarmPage: { en: 'See Salem’s page', ar: 'شوف صفحة سالم' },
  waitingQuestions: { en: 'Questions from visitors: {n}', ar: 'أسئلة الزوار: {n}' },

  resetDemo: { en: 'Reset demo', ar: 'إعادة العرض' },
  footer: {
    en: 'Nakhlati · a Tatweer Hackathon prototype. Farms, families and notes are sample data.',
    ar: 'نخلتي · نموذج أولي لهاكاثون تطوير. المزارع والعائلات والتحديثات بيانات تجريبية.',
  },
} satisfies Record<string, { en: string; ar: string }>

export type StringKey = keyof typeof S

export function say(lang: UiLang, key: StringKey, vars: Record<string, string | number> = {}) {
  let s: string = S[key][lang === 'en' ? 'en' : 'ar']
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}

/** `const t = useT(); t('follow')` */
export function useT() {
  const lang = useApp((s) => s.lang)
  return (key: StringKey, vars?: Record<string, string | number>) => say(lang, key, vars)
}
