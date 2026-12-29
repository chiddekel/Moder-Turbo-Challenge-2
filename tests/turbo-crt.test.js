import test from 'node:test'
import assert from 'node:assert/strict'
import { powerCurve, OFF_MS } from '../src/turbo/crt.js'

test('switching on warms up and degausses, then settles', () => {
  const p = { on: 1000, off: 0 }
  const start = powerCurve(1000, p), later = powerCurve(4000, p)
  assert.equal(start.light, 0)
  assert.ok(start.degauss > 0.99 && later.degauss < 0.01)
  assert.equal(later.light, 1)
  assert.deepEqual([later.v, later.h], [1, 1])
})

test('switching off collapses to a line, then a dot', () => {
  const p = { on: 0, off: 5000 }
  const line = powerCurve(5000 + OFF_MS * 0.33, p), dot = powerCurve(5000 + OFF_MS, p)
  assert.ok(line.v < 0.02 && line.h > 0.99)
  assert.ok(dot.v < 0.02 && dot.h < 0.05)
})

import { emitted, windowFor, BEAM, PHOSPHOR } from '../src/turbo/crt.js'
test('a whole-field window shows every point of the raster equally bright', () => {
  for (const channel of PHOSPHOR)
    for (const [, tau] of channel)
      for (const u of [0, 1e-5, 0.2, 0.6, 0.999].map((f) => f * BEAM.field)) assert.ok(Math.abs(emitted(u, BEAM.field, tau) - 1) < 1e-9, `${tau} ${u}`)
})
test('a short window (fast display) shows the beam where it just passed', () => {
  const w = 1 / 240,
    tau = PHOSPHOR[1][0][1]
  assert.ok(emitted(0.001, w, tau) > 3, 'freshly drawn band is bright')
  assert.ok(emitted(0.015, w, tau) < 0.2, 'band drawn a field ago has faded')
})
test('the window is whole fields below 100 Hz and one frame above', () => {
  assert.equal(windowFor(1 / 60), BEAM.field)
  assert.equal(windowFor(1 / 30), 2 * BEAM.field)
  assert.ok(Math.abs(1 / BEAM.field - 59.83) < 0.01, 'NTSC 240p field rate')
  assert.equal(windowFor(1 / 144), 1 / 144)
  assert.equal(BEAM.lines * BEAM.line < BEAM.field, true)
})

import { nextScreen } from '../src/turbo/crt.js'
test('the C key steps CRT, CRT2, off and back to CRT', () => {
  let s = { on: true, model: 'crt' }
  const seen = []
  for (let i = 0; i < 4; i++) {
    s = nextScreen(s.on, s.model)
    seen.push(s.on ? s.model : 'off')
  }
  assert.deepEqual(seen, ['crt2', 'off', 'crt', 'crt2'])
})
