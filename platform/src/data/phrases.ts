/**
 * Demo phrasebook. In the real product these translations come from an LLM
 * with the date glossary; here they are fixed so the demo works offline.
 */
import type { Audio, Intent, T, VarietyId } from './types'

export interface BuyerQuestion {
  id: string
  intent: Intent
  variety?: VarietyId
  t: T
}

export const BUYER_QUESTIONS: BuyerQuestion[] = [
  {
    id: 'q_whats_ready',
    intent: 'availability',
    t: {
      en: 'Which dates are ready this week?',
      'ar-EG': 'إيه البلح الجاهز الأسبوع ده؟',
      'ar-AE': 'شو الرطب الجاهز هالأسبوع؟',
      hi: 'इस हफ़्ते कौन-से खजूर तैयार हैं?',
    },
  },
  {
    id: 'q_ready_khenaizi',
    intent: 'availability',
    variety: 'khenaizi',
    t: {
      en: 'Is the Khenaizi ready?',
      'ar-EG': 'الخنيزي جاهز ولا لسه؟',
      'ar-AE': 'الخنيزي جاهز ولا بعده؟',
      hi: 'क्या ख़नेज़ी तैयार है?',
    },
  },
  {
    id: 'q_khalas',
    intent: 'availability',
    variety: 'khalas',
    t: {
      en: 'When will the Khalas be ready?',
      'ar-EG': 'الخلاص هيجهز إمتى؟',
      'ar-AE': 'الخلاص متى بيكون جاهز؟',
      hi: 'ख़लास कब तैयार होगा?',
    },
  },
  {
    id: 'q_price',
    intent: 'price',
    t: {
      en: 'How much per kilo?',
      'ar-EG': 'الكيلو بكام؟',
      'ar-AE': 'بكم الكيلو؟',
      hi: 'एक किलो का दाम क्या है?',
    },
  },
  {
    id: 'q_pickup',
    intent: 'pickup',
    t: {
      en: 'Can I pick up on Saturday morning?',
      'ar-EG': 'ينفع آجي أستلم السبت الصبح؟',
      'ar-AE': 'أقدر أستلم يوم السبت الصبح؟',
      hi: 'क्या मैं शनिवार सुबह ले सकता हूँ?',
    },
  },
  {
    id: 'q_wholesale',
    intent: 'wholesale',
    t: {
      en: 'Do you sell wholesale, around 50 kg?',
      'ar-EG': 'بتبيع جملة؟ حوالي ٥٠ كيلو؟',
      'ar-AE': 'تبيع جملة؟ حوالي خمسين كيلو؟',
      hi: 'क्या आप थोक में बेचते हैं, लगभग 50 किलो?',
    },
  },
]

export interface FarmerPreset {
  id: string
  kind: 'update' | 'reply' | 'command'
  label: string
  audio?: Audio
  t: T
  /** for a command: what ends up on the farm page or with the buyer, translated */
  body?: T
}

