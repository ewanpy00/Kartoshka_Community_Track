import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'
import { LanguageEngine, LanguageError, type LanguageSource, type LanguageTarget, type RenderInput } from './engine.ts'

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new LanguageError('Use application/json', 415)
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk)
    size += bytes.length
    if (size > 14_100_000) throw new LanguageError('Request exceeds the audio upload limit', 413)
    chunks.push(bytes)
  }
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body as Record<string, unknown>
  } catch { throw new LanguageError('A JSON object is required') }
}

/** Local development adapter for independently composable language workflows. */
export function languagePlugin(): Plugin {
  return {
    name: 'nakhlati-language-workflows',
    configureServer(server) {
      const engine = new LanguageEngine()
      server.middlewares.use('/api/language', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        void (async () => {
          if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
            throw new LanguageError('Cross-origin requests are disabled', 403)
          if (req.method !== 'POST') throw new LanguageError('Use POST', 405)
          const path = (req.url ?? '').split('?')[0]
          if (!['/render', '/speech', '/transcribe', '/translate'].includes(path)) throw new LanguageError('Workflow not found', 404)
          const body = await readBody(req)
          if (path === '/render') return engine.render(body as unknown as RenderInput)
          if (path === '/speech') return engine.speech(body.text as string, body.target as LanguageTarget)
          if (path === '/transcribe') return { text: await engine.transcribe(body.source as LanguageSource) }
          return { text: await engine.translate(body.text as string, (body.source ?? {}) as LanguageSource, body.target as LanguageTarget) }
        })().then(result => res.end(JSON.stringify(result))).catch(error => {
          res.statusCode = error instanceof LanguageError ? error.status : 502
          res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Language workflow failed' }))
        })
      })
    },
  }
}
