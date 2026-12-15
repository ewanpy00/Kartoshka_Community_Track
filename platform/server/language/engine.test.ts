import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LanguageEngine } from './engine.ts'
import type { SpeechClient } from '../openrouter.ts'

function fixture(failSpeech = false) {
  const calls: { type: string; input: unknown }[] = []
  const client: SpeechClient = {
    async transcribe(audio) { calls.push({ type: 'stt', input: audio }); return 'مرحبا' },
    async structured<T>(_instruction: string, input: unknown): Promise<T> {
      calls.push({ type: 'translate', input })
      return { text: 'أهلاً بيك' } as T
    },
    async synthesize(text, voice, instructions) {
      calls.push({ type: 'tts', input: { text, voice, instructions } })
      if (failSpeech) throw new Error('TTS unavailable')
      return { data: 'YQ==', format: 'wav', mime_type: 'audio/wav', model: 'google/gemini-3.8-flash-tts', voice }
    },
  }
  return { engine: new LanguageEngine(client), calls }
}
const target = { language: 'ar', dialect: 'ar-EG', accent: 'Egyptian Arabic', voice: 'Kore' }

test('text workflow passes dialect to translation and accent to speech independently', async () => {
  const { engine, calls } = fixture()
  const result = await engine.render({ source: { text: 'مرحبا', language: 'ar', dialect: 'ar-AE' }, target, generate_audio: true })
  assert.equal(result.source_text, 'مرحبا')
  assert.equal(result.translated_text, 'أهلاً بيك')
  assert.equal(result.status, 'complete')
  assert.equal(result.audio?.format, 'wav')
  assert.deepEqual(calls.map(c => c.type), ['translate', 'tts'])
  assert.equal((calls[0].input as Record<string, unknown>).target_dialect, 'ar-EG')
  const speech = calls[1].input as { text: string; instructions: string }
  assert.equal(speech.text, result.translated_text)
  assert.match(speech.instructions, /Egyptian Arabic/)
  assert.match(speech.instructions, /ar-EG/)
})

test('audio workflow transcribes first and returns text without requesting optional audio', async () => {
  const { engine, calls } = fixture()
  const result = await engine.render({ source: { audio: { data: 'YQ==', format: 'wav' } }, target })
  assert.deepEqual(calls.map(c => c.type), ['stt', 'translate'])
  assert.equal(result.audio, null)
})

test('speech failure preserves translated text and can be retried independently', async () => {
  const failed = fixture(true)
  const result = await failed.engine.render({ source: { text: 'مرحبا' }, target, generate_audio: true })
  assert.equal(result.status, 'speech_failed')
  assert.equal(result.translated_text, 'أهلاً بيك')
  assert.equal(result.speech_error, 'TTS unavailable')
  const retry = fixture()
  await retry.engine.speech(result.translated_text, target)
  assert.deepEqual(retry.calls.map(c => c.type), ['tts'])
})

test('invalid input fails before making paid calls', async () => {
  const { engine, calls } = fixture()
  await assert.rejects(engine.render({ source: { text: 'hello', audio: { data: 'YQ==', format: 'wav' } }, target }), /exactly one/)
  await assert.rejects(engine.render({ source: { text: 'hello' }, target: { language: '' } }), /target.language/)
  await assert.rejects(engine.render({ source: { audio: { data: 'not-base64', format: 'wav' } }, target }), /base64/)
  assert.equal(calls.length, 0)
})

test('voice delivery directions reach speech unchanged and are bounded', async () => {
  const { engine, calls } = fixture()
  const delivery = 'An elderly Emirati man with a low, gently gravelly voice and natural local UAE pronunciation.'
  await engine.speech('الخنيزي رطب هالأسبوع وايد.', {
    language: 'ar', dialect: 'ar-AE', accent: 'Emirati Arabic', voice: 'Algenib', delivery,
  })
  const speech = calls[0].input as { text: string; voice: string; instructions: string }
  assert.equal(speech.voice, 'Algenib')
  assert.match(speech.instructions, /ar-AE/)
  assert.ok(speech.instructions.includes(delivery))
  await assert.rejects(engine.speech('مرحبا', { language: 'ar', delivery: 'x'.repeat(1001) }), /target.delivery/)
  assert.equal(calls.length, 1)
})