export const FARMER_PRESETS: FarmerPreset[] = [
  {
    id: 'u_khenaizi',
    kind: 'update',
    label: 'Khenaizi is ripe, limited (real recording)',
    audio: { src: '/audio/elderly.wav', seconds: 19 },
    t: {
      'ar-AE': 'عندي رطب خنيزي هالأسبوع، والكمية محدودة.',
      en: 'I have Khenaizi rutab this week, and the quantity is limited.',
      'ar-EG': 'عندي رطب خنيزي الأسبوع ده، والكمية محدودة.',
      hi: 'इस हफ़्ते मेरे पास ख़नेज़ी रुतब है, मात्रा सीमित है।',
    },
  },
  {
    id: 'u_khalas',
    kind: 'update',
    label: 'Khalas is turning, plenty in 2 weeks',
    audio: { seconds: 7 },
    t: {
      'ar-AE': 'الخلاص بدا يرطب، بعد أسبوعين بيكون وايد.',
      en: 'The Khalas has started to ripen; in two weeks there will be plenty.',
      'ar-EG': 'الخلاص بدأ يرطّب، وكمان أسبوعين هيبقى فيه كتير.',
      hi: 'ख़लास पकना शुरू हो गया है, दो हफ़्ते में भरपूर होगा।',
    },
  },
  {
    id: 'u_lulu',
    kind: 'update',
    label: 'Lulu is ripe now, plenty',
    audio: { seconds: 5 },
    t: {
      'ar-AE': 'اللولو رطب الحين وايد، تعالوا.',
      en: 'The Lulu is ripe now and there is plenty — come by.',
      'ar-EG': 'اللولو رطب دلوقتي وكتير، تعالوا.',
      hi: 'लुलु अभी पका हुआ और भरपूर है — आइए।',
    },
  },
  {
    id: 'u_barhi',
    kind: 'update',
    label: 'Barhi is sold out',
    audio: { seconds: 4 },
    t: {
      'ar-AE': 'البرحي خلص هالموسم، مشكورين على الطلب.',
      en: 'The Barhi is sold out for this season — thank you for the orders.',
      'ar-EG': 'البرحي خلص الموسم ده، متشكرين على الطلبات.',
      hi: 'इस मौसम का बरही ख़त्म हो गया — ऑर्डर के लिए शुक्रिया।',
    },
  },
  {
    id: 'r_ready',
    kind: 'reply',
    label: 'Yes, ready — come Saturday',
    audio: { seconds: 3 },
    t: {
      'ar-AE': 'إيه جاهز، تعال السبت الصبح.',
      en: 'Yes, it’s ready. Come on Saturday morning.',
      'ar-EG': 'أيوه جاهز، تعالى السبت الصبح.',
      hi: 'हाँ, तैयार है। शनिवार सुबह आ जाइए।',
    },
  },
  {
    id: 'r_notyet',
    kind: 'reply',
    label: 'Not ripe yet — in a week',
    audio: { seconds: 4 },
    t: {
      'ar-AE': 'لا، بعده ما استوى. بعد أسبوع إن شاء الله.',
      en: 'No, not ripe yet. In about a week, God willing.',
      'ar-EG': 'لا، لسه ما استواش. كمان أسبوع إن شاء الله.',
      hi: 'नहीं, अभी पका नहीं है। इंशाअल्लाह एक हफ़्ते में।',
    },
  },
  {
    id: 'r_price',
    kind: 'reply',
    label: '25 AED per kilo, cheaper wholesale',
    audio: { seconds: 4 },
    t: {
      'ar-AE': 'الكيلو بخمسة وعشرين درهم، والجملة أرخص.',
      en: '25 dirhams per kilo, cheaper for wholesale.',
      'ar-EG': 'الكيلو بخمسة وعشرين درهم، والجملة أرخص.',
      hi: '25 दिरहम प्रति किलो, थोक में सस्ता।',
    },
  },
  {
    id: 'r_pickup',
    kind: 'reply',
    label: 'Welcome Saturday, 7–10',
    audio: { seconds: 3 },
    t: {
      'ar-AE': 'حياك، السبت من الساعة سبع لين عشر.',
      en: 'You’re welcome — Saturday from 7 to 10 in the morning.',
      'ar-EG': 'أهلاً بيك، السبت من سبعة لعشرة الصبح.',
      hi: 'आपका स्वागत है — शनिवार सुबह 7 से 10 बजे तक।',
    },
  },
  {
    id: 'r_later',
    kind: 'reply',
    label: 'Busy, will reply later',
    audio: { seconds: 2 },
    t: {
      'ar-AE': 'مشغول الحين، برد عليك بعدين.',
      en: 'Busy right now, I’ll get back to you later.',
      'ar-EG': 'مشغول دلوقتي، هرد عليك بعدين.',
      hi: 'अभी व्यस्त हूँ, बाद में जवाब दूँगा।',
    },
  },
]

/**
 * Voice commands: what Salem would otherwise do on the farm page, said on WhatsApp.
 * The assistant reads the intent from the Emirati Arabic and does it.
 */
