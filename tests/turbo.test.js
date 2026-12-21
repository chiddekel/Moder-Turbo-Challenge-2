import test from 'node:test'
import assert from 'node:assert/strict'
import {
  race,
  tick,
  decode,
  codes,
  gates,
  length,
  next,
  rank,
  objects,
  truck,
} from '../src/turbo/race.js'
const start = (i = 0, n = 1) =>
  race(
    i,
    Array.from({ length: n }, () => ({})),
  )
function run(r, key, n = 1) {
  while (n--) tick(r, [key], 1 / 60)
  return r.players[0]
}
test('AT-01 BR-01–04 acceleration, braking and manual controls', () => {
  const r = start(decode(''))
  const p = run(r, 1, 100)
  assert.ok(p.gear > 1 && p.time < 23)
  const v = p.v
  assert.ok(run(r, 2).v < v)
  for (const button of [true, false]) {
    const m = race(0, [{ manual: true, button }])
    assert.equal(run(m, button ? 16 : 1, 20).gear, 1)
    assert.equal(run(m, 17).gear, 2)
    assert.equal(run(m, 18).gear, 1)
  }
})
test('AT-02 AT-06 BR-05 BR-16', () => {
  for (const time of [4, 7]) {
    const r = start(),
      p = r.players[0]
    Object.assign(p, { z: 599.8, v: 40, time })
    r.paused = true
    const snapshot = structuredClone(r)
    run(r, 1, 90)
    assert.deepEqual(r, snapshot)
    r.paused = false
    run(r, 1, 60)
    assert.ok(Math.abs(p.time - time - 12) < 1e-8)
    assert.equal(p.gate, 1)
  }
})
test('AT-03 BR-06 BR-15', () => {
  const r = start()
  run(r, 1, 60)
  const p = run(r, 0, 1500)
  assert.ok(p.score > 0 && r.done && !r.pass)
})
test('AT-04 BR-09 collision and recovery', () => {
  const speeds = [0, 3].map((x) => {
    const r = start(),
      p = r.players[0]
    Object.assign(p, { z: 79, v: 42, x })
    run(r, 1)
    const v = p.v
    run(r, 1, 30)
    assert.ok(p.v > v)
    return v
  })
  assert.ok(speeds[0] < speeds[1])
})
test('AT-05 BR-08 BR-10 BR-11 BR-14', () => {
  assert.equal(decode(' firn  line '), 3)
  assert.equal(decode('wrong'), -1)
  codes.forEach((s, i) => assert.equal(decode(s), i))
  const steer = (i, x = 0) => {
    const r = start(i)
    Object.assign(r.players[0], { v: 30, x })
    return run(r, 9, 10)
  }
  assert.ok(steer(0).x > steer(3).x)
  assert.ok(steer(0, 6).v < steer(0).v)
  for (const [i, type] of [
    [5, 'incoming'],
    [6, 'time'],
    [7, 'turbo'],
  ])
    assert.ok(objects(i, 0).some((o) => o.type === type))
})
test('AT-07 AT-09 BR-07 BR-17–19', () => {
  for (const i of [0, 7]) {
    const r = start(i, 2),
      [a, b] = r.players
    a.time = 0.01
    Object.assign(b, { z: length(i) - 0.1, v: 60, gate: gates[i] })
    tick(r, [0, 1], 1 / 60)
    assert.ok(r.pass && !a.finish && b.finish && rank(r, b) === 1)
    if (i === 7) assert.equal(next(r), r)
    else assert.ok(next(r).players.every((p) => !p.end && p.time > 0))
  }
})

