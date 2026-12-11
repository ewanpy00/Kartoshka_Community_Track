import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openRouterClient } from './openrouter.ts'
import { extractionSchema, generationSchema, translationSchema, validate } from './schema.ts'

test('OpenRouter adapter sends base64 transcription and retries invalid structured JSON', async t => {
  const saved = { ...process.env }
  t.after(() => {
    for (const name of ['OPENROUTER_API_KEY', 'OPENROUTER_TRANSCRIPTION_MODEL', 'OPENROUTER_HARVEST_MODEL']) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  })
  process.env.OPENROUTER_API_KEY = 'test-key'
  process.env.OPENROUTER_TRANSCRIPTION_MODEL = 'test/stt'
  process.env.OPENROUTER_HARVEST_MODEL = 'test/structured'
  const requests: { url: string; body: Record<string, any> }[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    requests.push({ url, body: JSON.parse(init.body as string) })
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer test-key')
    if (url.endsWith('audio/transcriptions')) return Response.json({ text: 'رطب خنيزي' })
    const content = requests.length === 2 ? '{"unexpected": true}' : '{"text":"Khenaizi rutab"}'
    return Response.json({ choices: [{ message: { content } }] })
  })
  const client = openRouterClient()
  assert.equal(await client.transcribe({ data: 'YQ==', format: 'wav' }, 'ar'), 'رطب خنيزي')
  const result = await client.structured<{ text: string }>('Translate', { text: 'رطب خنيزي' }, translationSchema, 'translation')
  assert.equal(result.text, 'Khenaizi rutab')
  assert.equal(requests.length, 3)
  assert.equal(requests[0].url, 'https://openrouter.ai/api/v1/audio/transcriptions')
  assert.deepEqual(requests[0].body.input_audio, { data: 'YQ==', format: 'wav' })
  assert.equal(requests[1].body.response_format.json_schema.strict, true)
  assert.equal(requests[1].body.provider.require_parameters, true)
  assert.ok(JSON.parse(requests[2].body.messages[1].content).validation_feedback)
})


test('generation schema omits expensive constraints while local validation retains them', () => {
  const generated = generationSchema(extractionSchema)
  const serialized = JSON.stringify(generated)
  for (const constraint of ['maxLength', 'minLength', 'maxItems', 'minimum']) {
    assert.equal(serialized.includes(`"${constraint}"`), false)
  }
  assert.equal(generated.additionalProperties, false)
  assert.deepEqual(generated.required, extractionSchema.required)
  assert.deepEqual(generated.properties?.items.items?.properties?.availability.enum,
    ['available', 'upcoming', 'sold_out', 'unknown'])
  assert.throws(() => validate({ text: 'x'.repeat(4001) }, translationSchema), /oversized/)
})