export const COMMAND_PRESETS: FarmerPreset[] = [
  {
    id: 'c_offer',
    kind: 'command',
    label: 'Post an offer: Khalas 20 AED/kg until Thursday',
    audio: { seconds: 5 },
    t: { 'ar-AE': 'نزّل عرض: الخلاص بعشرين درهم للكيلو لين الخميس.', en: 'Post an offer: Khalas at 20 dirhams a kilo until Thursday.' },
    body: {
      'ar-AE': 'الخلاص بعشرين درهم للكيلو لين الخميس.',
      en: 'Khalas at 20 dirhams a kilo, until Thursday.',
      'ar-EG': 'الخلاص بعشرين درهم للكيلو لحد الخميس.',
      hi: 'गुरुवार तक ख़लास 20 दिरहम प्रति किलो।',
    },
  },
  {
    id: 'c_news',
    kind: 'command',
    label: 'Tell the followers: at Liwa Festival, booth 14',
    audio: { seconds: 4 },
    t: { 'ar-AE': 'قول للمتابعين: بنكون في مهرجان ليوا، الجناح ١٤.', en: 'Tell the followers: we’ll be at Liwa Festival, booth 14.' },
    body: {
      'ar-AE': 'بنكون في مهرجان ليوا، الجناح ١٤.',
      en: 'We’ll be at Liwa Festival, booth 14.',
      'ar-EG': 'هنكون في مهرجان ليوا، جناح ١٤.',
      hi: 'हम लिवा फ़ेस्टिवल में होंगे, बूथ 14।',
    },
  },
  {
    id: 'c_live',
    kind: 'command',
    label: 'Go live from the grove',
    audio: { seconds: 2 },
    t: { 'ar-AE': 'افتح بث من المزرعة.', en: 'Go live from the farm.' },
  },
  {
    id: 'c_pin',
    kind: 'command',
    label: 'Pin the latest post',
    audio: { seconds: 2 },
    t: { 'ar-AE': 'ثبّت آخر منشور.', en: 'Pin the latest post.' },
  },
  {
    id: 'c_reply',
    kind: 'command',
    label: 'Tell Anna: her box arrives Thursday',
    audio: { seconds: 3 },
    t: { 'ar-AE': 'قول لآنا: صندوقها يوصل يوم الخميس.', en: 'Tell Anna: her box arrives on Thursday.' },
    body: {
      'ar-AE': 'صندوقها يوصل يوم الخميس.',
      en: 'Your box arrives on Thursday.',
      'ar-EG': 'الصندوق بتاعك هيوصل يوم الخميس.',
      hi: 'आपका डिब्बा गुरुवार को पहुँचेगा।',
    },
  },
]

export const presetById = (id: string) => [...FARMER_PRESETS, ...COMMAND_PRESETS].find((p) => p.id === id)

/** Quick-reply buttons the bot attaches to a forwarded question, by intent. */
export const REPLY_BUTTONS: Record<Intent, { id: string; label: string }[]> = {
  availability: [
    { id: 'r_ready', label: 'جاهز ✅' },
    { id: 'r_notyet', label: 'بعده ⏳' },
    { id: 'r_later', label: 'بعدين' },
  ],
  price: [
    { id: 'r_price', label: '٢٥ درهم/كيلو' },
    { id: 'r_later', label: 'بعدين' },
  ],
  pickup: [
    { id: 'r_pickup', label: 'حياك السبت ✅' },
    { id: 'r_later', label: 'بعدين' },
  ],
  wholesale: [
    { id: 'r_price', label: '٢٥ درهم، الجملة أرخص' },
    { id: 'r_later', label: 'بعدين' },
  ],
  other: [
    { id: 'r_ready', label: 'إيه ✅' },
    { id: 'r_later', label: 'بعدين' },
  ],
}

