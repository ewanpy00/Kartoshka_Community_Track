import test from 'node:test'
import assert from 'node:assert/strict'
import { parseArgs, validateTimeline, wavHeader } from './export-film.mjs'

test('the default and check-only commands cannot start rendering', () => {
  assert.equal(parseArgs([]).render, false)
  assert.equal(parseArgs(['--check']).render, false)
  assert.equal(parseArgs(['--render']).render, true)
  assert.throws(() => parseArgs(['--check', '--render']), /not both/)
  assert.throws(() => parseArgs(['--record']), /Unknown/)
})
test('rejects invalid or incomplete output settings', () => {
  for (const args of [
    ['--output'],
    ['--fps', '0'],
    ['--fps', '1.5'],
    ['--size', '1000x1000'],
    ['--size', '1921x1080'],
    ['--output', 'demo.webm'],
  ])
    assert.throws(() => parseArgs(args))
  assert.equal(parseArgs(['--fps', '24', '--size', '1280x720']).width, 1280)
})
test('the WAV header matches a stereo 48kHz 16-bit soundtrack', () => {
  const h = wavHeader(48000)
  assert.equal(h.length, 44)
  assert.equal(h.toString('ascii', 0, 4), 'RIFF')
  assert.equal(h.readUInt32LE(24), 48000)
  assert.equal(h.readUInt16LE(22), 2)
  assert.equal(h.readUInt16LE(34), 16)
  assert.equal(h.readUInt32LE(40), 192000)
  assert.equal(h.readUInt32LE(4), 192036)
  assert.throws(() => wavHeader(0))
  assert.throws(() => wavHeader(2 ** 32))
})
test('preflight rejects overlap, clipped audio and unsafe asset paths', () => {
  const cue = { src: '/audio/example.mp3', at: 0, ms: 1000 }
  const base = { duration: 2000, voices: [cue], sounds: [[50, 'tap']] }
  assert.doesNotThrow(() => validateTimeline(base))
  assert.throws(
    () => validateTimeline({ ...base, voices: [cue, { ...cue, at: 500 }] }),
    /Overlapping/,
  )
  assert.throws(
    () => validateTimeline({ ...base, voices: [{ ...cue, ms: 3000 }] }),
    /Invalid/,
  )
  assert.throws(
    () =>
      validateTimeline({
        ...base,
        voices: [{ ...cue, src: '/audio/../private.mp3' }],
      }),
    /Invalid/,
  )
  assert.throws(
    () => validateTimeline({ ...base, sounds: [[2100, 'tap']] }),
    /outside/,
  )
})
