import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { detectCommand, detectIntent, extractSummary, findVariety, type FarmerCommand } from './data/extract'
import { all, fmtDate, LANG_NAME, PICKUP, QTY, STAGE, summarySentence, TIMING, tr, VARIETY } from './data/i18n'
import { BUYER_QUESTIONS, LIVE_SCRIPT, presetById, REPLY_BUTTONS } from './data/phrases'
import { simulateSpeech, type SpeechSession } from './speech/stt'
import * as seed from './data/seed'
import type {
  Audio,
  Buyer,
  BuyerUi,
  Conversation,
  Farm,
  Follow,
  HarvestUpdate,
  Intent,
  Lang,
  LiveState,
  Adoption,
  City,
  PickupMethod,
  Stage,
  LogEntry,
  LogKind,
  Message,
  Notification,
  Order,
  PickupDay,
  Review,
  Status,
  T,
  VarietyId,
  WaItem,
} from './data/types'

const FARMER_FARM = 'oasis'
/** a post is fully translated once every reader language is present */
const complete = (t?: T) => !!(t?.en && t['ar-EG'] && t.hi)
const DAY = 24 * 3600 * 1000
let counter = 0
const uid = (p: string) => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`

interface Data {
  now: number
  activeBuyerId: string
  farms: Farm[]
  buyers: Buyer[]
  status: Record<string, { status: Status; updateId?: string }>
  updates: HarvestUpdate[]
  follows: Follow[]
  conversations: Conversation[]
  messages: Message[]
  orders: Order[]
  reviews: Review[]
  wa: WaItem[]
  waLastInbound: number
  log: LogEntry[]
  notifications: Notification[]
  ui: Record<string, BuyerUi>
  live: LiveState
  adoptions: Adoption[]
  /** manual ripeness stage per farm:variety (Ripeness journey) */
  stages: Record<string, Stage>
}

interface Actions {
  setActiveBuyer: (id: string) => void
  setUi: (buyerId: string, patch: Partial<BuyerUi>) => void
  tapToken: (buyerId: string, farmId: string) => void
  toggleFollow: (buyerId: string, farmId: string) => void
  toggleAlert: (buyerId: string, farmId: string, v: VarietyId) => void
  toggleWaAlerts: (buyerId: string) => void
  openChat: (buyerId: string, farmId: string) => void
  buyerAsk: (buyerId: string, farmId: string, q: { questionId?: string; text?: string; translations?: T; voiceSeconds?: number }) => void
  buyerOrder: (buyerId: string, farmId: string, variety: VarietyId, kg: number, pickup: PickupDay) => void
  completeOrder: (orderId: string) => void
  leaveReview: (orderId: string, rating: number, text: string) => void
  farmerSend: (p: { text?: string; presetId?: string; replyToWa?: string; voiceSeconds?: number; translations?: T }) => void
  farmerButton: (waId: string, buttonId: string) => void
  markRead: (buyerId: string) => void
  // speech & translation layer writes results back here
  patchMessage: (id: string, lang: Lang, text: string) => void
  patchUpdate: (id: string, lang: Lang, text: string) => void
  patchWa: (id: string, text: string, hint?: string) => void
  patchComment: (postId: string, commentId: string, lang: Lang, text: string) => void
  // posts
  react: (postId: string, buyerId: string, emoji: string) => void
  comment: (postId: string, buyerId: string, text: string, translations?: T) => void
  publishPost: (p: { kind: HarvestUpdate['kind']; text: string; translations?: T; voiceSeconds?: number; photo?: string; presetId?: string }) => void
  pinPost: (postId: string) => void
  setStage: (farmId: string, v: VarietyId, stage: Stage) => void
  /** one palm per buyer and farm: a new request replaces an old one */
  requestPalm: (buyerId: string, farmId: string, v: VarietyId) => void
  dropPalm: (buyerId: string, farmId: string) => void
  /** how the adopter will collect the harvest; the farmer is told on WhatsApp */
  choosePickup: (buyerId: string, farmId: string, method: PickupMethod, city?: City) => void
  // Majlis Live
  startLive: (source: 'microphone' | 'simulated') => void
  liveInterim: (text: string) => void
  liveSegment: (text: string) => void
  liveReact: (buyerId: string, emoji: string) => void
  endLive: () => void
  skipDay: () => void
  reset: () => void
}

export type Store = Data & Actions

function initial(): Data {
  return {
    now: seed.DEMO_NOW,
    activeBuyerId: 'anna',
    farms: structuredClone(seed.FARMS),
    buyers: structuredClone(seed.BUYERS),
    status: seed.initialStatus(),
    updates: structuredClone(seed.UPDATES),
    follows: structuredClone(seed.FOLLOWS),
    conversations: structuredClone(seed.CONVERSATIONS),
    messages: structuredClone(seed.MESSAGES),
    orders: structuredClone(seed.ORDERS),
    reviews: structuredClone(seed.REVIEWS),
    wa: structuredClone(seed.WA),
    waLastInbound: seed.WA_LAST_INBOUND,
    log: structuredClone(seed.LOG),
    notifications: [],
    ui: structuredClone(seed.UI),
    live: { active: false, startedAt: 0, interim: '', segments: [], reactions: [], viewers: [] },
    adoptions: [],
    stages: {},
  }
}

// ---------- helpers that read state ----------

export const windowOpen = (s: Data) => s.now - s.waLastInbound < DAY
export const windowLeftH = (s: Data) => Math.max(0, Math.round((DAY - (s.now - s.waLastInbound)) / 3600000))

export function latestUpdate(s: Data, farmId: string, v: VarietyId) {
  const st = s.status[`${farmId}:${v}`]
  return st?.updateId ? s.updates.find((u) => u.id === st.updateId) : undefined
}

/** The assistant's answer to an availability question, in every language. */
function assistantAnswer(s: Data, farmId: string, variety?: VarietyId): { ok: boolean; t: T; basis?: string } {
  const farm = s.farms.find((f) => f.id === farmId)!
  if (variety) {
    if (!farm.varieties.includes(variety)) {
      return {
        ok: true,
        t: all((l) =>
          ({
            en: `${farm.name} doesn’t grow ${tr(VARIETY[variety], l)}.`,
            'ar-AE': `${farm.nameAr} ما تزرع ${tr(VARIETY[variety], l)}.`,
            'ar-EG': `${farm.nameAr} مش بتزرع ${tr(VARIETY[variety], l)}.`,
            hi: `${farm.name} में ${tr(VARIETY[variety], l)} नहीं उगता।`,
          })[l],
        ),
      }
    }
    const u = latestUpdate(s, farmId, variety)
    if (!u?.summary) return { ok: false, t: noInfo(farm, variety) }
    return { ok: true, t: all((l) => prefix(u.ts, l) + summarySentence(u.summary!, l)), basis: `Salem’s update of ${fmtDate(u.ts)}` }
  }
  const latest = farm.varieties
    .map((v) => latestUpdate(s, farmId, v))
    .filter((u): u is HarvestUpdate => !!u?.summary && u.summary.status !== 'sold_out')
  const ready = latest.filter((u) => u.summary!.status === 'ready')
  const pick = ready.length ? ready : latest
  if (!pick.length) return { ok: false, t: noInfo(farm) }
  const newest = Math.max(...pick.map((u) => u.ts))
  return {
    ok: true,
    t: all((l) => prefix(newest, l) + pick.map((u) => summarySentence(u.summary!, l)).join(' ')),
    basis: `${pick.length} latest update${pick.length > 1 ? 's' : ''}`,
  }
}

const prefix = (ts: number, l: Lang) =>
  ({
    en: `Based on the farm’s update from ${fmtDate(ts, 'en')}: `,
    'ar-AE': `حسب تحديث المزرعة يوم ${fmtDate(ts, 'ar-AE')}: `,
    'ar-EG': `حسب تحديث المزرعة يوم ${fmtDate(ts, 'ar-EG')}: `,
    hi: `${fmtDate(ts, 'hi')} के फ़ार्म अपडेट के अनुसार: `,
  })[l]

const noInfo = (farm: Farm, v?: VarietyId): T =>
  all((l) => {
    const name = v ? tr(VARIETY[v], l) : ''
    return {
      en: `I don’t have a recent update${v ? ` about ${name}` : ''} yet — I’ve asked ${farm.farmer.split(' ')[0]}.`,
      'ar-AE': `ما عندي تحديث جديد${v ? ` عن ${name}` : ''} — سألت ${farm.farmerAr}.`,
      'ar-EG': `مفيش تحديث جديد${v ? ` عن ${name}` : ''} — سألت ${farm.farmerAr}.`,
      hi: `${v ? name + ' के बारे में ' : ''}कोई ताज़ा अपडेट नहीं है — मैंने ${farm.farmer.split(' ')[0]} से पूछा है।`,
    }[l]
  })

const handoffText = (farm: Farm): T =>
  all(
    (l) =>
      ({
        en: `This needs ${farm.farmer.split(' ')[0]} himself — I’ve passed it on. He usually replies in ${farm.responseTime}.`,
        'ar-AE': `هذا السؤال لـ${farm.farmerAr} نفسه — وصلته له. عادةً يرد خلال ساعتين.`,
        'ar-EG': `السؤال ده محتاج ${farm.farmerAr} بنفسه — بعته له. عادةً بيرد في خلال ساعتين.`,
        hi: `इसका जवाब ${farm.farmer.split(' ')[0]} ख़ुद देंगे — मैंने उन्हें भेज दिया है। आमतौर पर ${farm.responseTime} में जवाब आता है।`,
      })[l],
  )

const summaryAr = (s: NonNullable<HarvestUpdate['summary']>) =>
  [tr(VARIETY[s.variety], 'ar-AE'), s.stage && tr(STAGE[s.stage], 'ar-AE'), tr(QTY[s.qty], 'ar-AE'), tr(TIMING[s.timing], 'ar-AE')]
    .filter(Boolean)
    .join(' · ')

const summaryEn = (s: NonNullable<HarvestUpdate['summary']>) =>
  [tr(VARIETY[s.variety], 'en'), s.stage, s.qty !== 'unknown' && s.qty.replace('_', ' '), s.timing !== 'unknown' && s.timing.replace('_', ' '), '→ ' + s.status.replace('_', ' ')]
    .filter(Boolean)
    .join(' · ')

const hash = (x: string) => [...x].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** The farmer gives the palm: a stable number that no other adopter at this farm holds. */
function assignPalm(s: Data, a: Adoption) {
  const total = s.farms.find((f) => f.id === a.farmId)?.palms ?? 100
  const taken = new Set(s.adoptions.filter((x) => x.farmId === a.farmId && x.palm).map((x) => x.palm))
  let n = (hash(a.id) % total) + 1
  while (taken.has(n)) n = (n % total) + 1
  return n
}

/** Approve or decline a palm request, and tell the buyer. */
function decidePalm(s: Data, log: (k: LogKind, t: string) => void, a: Adoption, approve: boolean) {
  a.status = approve ? 'approved' : 'declined'
  a.decidedTs = s.now
  const b = s.buyers.find((x) => x.id === a.buyerId)!
  const farm = s.farms.find((f) => f.id === a.farmId)!
  if (approve) a.palm = assignPalm(s, a)
  log('store', approve ? `${farm.farmer.split(' ')[0]} approved ${b.name}’s palm: ${tr(VARIETY[a.variety], 'en')} #${a.palm}. 5 kg of its harvest is kept for ${b.name}.` : `${farm.farmer.split(' ')[0]} has no ${tr(VARIETY[a.variety], 'en')} palm free this season for ${b.name}.`)
  s.notifications.unshift({
    id: uid('n'),
    buyerId: a.buyerId,
    farmId: a.farmId,
    ts: s.now,
    read: false,
    text: all((l) => {
      const v = tr(VARIETY[a.variety], l)
      const who = isArabicLang(l) ? farm.farmerAr : farm.farmer.split(' ')[0]
      return approve
        ? {
            en: `🌴 ${who} gave you palm #${a.palm} (${v}). You’ll follow it all season.`,
            'ar-AE': `🌴 ${who} عطاك النخلة رقم ${a.palm} (${v}). بتتابعها طول الموسم.`,
            'ar-EG': `🌴 ${who} اداك النخلة رقم ${a.palm} (${v}). هتتابعها طول الموسم.`,
            hi: `🌴 ${who} ने आपको पेड़ #${a.palm} (${v}) दिया। पूरे मौसम आप इसे देख सकेंगे।`,
          }[l]
        : {
            en: `${who} has no ${v} palm free this season. Try another variety.`,
            'ar-AE': `${who} ما عنده نخلة ${v} فاضية هالموسم. جرب صنف ثاني.`,
            'ar-EG': `${who} مفيش عنده نخلة ${v} فاضية الموسم ده. جرب صنف تاني.`,
            hi: `इस मौसम ${who} के पास ${v} का कोई पेड़ ख़ाली नहीं है। दूसरी क़िस्म आज़माइए।`,
          }[l]
    }),
  })
}

