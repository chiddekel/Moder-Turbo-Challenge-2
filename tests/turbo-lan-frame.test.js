import test from 'node:test'
import assert from 'node:assert/strict'
import { readFrame, esc } from '../src/turbo/lan-frame.js'
import { race, tick, stages } from '../src/turbo/race.js'

const cfg = { manual: false, button: false }
const frame = (r, offset = 0) => JSON.stringify({ r, offset })

test('real race states pass, before, during and after the race', () => {
  for (const n of [1, 2, 4]) {
    const r = race(3, Array.from({ length: n }, () => cfg))
    assert.ok(readFrame(frame(r), stages.length))
    for (let i = 0; i < 60 * 40 && !r.done; i++) tick(r, r.players.map(() => 1), 1 / 60)
    assert.ok(readFrame(frame(r, n - 1), stages.length), 'after ' + (r.done ? 'finish' : '40 s'))
  }
})

test('the verified LAN XSS payload is rendered as text', () => {
  const r = race(0, [cfg])
  r.done = true
  r.players[0].end = `<img src=x onerror="document.title='xss-'+location.origin">`
  const ok = readFrame(frame(r), stages.length)
  assert.ok(ok)
  const html = esc(ok.r.players[0].end)
  assert.ok(!html.includes('<') && !html.includes('"'))
  assert.equal(html, '&lt;img src=x onerror=&quot;document.title=&#39;xss-&#39;+location.origin&quot;&gt;')
})

test('malformed frames are refused', () => {
  const good = () => race(0, [cfg, cfg])
  const bad = [
    'not json',
    JSON.stringify({ offset: 0 }),
    frame({ ...good(), i: stages.length }),
    frame({ ...good(), i: '0"><img>' }),
    frame({ ...good(), t: 'x' }),
    frame({ ...good(), players: [] }),
    frame({ ...good(), players: Array.from({ length: 5 }, (_, id) => ({ ...good().players[0], id: id % 4 })) }),
    frame(good(), 2),
  ]
  const field = (k, v) => {
    const r = good()
    r.players[1][k] = v
    return frame(r)
  }
  bad.push(field('id', '1'), field('rpm', '<b>'), field('gear', null), field('end', { x: 1 }),
    field('message', 'x'.repeat(65)), field('finish', '9'), field('config', null))
  for (const b of bad) assert.equal(readFrame(b, stages.length), null, b.slice(0, 120))
})
