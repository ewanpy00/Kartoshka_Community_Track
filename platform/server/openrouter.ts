import { generationSchema, validate, type Schema } from './structured.ts'

export interface ModelClient {
  transcribe(audio: { data: string; format: string }, language: string | null): Promise<string>
  structured<T>(instruction: string, input: unknown, schema: Schema, name: string): Promise<T>
}

export interface SpeechAudio {
  data: string
  format: 'wav'
  mime_type: 'audio/wav'
  model: string
  voice: string
}
export interface SpeechClient extends ModelClient {
  synthesize(text: string, voice: string, instructions: string): Promise<SpeechAudio>
}

interface RouterResponse {
  text?: unknown
  error?: unknown
  choices?: { message?: { refusal?: unknown; content?: unknown } }[]
}

/** Keys remain on the server. Model IDs are selected through environment variables. */
export function openRouterClient(textModelVariable = 'OPENROUTER_HARVEST_MODEL'): SpeechClient {
  async function requestResponse(path: string, body: unknown): Promise<Response> {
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
    return response
  }
  async function request(path: string, body: unknown): Promise<RouterResponse> {
    const response = await requestResponse(path, body)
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
    async synthesize(text, voice, instructions) {
      const speechModel = model('OPENROUTER_TTS_MODEL')
      const response = await requestResponse('audio/speech', {
        model: speechModel, input: text, voice, instructions,
        response_format: 'wav', output_delivery: 'stream',
      })
      const audio = Buffer.from(await response.arrayBuffer())
      if (audio.length <= 44 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE')
        throw new Error('OpenRouter did not return playable WAV audio')
      return { data: audio.toString('base64'), format: 'wav', mime_type: 'audio/wav', model: speechModel, voice }
    },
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
          model: model(textModelVariable),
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
