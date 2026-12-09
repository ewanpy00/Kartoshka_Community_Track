/**
 * Server half of the speech & translation layer.
 *
 * Runs inside the Vite dev server (see vite.config.ts) so the Anthropic
 * credentials never reach the browser. One endpoint:
 *
 *   POST /api/translate  { text, from, to, context? }  → streamed text/plain
 *
 * Speech-to-text happens in the browser (Web Speech API); only the recognised
 * text is sent here. If no Anthropic credentials are configured the endpoint
 * answers 503 and the client falls back to the offline phrasebook.
 */
import Anthropic from '@anthropic-ai/sdk'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const MODEL = 'claude-opus-5-5'

const LANG_NAME: Record<string, string> = {
  en: 'English',
  'ar-AE': 'Emirati (Gulf) Arabic, as spoken in Liwa / Al Dhafra',
  'ar-EG': 'Egyptian Arabic',
  hi: 'Hindi (Devanagari script)',
}

// Frozen system prompt: stable so it can be cached across every request.
const SYSTEM = `You are the live interpreter inside Nakhlati, a platform that connects date farmers in Al Dhafra (UAE) with buyers.
You translate short spoken or written messages between Emirati Arabic, Egyptian Arabic, English and Hindi.

Output only the translation: no quotes, no notes, no transliteration of the whole sentence, no explanation.
Keep the speaker's tone and register. Translate dialect into the natural dialect of the target, not into formal Modern Standard Arabic, unless the target is English or Hindi.
If the input is a fragment of live speech, translate the fragment as it stands; do not complete or guess the rest of the sentence.

Date-farming glossary — follow it exactly:
- Variety names are never translated, only written in the target script: Khenaizi / خنيزي / ख़नेज़ी, Khalas / خلاص / ख़लास, Barhi / برحي / बरही, Lulu / لولو / लुलु, Fard / فرض / फ़र्द.
  Careful: خلاص as a variety name is "Khalas"; خلاص as a word can also mean "done / enough" — decide from context.
- Ripeness stages are distinct products with different prices. Keep the stage name and add a short gloss in English or Hindi:
  كمري kimri (green, unripe) · خلال khalal (crunchy, yellow or red) · رطب rutab (fresh, soft ripe dates) · تمر tamr (dried dates).
  Never translate رطب as just "dates".
- Keep vague quantities vague: محدودة → "limited", وايد / واجد → "plenty", شوي → "a little". Never invent kilograms or prices that were not said.
- Gulf words: باجر = tomorrow, الحين = now, هالأسبوع = this week, الياي = next, حياك / حياكم = you're welcome (come by), مب = not.
- Currency: درهم = dirham (AED).`

function langName(code: string) {
  return LANG_NAME[code] ?? code
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

let client: Anthropic | null = null
let unavailable: string | null = null

function getClient(): Anthropic | null {
  if (client || unavailable) return client
  try {
    // Resolves credentials from ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile.
    client = new Anthropic()
  } catch (e) {
    unavailable = e instanceof Error ? e.message : String(e)
  }
  return client
}

let verified: Promise<void> | null = null
/** One free metadata call so the UI knows up front whether live translation works. */
function verify() {
  verified ??= (async () => {
    const c = getClient()
    if (!c) return
    try {
      await c.models.retrieve(MODEL)
    } catch (e) {
      unavailable = e instanceof Error ? e.message : String(e)
      client = null
    }
  })()
  return verified
}

async function handleTranslate(req: IncomingMessage, res: ServerResponse) {
  const body = await readJson(req)
  const text = String(body.text ?? '').trim()
  const from = String(body.from ?? '')
  const to = String(body.to ?? '')
  const context = body.context ? String(body.context) : ''
  if (!text || !from || !to) {
    res.statusCode = 400
    res.end('text, from and to are required')
    return
  }
  const anthropic = getClient()
  if (!anthropic) {
    res.statusCode = 503
    res.end(`Claude is not configured: ${unavailable}`)
    return
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('X-Translation-Engine', MODEL)

  try {
    const stream = anthropic.beta.messages.stream({
      model: MODEL,
      max_tokens: 2000,
      // Short, latency-sensitive translations: low effort is enough.
      output_config: { effort: 'low' },
      // If a request is declined by a safety classifier, re-run it on Anthropic's recommended fallback.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [
        {
          role: 'user',
          content:
            `Translate from ${langName(from)} into ${langName(to)}.` +
            (context ? `\nContext (do not translate): ${context}` : '') +
            `\n\n<text>\n${text}\n</text>`,
        },
      ],
    })

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') res.write(event.delta.text)
    }
    // On stop_reason "refusal" (after fallbacks) nothing was written: the client keeps the original text.
    await stream.finalMessage()
    res.end()
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      unavailable = 'authentication failed'
      client = null
      if (!res.headersSent) res.statusCode = 503
    } else if (e instanceof Anthropic.RateLimitError) {
      if (!res.headersSent) res.statusCode = 429
    } else if (e instanceof Anthropic.APIError) {
      if (!res.headersSent) res.statusCode = 502
    } else {
      // e.g. no credentials could be resolved: switch the client to the offline phrasebook
      unavailable = e instanceof Error ? e.message : String(e)
      client = null
      if (!res.headersSent) res.statusCode = 503
    }
    res.end()
    console.error('[interpreter]', e instanceof Error ? e.message : e)
  }
}

export function interpreterPlugin(): Plugin {
  return {
    name: 'nakhlati-interpreter',
    configureServer(server) {
      server.middlewares.use('/api/translate', (req, res, next) => {
        if (req.method !== 'POST') return next()
        handleTranslate(req, res).catch((e) => {
          res.statusCode = 500
          res.end(String(e))
        })
      })
      server.middlewares.use('/api/status', (_req, res) => {
        void verify().then(() => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ translator: client && !unavailable ? MODEL : null, reason: unavailable }))
        })
      })
    },
  }
}
