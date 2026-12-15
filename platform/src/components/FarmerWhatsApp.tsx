import { useEffect, useRef, useState } from 'react'
import { fmtDate, fmtTime } from '../data/i18n'
import { COMMAND_PRESETS, FARMER_PRESETS, FARMER_VOICE_DEMO } from '../data/phrases'
import type { T, WaItem } from '../data/types'
import { useAutoTranslate } from '../speech/useAutoTranslate'
import { InterpreterSheet } from './Interpreter'
import { useStore } from '../store'
import { cls, Icon, Voice } from './ui'

/** The farmer's side: a simulated WhatsApp chat with the Nakhlati bot. */
export function FarmerWhatsApp() {
  const st = useStore()
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)
  const [live, setLive] = useState(false)
  const [text, setText] = useState('')
  const [hints, setHints] = useState(true)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }) }, [st.wa.length])

  const target = replyTo ? st.wa.find((w) => w.id === replyTo) : undefined
  const send = (p: { text?: string; presetId?: string; voiceSeconds?: number; translations?: T }) => {
    st.farmerSend({ ...p, replyToWa: replyTo ?? undefined })
    setReplyTo(null)
    setText('')
    setSheet(false)
  }

  return (
    <div className="wa">
      <div className="wa-header">
        <Icon name="back" />
        <span className="wa-avatar">ن</span>
        <div className="grow">
          <strong>Nakhlati · نخلتي</strong>
          <div className="small">Business account · Oasis Farm</div>
        </div>
        <button className={cls('wa-hints', hints && 'on')} onClick={() => setHints(!hints)} title="Show English hints for the demo">
          EN
        </button>
      </div>
      <div className="wa-body">
        {st.wa.map((w, i) => {
          const prev = st.wa[i - 1]
          const newDay = !prev || new Date(prev.ts).toDateString() !== new Date(w.ts).toDateString()
          return (
            <div key={w.id}>
              {newDay && <div className="wa-day">{fmtDate(w.ts)}</div>}
              <WaBubble w={w} hints={hints} onReply={() => setReplyTo(w.id)} quoted={w.replyToWa ? st.wa.find((x) => x.id === w.replyToWa) : undefined} />
            </div>
          )
        })}
        <div ref={end} />
      </div>
      {target && (
        <div className="wa-replybar">
          <div className="wa-quote">
            <span className="small strong">Replying to</span>
            <span className="ar ellipsis" dir="rtl">
              {target.text}
            </span>
          </div>
          <button className="icon-btn" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
            ×
          </button>
        </div>
      )}
      <div className="wa-composer">
        <input
          value={text}
          dir="auto"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && send({ text })}
          placeholder="اكتب رسالة"
        />
        {text.trim() ? (
          <button className="wa-mic" onClick={() => send({ text })} aria-label="Send">
            <Icon name="send" size={20} />
          </button>
        ) : (
          <button className="wa-mic" onClick={() => setSheet(true)} aria-label="Record a voice note">
            <Icon name="mic" size={20} />
          </button>
        )}
      </div>
      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet wa-sheet" onClick={(e) => e.stopPropagation()}>
            <strong>Record a voice note</strong>
            <button
              className="preset preset-live"
              onClick={() => {
                setSheet(false)
                setLive(true)
              }}
            >
              <span>🎙 Speak now — live transcript and translation</span>
              <span className="small muted">Real speech recognition (Emirati Arabic) · or a demo voice</span>
            </button>
            <p className="small muted">
              Or pick a recorded demo note. {target ? 'It will be sent as a reply to the selected question.' : 'Harvest updates go to all followers; replies are routed to a buyer; commands run the farm page.'}
            </p>
            {(target ? (['reply', 'update', 'command'] as const) : (['command', 'update', 'reply'] as const)).map((kind) => (
                <div key={kind}>
                  <div className="sheet-group">{kind === 'update' ? 'Harvest updates' : kind === 'reply' ? 'Replies' : 'Voice commands · the farm page by voice'}</div>
                  {[...FARMER_PRESETS, ...COMMAND_PRESETS].filter((p) => p.kind === kind).map((p) => (
                    <button key={p.id} className="preset" onClick={() => send({ presetId: p.id })}>
                      <span className="ar" dir="rtl">
                        {p.t['ar-AE']}
                      </span>
                      <span className="small muted">
                        {p.label} · 0:{String(p.audio?.seconds ?? 0).padStart(2, '0')}
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            <p className="small muted">Or type in Arabic, e.g. «الفرض بعده خلال، بعد أسبوعين» or «نزّل عرض: …» — the assistant reads typed text too.</p>
          </div>
        </div>
      )}
      {live && (
        <InterpreterSheet
          from="ar-AE"
          to="en"
          title={target ? 'Voice reply' : 'Voice note'}
          demo={[FARMER_VOICE_DEMO['ar-AE']!]}
          sendLabel="Send voice note"
          onClose={() => setLive(false)}
          onSend={(r) => {
            send({ text: r.original, voiceSeconds: r.seconds, translations: r.translated ? { 'ar-AE': r.original, en: r.translated } : undefined })
            setLive(false)
          }}
        />
      )}
    </div>
  )
}

function WaBubble({ w, hints, onReply, quoted }: { w: WaItem; hints: boolean; onReply: () => void; quoted?: WaItem }) {
  const st = useStore()
  const canReply = w.dir === 'in' && !!w.link && !w.answered
  const p = w.pendingTr
  const auto = useAutoTranslate(w.id, p?.original ?? '', p?.from ?? 'en', 'ar-AE', !!p, (t) => st.patchWa(w.id, t, p!.from === 'en' ? p!.original : undefined), 'A buyer writing to a date farmer in Liwa')
  const shown = p ? auto.streaming || p.original : w.text
  return (
    <div className={cls('wa-row', w.dir)}>
      {canReply && w.dir === 'in' && (
        <button className="wa-swipe" onClick={onReply} title="Reply (swipe)">
          <Icon name="reply" size={16} />
        </button>
      )}
      <div className={cls('wa-bubble', w.dir, w.template && 'template')}>
        {w.template && <div className="wa-template-tag">Template message</div>}
        {w.from && <div className="wa-from">{w.from}</div>}
        {quoted && (
          <div className="wa-quoted">
            <span className="ar ellipsis" dir="rtl">
              {quoted.text}
            </span>
          </div>
        )}
        {w.audio ? (
          <>
            <Voice audio={w.audio} variant={w.dir === 'out' ? 'wa-out' : 'wa-in'} />
            <details className="wa-transcript" open={!!w.from}>
              <summary>Transcript</summary>
              <span className="ar" dir="rtl">
                {shown}
              </span>
            </details>
          </>
        ) : (
          <span className={cls('wa-text', !p && 'ar', auto.streaming && 'streaming')} dir={p && !auto.streaming ? 'auto' : 'rtl'}>
            {shown}
          </span>
        )}
        {p && <span className="wa-hint">{auto.busy ? '⏳ يترجم… translating' : '⚠ Offline: original shown, no live translator'}</span>}
        {hints && w.hint && <span className="wa-hint">{w.hint}</span>}
        <span className="wa-time">
          {fmtTime(w.ts)}
          {w.dir === 'out' && <span className="wa-ticks">✓✓</span>}
        </span>
        {w.link && w.answered && !w.link.orderId && <span className="wa-answered">✓ answered</span>}
      </div>
      {w.buttons && w.buttons.length > 0 && (
        <div className={cls('wa-buttons', w.answered && 'done')}>
          {w.buttons.map((b) => (
            <button key={b.id} disabled={w.answered} onClick={() => st.farmerButton(w.id, b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