const isArabicLang = (l: Lang) => l.startsWith('ar')

const PICKUP_AR: Record<PickupMethod, string> = { farm: 'بيستلمه من المزرعة', festival: 'بيستلمه من جناحكم في مهرجان ليوا', delivery: 'يبا توصيل' }
const PICKUP_EN: Record<PickupMethod, string> = { farm: 'will pick it up at the farm', festival: 'will collect it at your Liwa Festival booth', delivery: 'wants it delivered' }
const CITY_AR: Record<City, string> = { abudhabi: 'أبوظبي', alain: 'العين', dubai: 'دبي', sharjah: 'الشارقة', other: 'إمارة ثانية' }
export const CITY_EN: Record<City, string> = { abudhabi: 'Abu Dhabi', alain: 'Al Ain', dubai: 'Dubai', sharjah: 'Sharjah', other: 'another emirate' }

/** Status that goes with a stage the farmer set by hand. */
const STAGE_STATUS: Record<Stage, Status> = { kimri: 'ripening', khalal: 'ripening', rutab: 'ready', tamr: 'ready' }

// ---------- store ----------

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      /** Apply a mutation with a fresh clock tick and log helpers. */
      const mutate = (fn: (s: Data, log: (k: LogKind, t: string) => void) => void, tickMin = 2) => {
        set((prev) => {
          const s: Data = structuredClone(stripActions(prev))
          s.now += tickMin * 60000
          const batch: LogEntry[] = []
          const log = (kind: LogKind, text: string) => {
            batch.push({ id: uid('l'), ts: s.now, kind, text })
          }
          fn(s, log)
          // newest action on top, but each action's steps read in order
          s.log = [...batch, ...s.log].slice(0, 200)
          return s
        })
      }

      /** Put a buyer's question in front of the farmer, as free-form message or paid template. */
      const forwardToFarmer = (
        s: Data,
        log: (k: LogKind, t: string) => void,
        item: Omit<WaItem, 'id' | 'ts'>,
      ) => {
        if (windowOpen(s)) {
          s.wa.push({ ...item, id: uid('w'), ts: s.now })
          log('whatsapp', `Forwarded to Salem on WhatsApp as a free-form message (24h window open, ${windowLeftH(s)} h left).`)
        } else {
          s.wa.push({
            id: uid('w'),
            ts: s.now,
            dir: 'in',
            template: true,
            text: '📋 عندك رسالة جديدة من مشتري في نخلتي. اضغط عشان تشوفها.',
            hint: 'Template “new_buyer_message”: You have a new message from a buyer on Nakhlati. Tap to view it.',
            buttons: [{ id: 'open', label: 'عرض الرسالة' }],
            hidden: item,
          })
          log('template', '24h window closed → sent paid template “new_buyer_message”. Full text is shown once Salem taps it.')
        }
      }

      const ensureConv = (s: Data, buyerId: string, farmId: string) => {
        let c = s.conversations.find((c) => c.buyerId === buyerId && c.farmId === farmId)
        if (!c) {
          c = { id: uid('c'), buyerId, farmId }
          s.conversations.push(c)
        }
        return c
      }

      /** Deliver a farmer reply into a conversation. */
      const deliverReply = (
        s: Data,
        log: (k: LogKind, t: string) => void,
        convId: string,
        p: { text: string; presetId?: string; audio?: Audio; known?: T },
        how: string,
      ) => {
        const conv = s.conversations.find((c) => c.id === convId)!
        const buyer = s.buyers.find((b) => b.id === conv.buyerId)!
        const preset = p.presetId ? presetById(p.presetId) : undefined
        const known = preset?.t ?? p.known
        s.messages.push({
          id: uid('m'),
          convId,
          sender: 'farmer',
          ts: s.now,
          original: p.text,
          originalLang: 'ar-AE',
          translations: known ?? { 'ar-AE': p.text },
          audio: p.audio,
          channel: 'whatsapp',
          untranslated: !known?.[buyer.lang] && buyer.lang !== 'ar-AE',
        })
        for (const w of s.wa) if (w.link?.convId === convId) w.answered = true
        log('route', `${how} → conversation with ${buyer.name}.`)
        if (known?.[buyer.lang]) log('translate', `Emirati Arabic → ${LANG_NAME[buyer.lang]} for ${buyer.name} (glossary kept: variety names, rutab/khalal).`)
        else if (buyer.lang !== 'ar-AE') log('translate', `Free text → queued for the interpreter (Emirati Arabic → ${LANG_NAME[buyer.lang]}).`)
        s.wa.push({ id: uid('w'), ts: s.now, dir: 'in', text: `✓ وصل ردك لـ ${buyer.name}`, hint: `Your reply was delivered to ${buyer.name}.` })
      }


      /** Publish a harvest post: status, followers' alerts, bot confirmation. */
      const publishHarvest = (
        s: Data,
        log: (k: LogKind, t: string) => void,
        { body, known, audio, summary, photo, viaStudio }: { body: string; known?: T; audio?: Audio; summary: NonNullable<HarvestUpdate['summary']>; photo?: string; viaStudio?: boolean },
      ) => {
        const preset = known

        const u: HarvestUpdate = {
          id: uid('h'),
          farmId: FARMER_FARM,
          ts: s.now,
          kind: 'harvest',
          original: body,
          originalLang: 'ar-AE',
          translations: known ?? { 'ar-AE': body },
          untranslated: !complete(known),
          audio,
          summary,
        }
        s.updates.push(u)
        s.status[`${FARMER_FARM}:${summary.variety}`] = { status: summary.status, updateId: u.id }
        if (summary.stage) s.stages[`${FARMER_FARM}:${summary.variety}`] = summary.stage
        log('extract', `Extracted: ${summaryEn(summary)}`)
        const followers = s.follows.filter((f) => f.farmId === FARMER_FARM)
        const langs = [...new Set(followers.map((f) => s.buyers.find((b) => b.id === f.buyerId)!.lang))]
        log(
          'translate',
          langs.every((l) => preset?.[l])
            ? `Update translated for followers: ${langs.map((l) => LANG_NAME[l]).join(', ')}.`
            : `Alert text built from extracted fields in ${langs.map((l) => LANG_NAME[l]).join(', ')}; full text is translated by the interpreter when opened.`,
        )
        for (const f of followers) {
          const b = s.buyers.find((b) => b.id === f.buyerId)!
          const alert = f.alerts.includes(summary.variety) && summary.status === 'ready'
          s.notifications.unshift({
            id: uid('n'),
            buyerId: b.id,
            farmId: FARMER_FARM,
            ts: s.now,
            read: false,
            text: all((l) => (alert ? '🔔 ' : '') + summarySentence(summary, l)),
          })
          if (alert) {
            log('alert', `${b.name} asked to be told when ${tr(VARIETY[summary.variety], 'en')} is ripe → in-app alert.`)
            if (b.waAlerts)
              log('template', `${b.name} opted in to WhatsApp alerts → paid template “variety_ready” sent.`)
          }
        }
        s.wa.push({
          id: uid('w'),
          ts: s.now,
          dir: 'in',
          text: `✅ وصل التحديث: ${summaryAr(summary)}. أرسلته لـ ${followers.length} متابعين.`,
          hint: `Update received: ${summaryEn(summary)}. Sent to ${followers.length} followers.`,
        })
                if (photo) s.updates[s.updates.length - 1].photo = photo
        if (viaStudio) log('store', 'Published from Farm Studio.')
      }

      /** A news, offer or diary post on Salem's farm page; offers and news notify the followers. */
      const addPost = (
        s: Data,
        log: (k: LogKind, t: string) => void,
        { kind, body, known, audio, photo }: { kind: HarvestUpdate['kind']; body: string; known?: T; audio?: Audio; photo?: string },
      ) => {
        s.updates.push({
          id: uid('h'),
          farmId: FARMER_FARM,
          ts: s.now,
          kind,
          original: body,
          originalLang: 'ar-AE',
          translations: known ?? { 'ar-AE': body },
          untranslated: !complete(known),
          audio,
          photo,
        })
        if (!complete(known)) log('translate', 'Post text queued for the interpreter → English, Egyptian Arabic, Hindi.')
        const followers = s.follows.filter((f) => f.farmId === FARMER_FARM)
        if (kind === 'offer' || kind === 'news')
          for (const f of followers)
            s.notifications.unshift({
              id: uid('n'),
              buyerId: f.buyerId,
              farmId: FARMER_FARM,
              ts: s.now,
              read: false,
              text: all((l) => ({ en: kind === 'offer' ? '🏷 New offer from Oasis Farm' : '📣 News from Oasis Farm', 'ar-AE': kind === 'offer' ? '🏷 عرض جديد من مزرعة الواحة' : '📣 خبر من مزرعة الواحة', 'ar-EG': kind === 'offer' ? '🏷 عرض جديد من مزرعة الواحة' : '📣 خبر من مزرعة الواحة', hi: kind === 'offer' ? '🏷 ओएसिस फ़ार्म का नया ऑफ़र' : '📣 ओएसिस फ़ार्म की ख़बर' })[l]),
            })
        return followers.length
      }

      /** A voice command from WhatsApp: the farm page, run by a few spoken words. */
      const runCommand = (
        s: Data,
        log: (k: LogKind, t: string) => void,
        cmd: FarmerCommand,
        p: { known?: T; audio?: Audio },
      ) => {
        const bot = (text: string, hint: string, buttons?: WaItem['buttons']) => s.wa.push({ id: uid('w'), ts: s.now, dir: 'in', text, hint, buttons })
        if (cmd.action === 'offer' || cmd.action === 'news') {
          if (!cmd.body) {
            bot(cmd.action === 'offer' ? 'شو العرض؟ قوله في رسالة وحدة 👍' : 'شو الخبر؟ قوله في رسالة وحدة 👍', cmd.action === 'offer' ? 'What is the offer? Say it in one message.' : 'What is the news? Say it in one message.')
            return
          }
          log('extract', `Voice command → ${cmd.action === 'offer' ? 'new offer' : 'news'} post: «${cmd.body}»`)
          const n = addPost(s, log, { kind: cmd.action, body: cmd.body, known: p.known, audio: p.audio })
          log('store', `Farm page: ${cmd.action} post published from WhatsApp; ${n} followers notified in their language.`)
          if (cmd.action === 'offer') bot(`🏷 نزّلت العرض على صفحة المزرعة، ووصل لـ ${n} متابعين.`, `Offer posted on your farm page; ${n} followers told.`)
          else bot(`📣 نشرت الخبر على صفحة المزرعة، ووصل لـ ${n} متابعين.`, `News posted on your farm page; ${n} followers told.`)
          return
        }
        if (cmd.action === 'pin') {
          const last = [...s.updates].filter((u) => u.farmId === FARMER_FARM).sort((a, b) => b.ts - a.ts)[0]
          if (last) for (const u of s.updates) if (u.farmId === FARMER_FARM) u.pinned = u === last
          log('store', 'Voice command → latest post pinned to the top of the farm page.')
          bot('📌 ثبّت آخر منشور فوق صفحة المزرعة.', 'Your latest post is pinned to the top of the farm page.')
          return
        }
        if (cmd.action === 'live') {
          log('extract', 'Voice command → Majlis Live. The bot sends a start button.')
          bot('🔴 جاهز للبث المباشر. اضغط وتكلم، والمتابعين يقرون كلامك مترجم.', 'Ready to go live. Tap and talk; followers read your words translated.', [{ id: 'live:start', label: '🔴 ابدأ البث' }])
          return
        }
        if (cmd.action !== 'reply') return
        const buyer = s.buyers.find((b) => b.id === cmd.buyerId)!
        if (!cmd.body) {
          bot(`شو تبا تقول لـ ${buyer.name}؟`, `What would you like to tell ${buyer.name}?`)
          return
        }
        const open = [...s.wa].reverse().find((w) => w.link && !w.answered && w.link.buyerId === buyer.id && !w.link.orderId)
        const conv = open ? s.conversations.find((c) => c.id === open.link!.convId)! : ensureConv(s, buyer.id, FARMER_FARM)
        deliverReply(s, log, conv.id, { text: cmd.body, audio: p.audio, known: p.known }, `Voice command names ${buyer.name}`)
      }

      return {
        ...initial(),

        setActiveBuyer: (id) => set({ activeBuyerId: id }),

        setUi: (buyerId, patch) => set((s) => ({ ui: { ...s.ui, [buyerId]: { ...s.ui[buyerId], ...patch } } })),

        tapToken: (buyerId, farmId) =>
          mutate((s, log) => {
            const buyer = s.buyers.find((b) => b.id === buyerId)!
            if (!s.follows.some((f) => f.buyerId === buyerId && f.farmId === farmId))
              s.follows.push({ buyerId, farmId, source: 'nfc', since: new Date('2025-12-18T18:20:00+04:00').getTime(), alerts: [] })
            s.ui[buyerId] = { ...s.ui[buyerId], onboarded: true, screen: 'farm', farmId, farmTab: 'overview' }
            log('store', `NFC token tapped at Liwa Festival → ${buyer.name} now follows ${farmName(s, farmId)} (source: nfc).`)
          }, 0),

        toggleFollow: (buyerId, farmId) =>
          mutate((s, log) => {
            const i = s.follows.findIndex((f) => f.buyerId === buyerId && f.farmId === farmId)
            const buyer = s.buyers.find((b) => b.id === buyerId)!
            if (i >= 0) {
              s.follows.splice(i, 1)
              log('store', `${buyer.name} unfollowed ${farmName(s, farmId)}.`)
            } else {
              s.follows.push({ buyerId, farmId, source: 'search', since: s.now, alerts: [] })
              log('store', `${buyer.name} followed ${farmName(s, farmId)} (source: search).`)
            }
          }, 0),

        toggleAlert: (buyerId, farmId, v) =>
          mutate((s, log) => {
            let f = s.follows.find((f) => f.buyerId === buyerId && f.farmId === farmId)
            if (!f) {
              f = { buyerId, farmId, source: 'search', since: s.now, alerts: [] }
              s.follows.push(f)
            }
            const on = !f.alerts.includes(v)
            f.alerts = on ? [...f.alerts, v] : f.alerts.filter((x) => x !== v)
            const buyer = s.buyers.find((b) => b.id === buyerId)!
            log('alert', `${buyer.name} ${on ? 'will be notified' : 'stopped alerts'} when ${tr(VARIETY[v], 'en')} is ripe at ${farmName(s, farmId)}.`)
          }, 0),

        toggleWaAlerts: (buyerId) =>
          mutate((s, log) => {
            const b = s.buyers.find((b) => b.id === buyerId)!
            b.waAlerts = !b.waAlerts
            log('alert', `${b.name} ${b.waAlerts ? 'opted in to' : 'opted out of'} WhatsApp alerts.`)
          }, 0),

        openChat: (buyerId, farmId) =>
          mutate((s) => {
            const c = ensureConv(s, buyerId, farmId)
            s.ui[buyerId] = { ...s.ui[buyerId], screen: 'chats', convId: c.id }
          }, 0),

        buyerAsk: (buyerId, farmId, q) =>
          mutate((s, log) => {
            const buyer = s.buyers.find((b) => b.id === buyerId)!
            const farm = s.farms.find((f) => f.id === farmId)!
            const conv = ensureConv(s, buyerId, farmId)
            const preset = q.questionId ? BUYER_QUESTIONS.find((x) => x.id === q.questionId) : undefined
            const text = preset ? tr(preset.t, buyer.lang) : (q.text ?? '').trim()
            if (!text) return
            const given: T | undefined = q.translations && Object.keys(q.translations).length > 1 ? q.translations : undefined
            const msg: Message = {
              id: uid('m'),
              convId: conv.id,
              sender: 'buyer',
              ts: s.now,
              original: text,
              originalLang: buyer.lang,
              translations: preset ? preset.t : (given ?? { [buyer.lang]: text }),
              channel: 'app',
              untranslated: !preset && !given,
              audio: q.voiceSeconds ? { seconds: q.voiceSeconds } : undefined,
            }
            s.messages.push(msg)
            if (q.voiceSeconds) log('stt', `Voice message from ${buyer.name} recognised (${LANG_NAME[buyer.lang]}): «${text}»`)
            log('store', `Message from ${buyer.name} (${LANG_NAME[buyer.lang]}) stored in conversation ${conv.id}.`)

            const intent: Intent = preset?.intent ?? detectIntent(text)
            const variety = preset?.variety ?? findVariety(text)
            let forward = intent !== 'availability'

            if (intent === 'availability') {
              const a = assistantAnswer(s, farmId, variety)
              s.messages.push({
                id: uid('m'),
                convId: conv.id,
                sender: 'assistant',
                ts: s.now + 20000,
                original: tr(a.t, buyer.lang),
                originalLang: buyer.lang,
                translations: a.t,
                channel: 'app',
                aiKind: a.ok ? 'answer' : 'handoff',
              })
              if (a.ok) log('assistant', `Intent: availability${variety ? ` (${variety})` : ''} → answered from ${a.basis ?? 'farm data'}. Farmer not disturbed.`)
              else {
                log('assistant', `Intent: availability → no recent update, handing off to the farmer.`)
                forward = true
              }
            } else {
              s.messages.push({
                id: uid('m'),
                convId: conv.id,
                sender: 'assistant',
                ts: s.now + 20000,
                original: tr(handoffText(farm), buyer.lang),
                originalLang: buyer.lang,
                translations: handoffText(farm),
                channel: 'app',
                aiKind: 'handoff',
              })
              log('assistant', `Intent: ${intent} → not in harvest data, handing off to the farmer.`)
            }

            if (forward) {
              if (farmId !== FARMER_FARM) {
                log('whatsapp', `Forwarded to ${farm.farmer} on WhatsApp (not simulated in this demo).`)
                return
              }
              const known = preset?.t ?? given
              const ar = known?.['ar-AE'] ?? text
              log(
                'translate',
                known
                  ? `${LANG_NAME[buyer.lang]} → Emirati Arabic for Salem.`
                  : `Free text → queued for the interpreter (${LANG_NAME[buyer.lang]} → Emirati Arabic).`,
              )
              forwardToFarmer(s, log, {
                dir: 'in',
                from: `💬 ${buyer.name} · ${buyer.city}`,
                text: ar,
                hint: known?.en ?? (buyer.lang === 'en' ? text : undefined),
                audio: q.voiceSeconds ? { seconds: q.voiceSeconds } : undefined,
                pendingTr: known?.['ar-AE'] || buyer.lang === 'ar-AE' ? undefined : { from: buyer.lang, original: text },
                buttons: REPLY_BUTTONS[intent],
                link: { convId: conv.id, buyerId, intent },
              })
            }
          }),

        buyerOrder: (buyerId, farmId, variety, kg, pickup) =>
          mutate((s, log) => {
            const buyer = s.buyers.find((b) => b.id === buyerId)!
            const conv = ensureConv(s, buyerId, farmId)
            const order: Order = { id: uid('o'), farmId, buyerId, variety, kg, pickup, status: 'requested', ts: s.now }
            s.orders.push(order)
            const t = all(
              (l) =>
                ({
                  en: `🧺 Order request: ${tr(VARIETY[variety], l)} · ${kg} kg · pickup ${tr(PICKUP[pickup], l)}`,
                  'ar-AE': `🧺 طلب: ${tr(VARIETY[variety], l)} · ${kg} كيلو · استلام ${tr(PICKUP[pickup], l)}`,
                  'ar-EG': `🧺 طلب: ${tr(VARIETY[variety], l)} · ${kg} كيلو · استلام ${tr(PICKUP[pickup], l)}`,
                  hi: `🧺 ऑर्डर: ${tr(VARIETY[variety], l)} · ${kg} किलो · ${tr(PICKUP[pickup], l)} को पिकअप`,
                })[l],
            )
            s.messages.push({
              id: uid('m'),
              convId: conv.id,
              sender: 'buyer',
              ts: s.now,
              original: tr(t, buyer.lang),
              originalLang: buyer.lang,
              translations: t,
              channel: 'app',
              orderId: order.id,
            })
            log('order', `Order ${order.id} requested by ${buyer.name}: ${variety}, ${kg} kg, ${pickup}. No payment in this version.`)
            if (farmId !== FARMER_FARM) return
            forwardToFarmer(s, log, {
              dir: 'in',
              from: `🧺 ${buyer.name} · ${buyer.city}`,
              text: `طلب جديد: ${tr(VARIETY[variety], 'ar-AE')} · ${kg} كيلو · استلام ${tr(PICKUP[pickup], 'ar-AE')}`,
              hint: `New order from ${buyer.name}: ${tr(VARIETY[variety], 'en')}, ${kg} kg, pickup ${tr(PICKUP[pickup], 'en')}`,
              buttons: [
                { id: 'confirm', label: 'أكد الطلب ✅' },
                { id: 'decline', label: 'اعتذر ❌' },
              ],
              link: { convId: conv.id, buyerId, orderId: order.id },
            })
          }),

        completeOrder: (orderId) =>
          mutate((s, log) => {
            const o = s.orders.find((o) => o.id === orderId)!
            o.status = 'completed'
            s.farms.find((f) => f.id === o.farmId)!.ordersFulfilled++
            log('order', `Order ${orderId} picked up → completed. Buyer can now leave a review.`)
          }, 60 * 24),

        leaveReview: (orderId, rating, text) =>
          mutate((s, log) => {
            const o = s.orders.find((o) => o.id === orderId)!
            const buyer = s.buyers.find((b) => b.id === o.buyerId)!
            o.reviewed = true
            s.reviews.unshift({
              id: uid('rv'),
              farmId: o.farmId,
              buyerName: buyer.name,
              rating,
              lang: buyer.lang,
              ts: s.now,
              text: { [buyer.lang]: text || '—' },
            })
            log('store', `Review ${rating}★ from ${buyer.name} added to ${farmName(s, o.farmId)} (verified purchase).`)
            // Salem hears about it on WhatsApp, in Arabic once the interpreter has translated it.
            if (o.farmId === FARMER_FARM)
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                from: `⭐ ${buyer.name} · ${'★'.repeat(rating)}`,
                text: text || `تقييم جديد لمزرعتك: ${rating} من ٥.`,
                hint: `${buyer.name} left a ${rating}★ review on your farm page (verified purchase).`,
                pendingTr: text && buyer.lang !== 'ar-AE' ? { from: buyer.lang, original: text } : undefined,
              })
          }),

        farmerSend: ({ text, presetId, replyToWa, voiceSeconds, translations }) =>
          mutate((s, log) => {
            const preset = presetId ? presetById(presetId) : undefined
            const body = preset ? preset.t['ar-AE']! : (text ?? '').trim()
            if (!body) return
            const audio = preset?.audio ?? (voiceSeconds ? { seconds: voiceSeconds } : undefined)
            const known: T | undefined = preset?.t ?? translations
            s.waLastInbound = s.now
            s.wa.push({ id: uid('w'), ts: s.now, dir: 'out', text: body, audio, replyToWa })
            log('whatsapp', `Inbound WhatsApp ${audio ? `voice note (${audio.seconds}s)` : 'text'} from Salem. 24h window reset.`)
            if (audio) log('stt', `Speech-to-text (dialect: Emirati Arabic): «${body}»`)

            // 1. explicit reply (swipe) → route by reply_to
            if (replyToWa) {
              const target = s.wa.find((w) => w.id === replyToWa)
              if (target?.link) {
                deliverReply(s, log, target.link.convId, { text: body, presetId, audio, known }, 'reply_to points at a forwarded question')
                return
              }
            }

            // 2. a voice command: post an offer or news, go live, pin, tell a buyer
            const cmd = preset?.kind === 'reply' ? undefined : detectCommand(body, s.buyers)
            if (cmd) {
              runCommand(s, log, cmd, { known: preset?.body, audio })
              return
            }

            const summary = preset?.kind === 'reply' ? undefined : extractSummary(body)

            // 3. harvest update
            if (summary) {
              publishHarvest(s, log, { body, known, audio, summary })
              return
            }

            // 4. a reply without reply_to → route if unambiguous, else ask
            const pending = [
              ...new Map(
                s.wa.filter((w) => w.link && !w.answered && !w.link.orderId).map((w) => [w.link!.convId, w]),
              ).values(),
            ]
            if (pending.length === 1) {
              deliverReply(s, log, pending[0].link!.convId, { text: body, presetId, audio, known }, 'Only one open question')
              return
            }
            if (pending.length > 1) {
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                text: 'هذا الرد لمن؟',
                hint: 'Who is this reply for?',
                buttons: pending.map((w) => {
                  const b = s.buyers.find((b) => b.id === w.link!.buyerId)!
                  return { id: `route:${w.link!.convId}`, label: b.name }
                }),
                pendingReply: { text: body, presetId, audio, known },
              })
              log('route', `Reply has no reply_to and ${pending.length} questions are open → bot asks Salem who it is for.`)
              return
            }

            if (preset?.kind === 'reply') {
              s.wa.push({ id: uid('w'), ts: s.now, dir: 'in', text: 'ما عندك أسئلة مفتوحة حالياً 👍', hint: 'You have no open questions right now.' })
              log('route', 'Reply with no open questions → nothing to route.')
              return
            }

            // 5. nothing to reply to → farm diary
            const u: HarvestUpdate = {
              id: uid('h'),
              farmId: FARMER_FARM,
              ts: s.now,
              kind: 'diary',
              original: body,
              originalLang: 'ar-AE',
              translations: known ?? { 'ar-AE': body },
                untranslated: !complete(known),
              audio,
            }
            s.updates.push(u)
            log('extract', 'No variety found and no open questions → posted to the farm diary.')
            s.wa.push({ id: uid('w'), ts: s.now, dir: 'in', text: '📝 نشرته في يوميات المزرعة.', hint: 'Posted to the farm diary.' })
          }),

        farmerButton: (waId, buttonId) => {
          const s = get()
          const item = s.wa.find((w) => w.id === waId)
          if (!item) return
          if (presetById(buttonId)) {
            get().farmerSend({ presetId: buttonId, replyToWa: waId })
            return
          }
          if (buttonId === 'live:start') {
            mutate((s) => {
              const it = s.wa.find((w) => w.id === waId)!
              it.buttons = undefined
              it.answered = true
              s.waLastInbound = s.now
            }, 0)
            if (get().live.active) return
            // On WhatsApp Salem talks into the call; in the demo his words come from the live script.
            waLive = simulateSpeech(LIVE_SCRIPT.map((l) => l['ar-AE']!), {
              onInterim: (t) => get().liveInterim(t),
              onFinal: (t) => get().liveSegment(t),
              onEnd: () => {
                waLive = null
                get().endLive()
              },
            }, 2)
            get().startLive('simulated')
            return
          }
          mutate((s, log) => {
            const it = s.wa.find((w) => w.id === waId)!
            s.waLastInbound = s.now
            if ((buttonId === 'palm:yes' || buttonId === 'palm:no') && it.palmId) {
              const a = s.adoptions.find((x) => x.id === it.palmId)
              it.buttons = undefined
              it.answered = true
              if (!a || a.status !== 'pending') return
              const yes = buttonId === 'palm:yes'
              s.wa.push({ id: uid('w'), ts: s.now, dir: 'out', text: yes ? '✅ موافق' : 'مب هالموسم', replyToWa: it.id })
              decidePalm(s, log, a, yes)
              const b = s.buyers.find((x) => x.id === a.buyerId)!
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                text: yes
                  ? `تم 🌴 النخلة رقم ${a.palm} (${tr(VARIETY[a.variety], 'ar-AE')}) صارت لـ${b.name}. كل تحديث ترسله عن ال${tr(VARIETY[a.variety], 'ar-AE')} بيشوفه على نخلته.`
                  : `وصلت. بنعلم ${b.name} إن ما في نخلة فاضية هالموسم.`,
                hint: yes
                  ? `Done. Palm #${a.palm} (${tr(VARIETY[a.variety], 'en')}) is ${b.name}’s. Every update you send about ${tr(VARIETY[a.variety], 'en')} shows up on their palm.`
                  : `OK, we’ll let ${b.name} know there’s no palm free this season.`,
              })
              return
            }
            if (buttonId === 'open' && it.hidden) {
              s.wa.push({ ...it.hidden, id: uid('w'), ts: s.now })
              it.buttons = undefined
              log('whatsapp', 'Salem tapped the template → 24h window reopened, full message delivered free of charge.')
              return
            }
            if (buttonId.startsWith('route:') && it.pendingReply) {
              const convId = buttonId.slice(6)
              const p = it.pendingReply
              it.pendingReply = undefined
              it.buttons = undefined
              deliverReply(s, log, convId, p, 'Salem picked the recipient')
              return
            }
            if ((buttonId === 'confirm' || buttonId === 'decline') && it.link?.orderId) {
              const o = s.orders.find((o) => o.id === it.link!.orderId)!
              const b = s.buyers.find((b) => b.id === o.buyerId)!
              o.status = buttonId === 'confirm' ? 'confirmed' : 'declined'
              it.answered = true
              it.buttons = undefined
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'out',
                text: buttonId === 'confirm' ? 'أكد الطلب ✅' : 'اعتذر ❌',
                replyToWa: it.id,
              })
              const t = all((l) => {
                const v = tr(VARIETY[o.variety], l)
                const day = tr(PICKUP[o.pickup], l)
                return buttonId === 'confirm'
                  ? {
                      en: `✅ Salem confirmed your order: ${v} · ${o.kg} kg · pickup ${day}.`,
                      'ar-AE': `✅ سالم أكد طلبك: ${v} · ${o.kg} كيلو · استلام ${day}.`,
                      'ar-EG': `✅ سالم أكد طلبك: ${v} · ${o.kg} كيلو · استلام ${day}.`,
                      hi: `✅ सालिम ने आपका ऑर्डर कन्फ़र्म किया: ${v} · ${o.kg} किलो · ${day} को पिकअप।`,
                    }[l]
                  : {
                      en: `Salem can’t take this order right now: ${v} · ${o.kg} kg.`,
                      'ar-AE': `سالم يعتذر عن الطلب حالياً: ${v} · ${o.kg} كيلو.`,
                      'ar-EG': `سالم بيعتذر عن الطلب دلوقتي: ${v} · ${o.kg} كيلو.`,
                      hi: `सालिम अभी यह ऑर्डर नहीं ले सकते: ${v} · ${o.kg} किलो।`,
                    }[l]
              })
              s.messages.push({
                id: uid('m'),
                convId: it.link.convId,
                sender: 'system',
                ts: s.now,
                original: tr(t, b.lang),
                originalLang: b.lang,
                translations: t,
                channel: 'whatsapp',
                orderId: o.id,
              })
              log('order', `Salem ${o.status} order ${o.id} with one tap on WhatsApp → ${b.name} notified in the app.`)
            }
          })
        },


        patchMessage: (id, lang, text) =>
          set((st) => ({
            messages: st.messages.map((m) => {
              if (m.id !== id) return m
              const translations = { ...m.translations, [lang]: text }
              const conv = st.conversations.find((c) => c.id === m.convId)
              const buyerLang = st.buyers.find((b) => b.id === conv?.buyerId)?.lang ?? 'en'
              const done = !!translations[buyerLang] && !!translations['ar-AE']
              return { ...m, translations, untranslated: !done }
            }),
          })),

        patchUpdate: (id, lang, text) =>
          set((st) => ({
            updates: st.updates.map((u) => {
              if (u.id !== id) return u
              const translations = { ...u.translations, [lang]: text }
              return { ...u, translations, untranslated: !(translations.en && translations['ar-EG'] && translations.hi) }
            }),
          })),

        patchWa: (id, text, hint) =>
          set((st) => ({ wa: st.wa.map((w) => (w.id === id ? { ...w, text, hint: hint ?? w.hint, pendingTr: undefined } : w)) })),

        patchComment: (postId, commentId, lang, text) =>
          set((st) => ({
            updates: st.updates.map((u) =>
              u.id !== postId
                ? u
                : { ...u, comments: (u.comments ?? []).map((c) => (c.id === commentId ? { ...c, translations: { ...c.translations, [lang]: text } } : c)) },
            ),
          })),

        react: (postId, buyerId, emoji) =>
          mutate((s) => {
            const u = s.updates.find((x) => x.id === postId)!
            const r = (u.reactions ??= {})
            const list = (r[emoji] ??= [])
            r[emoji] = list.includes(buyerId) ? list.filter((b) => b !== buyerId) : [...list, buyerId]
          }, 0),

        comment: (postId, buyerId, text, translations) =>
          mutate((s, log) => {
            const u = s.updates.find((x) => x.id === postId)!
            const b = s.buyers.find((x) => x.id === buyerId)!
            const c = {
              id: uid('cm'),
              authorId: b.id,
              authorName: b.name,
              lang: b.lang,
              ts: s.now,
              original: text,
              translations: { ...(translations ?? {}), [b.lang]: text },
            }
            ;(u.comments ??= []).push(c)
            log('store', `${b.name} commented on a ${u.kind} post (${LANG_NAME[b.lang]}).`)
            if (u.farmId === FARMER_FARM) {
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                from: `🗨 ${b.name} · تعليق على منشورك`,
                text: c.translations['ar-AE'] ?? text,
                hint: c.translations.en,
                pendingTr: c.translations['ar-AE'] || b.lang === 'ar-AE' ? undefined : { from: b.lang, original: text },
              })
            }
          }, 1),

        publishPost: ({ kind, text, translations, voiceSeconds, photo, presetId }) =>
          mutate((s, log) => {
            const preset = presetId ? presetById(presetId) : undefined
            const body = preset?.t['ar-AE'] ?? text.trim()
            if (!body) return
            const known = preset?.t ?? (translations && Object.keys(translations).length > 1 ? translations : undefined)
            const audio = preset?.audio ?? (voiceSeconds ? { seconds: voiceSeconds } : undefined)
            if (audio) log('stt', `Speech-to-text (dialect: Emirati Arabic): «${body}»`)
            const summary = kind === 'harvest' ? extractSummary(body) : undefined
            if (summary) {
              publishHarvest(s, log, { body, known, audio, summary, photo, viaStudio: true })
              return
            }
            addPost(s, log, { kind: kind === 'harvest' ? 'diary' : kind, body, known, audio, photo })
            log('store', `Farm Studio: new ${kind === 'harvest' ? 'diary (no variety found)' : kind} post published.`)
          }),

        pinPost: (postId) =>
          mutate((s) => {
            for (const u of s.updates) if (u.farmId === FARMER_FARM) u.pinned = u.id === postId ? !u.pinned : false
          }, 0),

        setStage: (farmId, v, stage) =>
          mutate((s, log) => {
            const key = `${farmId}:${v}`
            s.stages[key] = stage
            s.status[key] = { ...s.status[key], status: STAGE_STATUS[stage] }
            log('store', `Ripeness journey: ${tr(VARIETY[v], 'en')} set to ${stage}.`)
            for (const a of s.adoptions.filter((x) => x.farmId === farmId && x.variety === v && x.status === 'approved')) {
              s.notifications.unshift({
                id: uid('n'),
                buyerId: a.buyerId,
                farmId,
                ts: s.now,
                read: false,
                text: all((l) => {
                  const st = tr(STAGE[stage], l).split(' (')[0]
                  const ready = stage === 'rutab' || stage === 'tamr'
                  return ready
                    ? { en: `🌴 Your palm #${a.palm} is ${st}: choose how to collect your dates.`, 'ar-AE': `🌴 نخلتك رقم ${a.palm} صارت ${st}: اختار كيف تستلم تمرك.`, 'ar-EG': `🌴 نخلتك رقم ${a.palm} بقت ${st}: اختار تستلم البلح إزاي.`, hi: `🌴 आपका पेड़ #${a.palm} अब ${st} है: खजूर लेने का तरीक़ा चुनिए।` }[l]
                    : { en: `🌴 Your palm #${a.palm} is now ${st}.`, 'ar-AE': `🌴 نخلتك رقم ${a.palm} صارت ${st}.`, 'ar-EG': `🌴 نخلتك رقم ${a.palm} بقت ${st}.`, hi: `🌴 आपका पेड़ #${a.palm} अब ${st} है।` }[l]
                }),
              })
              log('alert', `Palm #${a.palm} (${tr(VARIETY[v], 'en')}) is now ${stage} → ${s.buyers.find((b) => b.id === a.buyerId)?.name} notified.`)
            }
          }, 0),

        requestPalm: (buyerId, farmId, v) =>
          mutate((s, log) => {
            s.adoptions = s.adoptions.filter((a) => !(a.buyerId === buyerId && a.farmId === farmId))
            const a: Adoption = { id: uid('a'), buyerId, farmId, variety: v, ts: s.now, status: 'pending' }
            s.adoptions.push(a)
            const b = s.buyers.find((x) => x.id === buyerId)!
            // Adopting a palm means hearing about it: follow the farm too.
            if (!s.follows.some((f) => f.buyerId === buyerId && f.farmId === farmId))
              s.follows.push({ buyerId, farmId, source: 'search', since: s.now, alerts: [v] })
            log('store', `${b.name} asked to adopt a ${tr(VARIETY[v], 'en')} palm at ${farmName(s, farmId)}.`)
            if (farmId === FARMER_FARM) {
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                from: '🌴 طلب نخلة · palm request',
                text: `${b.name} (${LANG_NAME[b.lang]}) يبا يتبنى نخلة ${tr(VARIETY[v], 'ar-AE')} من مزرعتك هالموسم. نحفظ له ٥ كيلو من تمرها، ويتابعها من تحديثاتك. توافق؟`,
                hint: `${b.name} wants to adopt one of your ${tr(VARIETY[v], 'en')} palms this season. 5 kg of its dates are kept for them, and they follow it through your updates. Agree?`,
                buttons: [
                  { id: 'palm:yes', label: '✅ موافق' },
                  { id: 'palm:no', label: 'مب هالموسم' },
                ],
                palmId: a.id,
              })
              log('whatsapp', 'Palm request sent to Salem on WhatsApp with two reply buttons.')
            } else {
              // Only Salem's WhatsApp is part of the demo; the other farms answer at once.
              decidePalm(s, log, a, true)
              log('whatsapp', `Simulated: ${farmName(s, farmId)} approved the request on WhatsApp.`)
            }
          }, 0),

        dropPalm: (buyerId, farmId) =>
          mutate((s, log) => {
            const a = s.adoptions.find((x) => x.buyerId === buyerId && x.farmId === farmId)
            if (!a) return
            s.adoptions = s.adoptions.filter((x) => x !== a)
            for (const w of s.wa)
              if (w.palmId === a.id && w.buttons) {
                w.buttons = undefined
                w.answered = true
              }
            log('store', `${s.buyers.find((b) => b.id === buyerId)?.name} gave back ${a.palm ? `palm #${a.palm}` : 'the palm request'} at ${farmName(s, farmId)}.`)
          }, 0),

        choosePickup: (buyerId, farmId, method, city) =>
          mutate((s, log) => {
            const a = s.adoptions.find((x) => x.buyerId === buyerId && x.farmId === farmId)
            if (!a) return
            a.pickup = { method, city: method === 'delivery' ? city : undefined, ts: s.now }
            const b = s.buyers.find((x) => x.id === buyerId)!
            const where = method === 'delivery' && city ? ` to ${CITY_EN[city]}` : ''
            log('order', `${b.name} will get palm #${a.palm}’s share: ${PICKUP_EN[method]}${where}.`)
            if (farmId === FARMER_FARM)
              s.wa.push({
                id: uid('w'),
                ts: s.now,
                dir: 'in',
                text: `📦 صاحب النخلة رقم ${a.palm} (${b.name}) ${PICKUP_AR[method]}${method === 'delivery' && city ? ` إلى ${CITY_AR[city]}` : ''}. كلمه واتفقوا على اليوم.`,
                hint: `The owner of palm #${a.palm} (${b.name}) ${PICKUP_EN[method]}${where}. Message them to agree on the day.`,
              })
          }, 0),

        startLive: (source) =>
          mutate((s, log) => {
            s.live = { active: true, source, startedAt: s.now, interim: '', segments: [], reactions: [], viewers: [] }
            for (const f of s.follows.filter((f) => f.farmId === FARMER_FARM))
              s.notifications.unshift({
                id: uid('n'),
                buyerId: f.buyerId,
                farmId: FARMER_FARM,
                ts: s.now,
                read: false,
                text: all((l) => ({ en: '🔴 Salem is live from the grove', 'ar-AE': '🔴 سالم على الهواء من المزرعة', 'ar-EG': '🔴 سالم لايف من المزرعة', hi: '🔴 सालिम बाग़ से लाइव हैं' })[l]),
              })
            log('whatsapp', `Majlis Live started (${source === 'microphone' ? 'microphone' : 'demo voice'}). Followers notified; captions are translated per viewer.`)
          }, 0),

        liveInterim: (text) => set((st) => ({ live: { ...st.live, interim: text } })),

        liveSegment: (text) =>
          set((st) => ({ live: { ...st.live, interim: '', segments: [...st.live.segments, { id: uid('ls'), ts: Date.now(), original: text }] } })),

        liveReact: (buyerId, emoji) =>
          set((st) => ({ live: { ...st.live, reactions: [...st.live.reactions.slice(-30), { id: uid('r'), emoji, buyerId }] } })),

        endLive: () =>
          mutate((s, log) => {
            waLive?.stop()
            waLive = null
            if (!s.live.active) return
            const lines = s.live.segments.map((x) => x.original)
            if (lines.length)
              s.updates.push({
                id: uid('h'),
                farmId: FARMER_FARM,
                ts: s.now,
                kind: 'live',
                original: lines.join(' '),
                originalLang: 'ar-AE',
                translations: { 'ar-AE': lines.join(' ') },
                untranslated: true,
                audio: { seconds: Math.max(5, lines.join(' ').split(' ').length / 2) },
                transcript: lines,
                reactions: { '❤️': [...new Set(s.live.reactions.map((r) => r.buyerId))] },
              })
            log('store', `Majlis Live ended: ${lines.length} phrases saved as a replay post with transcript.`)
            s.live = { active: false, startedAt: 0, interim: '', segments: [], reactions: [], viewers: [] }
          }, 5),

        markRead: (buyerId) =>
          set((s) => ({ notifications: s.notifications.map((n) => (n.buyerId === buyerId ? { ...n, read: true } : n)) })),

        skipDay: () =>
          mutate((s, log) => {
            log('store', `⏩ Skipped 24 hours. WhatsApp window is now ${windowOpen(s) ? 'open' : 'closed'}.`)
          }, 60 * 24),

        reset: () => {
          localStorage.removeItem('nakhlati-demo')
          set(initial())
        },
      }
    },
    {
      name: 'nakhlati-demo',
      version: 3,
      migrate: () => initial() as unknown as Store,
      partialize: (s) => stripActions(s),
    },
  ),
)

/** A Majlis Live started from WhatsApp; it ends when the script does or when Salem ends it. */
let waLive: SpeechSession | null = null

function stripActions(s: Store | Data): Data {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(s)) if (typeof v !== 'function') out[k] = v
  return out as unknown as Data
}

function farmName(s: Data, id: string) {
  return s.farms.find((f) => f.id === id)?.name ?? id
}

export type { Data }

// handy for poking at the demo from the browser console
if (import.meta.env.DEV) (window as unknown as { nakhlati: typeof useStore }).nakhlati = useStore