/** What Salem says in the demo "Majlis Live" broadcast when no microphone is used. */
export const LIVE_SCRIPT: T[] = [
  {
    'ar-AE': 'هلا والله، حياكم في مزرعة الواحة.',
    en: 'Hello and welcome to Oasis Farm.',
    'ar-EG': 'أهلاً وسهلاً، نورتوا مزرعة الواحة.',
    hi: 'नमस्ते, ओएसिस फ़ार्म में आपका स्वागत है।',
  },
  {
    'ar-AE': 'هذي نخلة الخنيزي، شوفوا الرطب كيف صار أحمر.',
    en: 'This is the Khenaizi palm — look how red the rutab has turned.',
    'ar-EG': 'دي نخلة الخنيزي، بصّوا الرطب بقى أحمر إزاي.',
    hi: 'यह ख़नेज़ी का पेड़ है — देखिए रुतब कैसे लाल हो गया है।',
  },
  {
    'ar-AE': 'نقطف الصبح بدري قبل الحر.',
    en: 'We pick early in the morning, before the heat.',
    'ar-EG': 'بنقطف الصبح بدري قبل الحر.',
    hi: 'हम गर्मी से पहले सुबह जल्दी तोड़ते हैं।',
  },
  {
    'ar-AE': 'الخلاص بعده خلال، بعد أسبوعين إن شاء الله.',
    en: 'The Khalas is still khalal — in two weeks, God willing.',
    'ar-EG': 'الخلاص لسه خلال، كمان أسبوعين إن شاء الله.',
    hi: 'ख़लास अभी ख़लाल है — इंशाअल्लाह दो हफ़्ते में।',
  },
  {
    'ar-AE': 'اللي يبا يحجز، يكتب لي في التطبيق.',
    en: 'Whoever wants to reserve, write to me in the app.',
    'ar-EG': 'اللي عايز يحجز يكتبلي في التطبيق.',
    hi: 'जो बुक करना चाहे, ऐप में मुझे लिखें।',
  },
]

/** What a buyer "says" when the demo voice is used instead of a microphone. */
export const BUYER_VOICE_DEMO: T = {
  en: 'Hi Salem, can I come on Friday to pick up five kilos of Khenaizi?',
  'ar-EG': 'يا حاج سالم، ينفع آجي الجمعة آخد خمسة كيلو خنيزي؟',
  hi: 'नमस्ते सालिम जी, क्या मैं शुक्रवार को पाँच किलो ख़नेज़ी लेने आ सकता हूँ?',
  'ar-AE': 'هلا سالم، أقدر أيي يوم الجمعة آخذ خمسة كيلو خنيزي؟',
}

/** What the farmer "says" when the demo voice is used instead of a microphone. */
export const FARMER_VOICE_DEMO: T = {
  'ar-AE': 'الفرض بعده خلال، بعد أسبوعين بيرطب.',
  en: 'The Fard is still khalal; it will turn rutab in two weeks.',
  'ar-EG': 'الفرض لسه خلال، كمان أسبوعين هيرطّب.',
  hi: 'फ़र्द अभी ख़लाल है, दो हफ़्ते में रुतब बनेगा।',
}

/** A buyer's spoken comment under a post when the demo voice is used. */
export const COMMENT_VOICE_DEMO: T = {
  en: 'Beautiful farm, see you on Saturday!',
  'ar-EG': 'مزرعة جميلة، أشوفكم السبت!',
  hi: 'सुंदर फ़ार्म, शनिवार को मिलते हैं!',
  'ar-AE': 'مزرعة حلوة، أشوفكم يوم السبت!',
}

/** A farm-diary story Salem records in Farm Studio when the demo voice is used. */
export const STORY_VOICE_DEMO: T = {
  'ar-AE': 'يدي زرع هالنخل قبل خمسين سنة، ولين اليوم نقطف منه بإيدينا.',
  en: 'My grandfather planted these palms fifty years ago, and to this day we pick them by hand.',
  'ar-EG': 'جدي زرع النخل ده من خمسين سنة، ولحد النهارده بنقطفه بإيدينا.',
  hi: 'मेरे दादा ने ये खजूर के पेड़ पचास साल पहले लगाए थे, और आज भी हम इन्हें हाथ से तोड़ते हैं।',
}
