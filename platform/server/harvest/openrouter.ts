import { generationSchema, validate, type Schema } from './schema.ts'

export interface ModelClient {
  transcribe(audio: { data: string; format: string }, language: string | null): Promise<string>
  structured<T>(instruction: string, input: unknown, schema: Schema, name: string): Promise<T>
}

interface RouterResponse {
  text?: unknown
  error?: unknown
  choices?: { message?: { refusal?: unknown; content?: unknown } }[]
}

/** Keys remain on the server. Model IDs are selected through environment variables. */
export function openRouterClient(): ModelClient {
  async function request(path: string, body: unknown): Promise<RouterResponse> {
    const key = process.env.OPENROUTER_API_KEY
    if (!key) throw new Error('OPENROUTER_API_KEY is required')
    const response = await fetch(`https://openrouter.ai/api/v1/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    })
    // Upstream response bodies can contain submitted recordings or transcripts.
    if (!response.ok) throw new Error(`OpenRouter request failed (HTTP ${response.status})`)
    const result = await response.json() as RouterResponse
    if (result.error) throw new Error('OpenRouter returned an error')
    return result
  }
  function model(variable: string): string {
    const value = process.env[variable]
    if (!value) throw new Error(`${variable} is required`)
    return value
  }
  return {
    async transcribe(audio, language) {
      const result = await request('audio/transcriptions', {
        model: model('OPENROUTER_TRANSCRIPTION_MODEL'), input_audio: audio,
        ...(language ? { language } : {}),
      })
      if (typeof result.text !== 'string' || !result.text.trim()) throw new Error('No speech was transcribed')
      return result.text.trim()
    },
    async structured<T>(instruction: string, input: unknown, schema: Schema, name: string): Promise<T> {
      let correction = ''
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await request('chat/completions', {
          model: model('OPENROUTER_HARVEST_MODEL'),
          provider: { require_parameters: true },
          messages: [
            { role: 'system', content: instruction },
            { role: 'user', content: JSON.stringify({ input, validation_feedback: correction || null }) },
          ],
          response_format: { type: 'json_schema', json_schema: { name, strict: true, schema: generationSchema(schema) } },
        })
        try {
          const message = result.choices?.[0]?.message
          if (message?.refusal || typeof message?.content !== 'string') throw new Error('No structured response')
          const parsed: unknown = JSON.parse(message.content)
          validate(parsed, schema)
          return parsed as T
        } catch {
          correction = 'The previous response failed validation. Return a complete object matching the supplied JSON schema.'
        }
      }
      throw new Error('OpenRouter output failed schema validation after two attempts')
    },
  }
}
