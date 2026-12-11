import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { callbackUrl, setupEnvironment } from './whatsapp-dev.mjs'

async function temporary(t) {
  const root = await mkdtemp(join(tmpdir(), 'nakhlati-launcher-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, '.env.example'), 'OPENROUTER_API_KEY=\n')
  return root
}

test('setup preserves existing credentials and generates a stable verification token', async t => {
  const root = await temporary(t)
  await writeFile(join(root, '.env.local'), 'OPENROUTER_API_KEY=existing-key\nWHATSAPP_VERIFY_TOKEN=\n')
  await setupEnvironment(root)
  const first = await readFile(join(root, '.env.local'), 'utf8')
  assert.match(first, /OPENROUTER_API_KEY=existing-key/)
  assert.match(first, /WHATSAPP_VERIFY_TOKEN=[a-f0-9]{48}/)
  assert.match(first, /WHATSAPP_FARMERS=\{\}/)
  await setupEnvironment(root)
  assert.equal(await readFile(join(root, '.env.local'), 'utf8'), first)
})

test('callback URLs are derived from HTTPS endpoint origins', () => {
  assert.equal(callbackUrl('https://example.ngrok.app'), 'https://example.ngrok.app/webhooks/whatsapp')
  assert.equal(callbackUrl('http://localhost:8787'), null)
  assert.equal(callbackUrl('https://secret@example.ngrok.app'), null)
})

test('launcher prints the callback and stops the local service with a mocked ngrok agent', { timeout: 15_000 }, async t => {
  const root = await temporary(t)
  const probe = createServer()
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve))
  const port = probe.address().port
  await new Promise(resolve => probe.close(resolve))
  const fake = join(root, 'fake-ngrok')
  await writeFile(fake, '#!/usr/bin/env node\nconsole.log(JSON.stringify({msg:"started tunnel",url:"https://example.ngrok.app"}));\nsetInterval(()=>{},1000);\n', { mode: 0o700 })
  await writeFile(join(root, '.env.local'), `NGROK_AUTHTOKEN=mock-authtoken\nNGROK_BIN=${fake}\nWHATSAPP_PORT=${port}\n`)
  const wrapper = join(root, 'run.mjs')
  const moduleUrl = new URL('./whatsapp-dev.mjs', import.meta.url).href
  await writeFile(wrapper, `import {runDevelopment} from ${JSON.stringify(moduleUrl)}; await runDevelopment(${JSON.stringify(root)});`)
  const child = spawn(process.execPath, [wrapper, 'ngrok'], { stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  child.stdout.on('data', data => { output += data.toString() })
  child.stderr.on('data', data => { output += data.toString() })
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { clearInterval(poll); reject(new Error(output || 'No callback printed')) }, 8000)
      const poll = setInterval(() => {
        if (output.includes('https://example.ngrok.app/webhooks/whatsapp')) {
          clearTimeout(timeout); clearInterval(poll); resolve()
        }
      }, 50)
    })
    assert.equal(output.includes('mock-authtoken'), false)
    assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200)
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/harvests`)).status, 404)
    child.kill('SIGINT')
    const [code] = await once(child, 'exit')
    assert.equal(code, 0, output)
    await assert.rejects(fetch(`http://127.0.0.1:${port}/health`))
  } finally {
    if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit') }
  }
})
