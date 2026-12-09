import { dirOf, isArabic, LANG_NAME } from '../data/i18n'
import type { Lang } from '../data/types'
import { sttSupported } from '../speech/stt'
import { useEngine } from '../speech/translate'
import { useInterpreter } from '../speech/useInterpreter'
import { cls, Icon } from './ui'

export interface InterpreterResult {
  original: string
  translated: string
  seconds: number
  kind: 'microphone' | 'simulated'
}

/**
 * Record → live transcript → synchronous translation, in a bottom sheet.
 * Used by the buyer chat, the farmer's WhatsApp and the Farm Studio composer.
 */
export function InterpreterSheet({
  from,
  to,
  title,
  demo,
  sendLabel = 'Send',
  onSend,
  onClose,
}: {
  from: Lang
  to: Lang | null
  title: string
  /** sentences used by the “demo voice” button (no microphone needed) */
  demo: string[]
  sendLabel?: string
  onSend: (r: InterpreterResult) => void
  onClose: () => void
}) {
  const it = useInterpreter(from, to)
  const mic = sttSupported()
  const done = !it.listening && it.segments.length > 0 && !it.pending

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet interp" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <strong>{title}</strong>
          <EngineBadge />
        </div>
        <div className="interp-langs small">
          <span>🎙 {LANG_NAME[from]}</span>
          {to && (
            <>
              <span>→</span>
              <span>{LANG_NAME[to]}</span>
            </>
          )}
          {it.kind && <span className="muted">· {it.kind === 'microphone' ? 'microphone' : 'demo voice'}</span>}
        </div>

        <div className={cls('interp-stage', it.listening && 'live')}>
          {it.listening && <span className="rec-dot" />}
          {it.segments.length === 0 && !it.interim && (
            <span className="muted small">{it.listening ? 'Listening… start speaking.' : 'Press the mic to speak, or play the demo voice.'}</span>
          )}
          {it.segments.map((s) => (
            <div key={s.id} className="interp-seg">
              <span className={cls(isArabic(from) && 'ar')} dir={dirOf(from)}>
                {s.original}
              </span>
              {to && (
                <span className={cls('interp-tr', isArabic(to) && 'ar', !s.done && 'streaming')} dir={dirOf(to)}>
                  {s.translated || (s.done ? '— no translation available offline —' : '…')}
                </span>
              )}
            </div>
          ))}
          {it.interim && (
            <div className="interp-seg interim">
              <span className={cls(isArabic(from) && 'ar')} dir={dirOf(from)}>
                {it.interim}
              </span>
              {to && it.interimTr && (
                <span className={cls('interp-tr', isArabic(to) && 'ar')} dir={dirOf(to)}>
                  {it.interimTr}
                </span>
              )}
            </div>
          )}
        </div>
        {it.error && <p className="small error">{it.error}</p>}

        <div className="row gap">
          {it.listening ? (
            <button className="btn btn-primary grow" onClick={it.stop}>
              ■ Stop
            </button>
          ) : (
            <>
              {mic && (
                <button className="btn btn-ghost" onClick={() => it.start()} title="Record with the microphone">
                  <Icon name="mic" size={16} /> Speak
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => it.start(demo)} title="Play a recorded demo phrase">
                ▶ Demo voice
              </button>
              <button
                className="btn btn-primary grow"
                disabled={!done}
                onClick={() => onSend({ original: it.original, translated: it.translated, seconds: it.seconds, kind: it.kind ?? 'simulated' })}
              >
                {sendLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function EngineBadge() {
  const { claude, reason } = useEngine()
  if (claude === null) return <span className="engine">checking…</span>
  return claude ? (
    <span className="engine on" title="Free text is translated live by Claude">
      ● Claude · live
    </span>
  ) : (
    <span className="engine off" title={reason ?? 'Set ANTHROPIC_API_KEY to enable live translation'}>
      ● offline phrasebook
    </span>
  )
}