test('BR-07 BR-11 complete each course at 60 Hz with traffic avoidance', () => {
  for (let i = 0; i < 8; i++) {
    let r = race(i, [{}]),
      p = r.players[0]
    while (!r.done) {
      let o = objects(i, r.t)
        .filter(
          (o) =>
            o.z > p.z - 4 &&
            o.z < p.z + 65 &&
            ['car', 'incoming'].includes(o.type),
        )
        .sort((a, b) => a.z - b.z)[0]
      const d = (o ? (o.x >= 0 ? -2.45 : 2.45) : 0) - p.x - 0.17 * p.dx
      tick(r, [(p.v > 58 ? 0 : 1) | (d > 0.08 ? 8 : d < -0.08 ? 4 : 0)], 1 / 60)
    }
    assert.ok(r.pass, 'stage ' + i)
  }
})
test('D-01 zero at a gate and no coasting', () => {
  const r = start(),
    p = r.players[0]
  Object.assign(p, { z: 598.8, v: 72, time: 1 / 60 })
  run(r, 1, 2)
  assert.equal(p.gate, 0)
  assert.equal(p.time, 0)
  assert.equal(r.pass, false)
})
test('BR-02 BR-08 leave verge and sand from rest in both directions', () => {
  for (const i of [0, 4])
    for (const x of [-7, 7]) {
      const r = start(i),
        p = r.players[0]
      p.x = x
      run(r, x > 0 ? 5 : 9, 70)
      assert.ok(p.v > 0 && Math.abs(p.x) < 5.6)
    }
})
test('BR-08 BR-10 speed limits, corner drift and grip', () => {
  function probe(i, v) {
    const r = start(i),
      p = r.players[0]
    Object.assign(p, { z: 100, v })
    return run(r, 1)
  }
  assert.equal(probe(0, 82).v, 72)
  assert.equal(probe(1, 82).v, 82)
  assert.ok(Math.abs(probe(0, 65).dx) > Math.abs(probe(0, 30).dx))
  const braking = (i) => {
    const r = start(i)
    r.players[0].v = 40
    return run(r, 2, 10).v
  }
  assert.ok(braking(0) < braking(1) && braking(1) < braking(3))
})
test('BR-11 jump, ice, sand, truck, oil, water, time, turbo', () => {
  function cross(i, z = 140, x = 0, t = 0, time = 10) {
    const r = start(i),
      p = r.players[0]
    r.t = t
    Object.assign(p, { z: z - 0.2, x, v: 40, time })
    run(r, 1)
    return r
  }
  // The log: front axle first (nose up), then the car leaves the ground,
  // and it lands and settles.
  const forest = start(0),
    f = forest.players[0]
  Object.assign(f, { z: 136, v: 25, time: 20 })
  let nose = 0,
    flight = 0
  for (let k = 0; k < 180; k++) {
    tick(forest, [1], 1 / 60)
    if (!flight && f.th > nose) nose = f.th
    if (f.air) flight++
  }
  assert.ok(nose > 0.05, 'front axle lifts the nose before take-off')
  assert.ok(flight > 20 && flight < 90, 'a short flight: ' + flight)
  assert.ok(!f.air && Math.abs(f.h) < 0.02 && !f.slip)
  for (const i of [2, 3, 6]) assert.ok(cross(i).players[0].slip > 0)
  assert.ok(cross(4).players[0].v < 30)
  assert.ok(cross(5, 140, 0, 2.4).players[0].score >= 2500)
  assert.ok(cross(5, 140, 3, 2.4).players[0].v < 20)
  const marsh = cross(6, 290, -3, 0, 0.01)
  assert.ok(run(marsh, 1, 30).time > 3 && marsh.players[0].time < 4)
  assert.ok(cross(6, 290, -3, 0, 0.001).done)
  const storm = cross(7)
  assert.ok(run(storm, 1, 61).v > 82)
  assert.ok(run(storm, 1, 65).v <= 82)
})
test('motorway trucks shuttle between the kerbs without leaving the road', () => {
  const xs = []
  for (let t = 0; t <= 30; t += 0.05) xs.push(truck(t))
  const near = Math.min(...xs),
    far = Math.max(...xs)
  // Cab nose and rear wheels stay inside the kerbs (4.35 m, 0.65 m a unit).
  assert.ok(near * 0.65 - 3.4 >= -4.35 && far * 0.65 + 2.95 <= 4.35)
  // Never jumps: it moves at most its driving speed.
  for (let k = 1; k < xs.length; k++)
    assert.ok(Math.abs(xs[k] - xs[k - 1]) <= 2 * 0.05 + 1e-9)
  // In cab first, stop, reverse, stop, in again.
  const phases = []
  for (let k = 1; k < xs.length; k++) {
    const m = Math.sign(Math.round((xs[k] - xs[k - 1]) * 1e6))
    if (m !== phases.at(-1)) phases.push(m)
  }
  assert.deepEqual(phases.slice(0, 5), [-1, 0, 1, 0, -1])
  assert.equal(truck(0), far)
})
test('BR-15 distance points stop at expiry and finish', () => {
  const r = start(),
    p = r.players[0]
  Object.assign(p, { v: 72, time: 1 / 120 })
  run(r, 1)
  assert.ok(Math.abs(p.score - 6) < 1e-6)
  const s = start(),
    q = s.players[0]
  Object.assign(q, { v: 72, z: length(0) - 0.5, gate: gates[0] })
  run(s, 1)
  assert.equal(q.score, 5)
})
test('BR-18–19 overtaking, ties, group win and score carry', () => {
  const r = start(0, 3),
    [a, b, c] = r.players
  for (const p of [a, b, c])
    Object.assign(p, { z: length(0) - 2, v: 72, gate: gates[0] })
  c.z += 1
  c.v = 5
  assert.equal(rank(r, c), 1)
  for (let j = 0; j < 2; j++) tick(r, [1, 1, 0], 1 / 60)
  assert.equal(rank(r, a), 1)
  assert.equal(rank(r, b), 1)
  assert.equal(rank(r, c), 3)
  assert.ok(!r.done)
  run(r, 1, 60)
  assert.ok(r.done && r.pass)
  assert.deepEqual(
    next(r).players.map((p) => p.score),
    r.players.map((p) => p.score),
  )
})
