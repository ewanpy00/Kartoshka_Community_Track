import { useEffect, useRef, useState } from 'react'
import { fmtDate, fmtTime, isArabic, LANG_NAME, PICKUP, tr, VARIETY } from '../data/i18n'
import { BUYER_QUESTIONS, BUYER_VOICE_DEMO } from '../data/phrases'
import type { Lang, Message, PickupDay, VarietyId } from '../data/types'
import { useStore } from '../store'
import { useAutoTranslate } from '../speech/useAutoTranslate'
import { ListenButton } from '../components/FarmPosts'
import { InterpreterSheet } from '../components/Interpreter'
import { cls, Icon, Txt, Voice } from '../components/ui'
import { farmById } from './Buyer'
import { go } from './router'

const msgText = (m: Message, lang: Lang) => tr(m.translations, lang) || m.original

/** Two panes on a wide screen: conversations on the left, the open chat on the right. */
export function MessagesPage({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const ui = st.ui[buyerId]
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const convs = st.conversations.filter((c) => c.buyerId === buyerId)
  const followedNoChat = st.follows.filter((f) => f.buyerId === buyerId && !convs.some((c) => c.farmId === f.farmId))
  const open = ui.convId && convs.some((c) => c.id === ui.convId) ? ui.convId : undefined

  return (
    <div className="container page messages-page">
      <div className={cls('messages', open && 'has-open')}>
        <aside className="conv-list">
          <div className="conv-list-head">
            <h1 className="page-title">Messages</h1>
            <span className="small muted">Farmers reply on WhatsApp · you read in {LANG_NAME[buyer.lang]}</span>
          </div>
          {convs.map((c) => {
            const msgs = st.messages.filter((m) => m.convId === c.id)
            const last = msgs[msgs.length - 1]
            const farm = farmById(st, c.farmId)
            return (
              <button key={c.id} className={cls('conv', open === c.id && 'on')} onClick={() => go({ screen: 'chats', convId: c.id })}>
                <span className="avatar">{farm.name[0]}</span>
                <span className="grow">
                  <span className="row between">
                    <strong>{farm.name}</strong>
                    <span className="small muted">{last ? fmtDate(last.ts) : ''}</span>
                  </span>
                  <span className="small muted ellipsis">{last ? <Txt t={msgText(last, buyer.lang)} lang={buyer.lang} /> : 'Say hello'}</span>
                </span>
              </button>
            )
          })}
          {followedNoChat.map((f) => (
            <button key={f.farmId} className="conv conv-new" onClick={() => st.openChat(buyerId, f.farmId)}>
              <span className="avatar avatar-ghost">+</span>
              <span className="grow">
                <strong>{farmById(st, f.farmId).name}</strong>
                <span className="small muted"> · start a chat</span>
              </span>
            </button>
          ))}
          {convs.length === 0 && followedNoChat.length === 0 && <p className="muted small">No chats yet. Open a farm and press “Message”.</p>}
        </aside>
        <section className="chat-pane">
          {open ? (
            <ChatView key={open} buyerId={buyerId} convId={open} />
          ) : (
            <div className="chat-empty">
              <Icon name="chat" size={40} />
              <strong>Pick a conversation</strong>
              <span className="small muted">Write or speak in {LANG_NAME[buyer.lang]}. The farmer gets it in Emirati Arabic on WhatsApp.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function ChatView({ buyerId, convId }: { buyerId: string; convId: string }) {
  const st = useStore()
  const conv = st.conversations.find((c) => c.id === convId)!
  const farm = farmById(st, conv.farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const msgs = st.messages.filter((m) => m.convId === convId).sort((a, b) => a.ts - b.ts)
  const [text, setText] = useState('')
  const [orderOpen, setOrderOpen] = useState(false)
  const [mic, setMic] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' })
  }, [msgs.length])

  const send = () => {
    if (!text.trim()) return
    st.buyerAsk(buyerId, farm.id, { text })
    setText('')
  }

  return (
    <div className="chat">
      <div className="chat-header">
        <button className="icon-btn chat-back" onClick={() => go({ screen: 'chats', convId: undefined })} aria-label="Back">
          <Icon name="back" />
        </button>
        <span className="avatar">{farm.name[0]}</span>
        <div className="grow">
          <button className="link-plain" onClick={() => go({ screen: 'farm', farmId: farm.id, farmTab: 'overview' })}>
            <strong>{farm.name}</strong>
          </button>
          <div className="small muted">
            {farm.farmer.split(' ')[0]} replies on WhatsApp · auto-translated to {LANG_NAME[buyer.lang]}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setOrderOpen(true)}>
          <Icon name="bag" size={16} /> Request an order
        </button>
      </div>
      <div className="chat-body" ref={body}>
        {msgs.map((m, i) => {
          const prev = msgs[i - 1]
          const newDay = !prev || new Date(prev.ts).toDateString() !== new Date(m.ts).toDateString()
          return (
            <div key={m.id}>
              {newDay && <div className="day-sep">{fmtDate(m.ts)}</div>}
              <ChatBubble m={m} lang={buyer.lang} farmer={farm.farmer.split(' ')[0]} />
            </div>
          )
        })}
      </div>
      <div className="quick">
        {BUYER_QUESTIONS.map((q) => (
          <button key={q.id} className="chip chip-suggest" onClick={() => st.buyerAsk(buyerId, farm.id, { questionId: q.id })}>
            <Txt t={q.t} lang={buyer.lang} />
          </button>
        ))}
      </div>
      <div className="composer">
        <input
          value={text}
          dir="auto"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder={isArabic(buyer.lang) ? 'اكتب رسالة…' : buyer.lang === 'hi' ? 'संदेश लिखें…' : 'Ask about the harvest…'}
        />
        <button className="icon-btn" onClick={() => setMic(true)} aria-label="Speak" title={`Speak — ${farm.farmer.split(' ')[0]} gets it in Emirati Arabic`}>
          <Icon name="mic" />
        </button>
        <button className="icon-btn send" onClick={send} aria-label="Send" disabled={!text.trim()}>
          <Icon name="send" />
        </button>
      </div>
      {mic && (
        <InterpreterSheet
          from={buyer.lang}
          to={buyer.lang === 'ar-AE' ? null : 'ar-AE'}
          title={`Speak to ${farm.farmer.split(' ')[0]}`}
          demo={[BUYER_VOICE_DEMO[buyer.lang]!]}
          sendLabel="Send voice message"
          onClose={() => setMic(false)}
          onSend={(r) => {
            st.buyerAsk(buyerId, farm.id, {
              text: r.original,
              voiceSeconds: r.seconds,
              translations: r.translated ? { [buyer.lang]: r.original, 'ar-AE': r.translated } : undefined,
            })
            setMic(false)
          }}
        />
      )}
      {orderOpen && <OrderSheet buyerId={buyerId} farmId={farm.id} onClose={() => setOrderOpen(false)} />}
    </div>
  )
}

function ChatBubble({ m, lang, farmer }: { m: Message; lang: Lang; farmer: string }) {
  const st = useStore()
  const [orig, setOrig] = useState(false)
  const mine = m.sender === 'buyer'
  const have = m.originalLang === lang ? m.original : m.translations[lang]
  const auto = useAutoTranslate(m.id, m.original, m.originalLang, lang, !mine && !have, (t) => st.patchMessage(m.id, lang, t), `Chat between a date farmer and a buyer`)
  const order = m.orderId ? st.orders.find((o) => o.id === m.orderId) : undefined
  if (m.sender === 'system')
    return (
      <div className="bubble-system">
        <Txt t={msgText(m, lang)} lang={lang} />
      </div>
    )
  return (
    <div className={cls('bubble-row', mine ? 'mine' : 'theirs')}>
      <div className={cls('bubble', mine ? 'b-mine' : m.sender === 'assistant' ? 'b-ai' : 'b-farmer')}>
        {m.sender === 'assistant' && (
          <div className="bubble-tag">🤖 Assistant · {m.aiKind === 'handoff' ? 'passed to the farmer' : 'answered from farm data'}</div>
        )}
        {m.sender === 'farmer' && <div className="bubble-tag">{farmer} · via WhatsApp</div>}
        {m.audio && <Voice audio={m.audio} />}
        {mine ? (
          <Txt t={m.original} lang={lang} />
        ) : have ? (
          <Txt t={have} lang={lang} />
        ) : auto.streaming ? (
          <span className="streaming">
            <Txt t={auto.streaming} lang={lang} />
          </span>
        ) : (
          <>
            <span className={cls(isArabic(m.originalLang) && 'ar')} dir="auto">
              {m.original}
            </span>
            <span className="note">{auto.busy ? 'Translating…' : '⚠ Offline: no live translator, showing the original.'}</span>
          </>
        )}
        {m.audio && mine && m.translations['ar-AE'] && <span className="note">Salem hears: «{m.translations['ar-AE']}»</span>}
        {order && (
          <div className="order-inline">
            <StatusPillOrder status={order.status} />
          </div>
        )}
        {!mine && m.sender === 'farmer' && <ListenButton text={have} lang={lang} />}
        {!mine && m.sender === 'farmer' && have && m.originalLang !== lang && (
          <>
            <button className="link small" onClick={() => setOrig(!orig)}>
              {orig ? 'Hide original' : 'Show original'}
            </button>
            {orig && (
              <div className="original">
                <span className="ar" dir="rtl">
                  {m.original}
                </span>
                <span className="small muted">
                  {LANG_NAME[m.originalLang]}
                  {m.audio ? ' · voice transcript' : ''}
                </span>
              </div>
            )}
          </>
        )}
        <span className="bubble-time" dir="ltr">
          {fmtTime(m.ts)}
        </span>
      </div>
    </div>
  )
}

export function StatusPillOrder({ status }: { status: string }) {
  const label = { requested: 'Waiting for the farmer', confirmed: 'Confirmed', declined: 'Declined', completed: 'Picked up' }[status]
  return <span className={cls('pill', `pill-order-${status}`)}>{label}</span>
}

function OrderSheet({ buyerId, farmId, onClose }: { buyerId: string; farmId: string; onClose: () => void }) {
  const st = useStore()
  const farm = farmById(st, farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const options = farm.varieties.filter((v) => ['ready', 'ripening'].includes(st.status[`${farmId}:${v}`]?.status ?? ''))
  const [v, setV] = useState<VarietyId | undefined>(options.find((x) => st.status[`${farmId}:${x}`]?.status === 'ready') ?? options[0])
  const [kg, setKg] = useState(5)
  const [day, setDay] = useState<PickupDay>('sat')
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <strong>Request an order from {farm.name}</strong>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="small muted">No payment yet — {farm.farmer.split(' ')[0]} confirms on WhatsApp and you pay at pickup.</p>
        <div className="field">
          <label>Variety</label>
          <div className="row gap wrap">
            {options.map((x) => (
              <button key={x} className={cls('chip chip-select', v === x && 'on')} onClick={() => setV(x)}>
                <Txt t={VARIETY[x]} lang={buyer.lang} /> · {st.status[`${farmId}:${x}`]?.status === 'ready' ? 'ready' : 'pre-order'}
              </button>
            ))}
            {options.length === 0 && <span className="muted small">Nothing in season right now.</span>}
          </div>
        </div>
        <div className="field">
          <label>Quantity</label>
          <div className="stepper">
            <button onClick={() => setKg(Math.max(1, kg - 1))}>−</button>
            <span>{kg} kg</span>
            <button onClick={() => setKg(Math.min(50, kg + 1))}>+</button>
          </div>
        </div>
        <div className="field">
          <label>Pickup</label>
          <div className="row gap">
            {(['thu', 'fri', 'sat'] as PickupDay[]).map((d) => (
              <button key={d} className={cls('chip chip-select', day === d && 'on')} onClick={() => setDay(d)}>
                <Txt t={PICKUP[d]} lang={buyer.lang} />
              </button>
            ))}
          </div>
        </div>
        <button
          className="btn btn-primary btn-block"
          disabled={!v}
          onClick={() => {
            if (!v) return
            st.buyerOrder(buyerId, farmId, v, kg, day)
            onClose()
          }}
        >
          Send request
        </button>
      </div>
    </div>
  )
}
