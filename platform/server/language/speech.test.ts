import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openRouterClient } from '../openrouter.ts'

test('speech adapter sends direction separately and verifies a playable WAV container', async t => {
  const variables = ['OPENROUTER_API_KEY', 'OPENROUTER_TTS_MODEL']
  const previous = variables.map(key => process.env[key])
  t.after(() => variables.forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key]
    else process.env[key] = previous[index]
  }))
  process.env.OPENROUTER_API_KEY = 'test-key'
  process.env.OPENROUTER_TTS_MODEL = 'google/gemini-3.8-flash-tts'
  const wav = Buffer.alloc(46)
  wav.write('RIFF', 0)
  wav.write('WAVE', 8)
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/audio/speech')
    const body = JSON.parse(init.body as string)
    assert.equal(body.model, 'google/gemini-3.8-flash-tts')
    assert.equal(body.input, 'أهلاً')
    assert.equal(body.instructions, 'Egyptian accent')
    assert.equal(body.response_format, 'wav')
    return new Response(wav)
  })
  const result = await openRouterClient().synthesize('أهلاً', 'Kore', 'Egyptian accent')
  assert.deepEqual(Buffer.from(result.data, 'base64'), wav)
  assert.equal(result.mime_type, 'audio/wav')
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'empty audio' }))
  await assert.rejects(openRouterClient().synthesize('أهلاً', 'Kore', 'Egyptian accent'), /playable WAV/)
})
