// Reference traces of the campaign simulation (src/turbo/race.js) for the
// Rust port in desktop/sim. Prints JSON to stdout: per run the scripted
// inputs, a compact state row every tick and the full state every 60 ticks.
import { race, next, tick } from '../src/turbo/race.js'
import { curve } from '../src/route.js'
import { drive } from './turbo-driver.js'

const configs = [
  [{ manual: false, button: false }],
  [
    { manual: true, button: false },
    { manual: false, button: true },
  ],
  [
    { manual: false, button: false },
    { manual: true, button: true },
    { manual: false, button: true },
    { manual: true, button: false },
  ],
]
// Small deterministic generator, independent of the simulation's own.
function lcg(seed) {
  let s = seed >>> 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function keysFor(rng, config) {
  const gas = config.button ? 16 : 1
  let k = rng() < 0.88 ? gas : 0
  const steer = rng()
  if (steer < 0.3) k |= 4
  else if (steer < 0.6) k |= 8
  if (rng() < 0.08) k |= 2
  if (config.manual && rng() < 0.4) k |= 16 | (rng() < 0.7 ? 1 : 2)
  return k
}
const compact = (r) => [
  r.t,
  ...r.players.flatMap((p) => [p.z, p.x, p.v, p.dx, p.h, p.th, p.time, p.score]),
]
const runs = []
for (let i = 0; i < 8; i++)
  for (let c = 0; c < configs.length; c++) {
    const rng = lcg(1000 + i * 17 + c)
    const start = i
    let r = race(start, configs[c])
    const steps = [],
      rows = [],
      snaps = {}
    let noisy = configs[c].map(() => false),
      keys
    for (let n = 0; n < 9000; n++) {
      // Mostly the test driver (finishes stages), with bursts of random
      // input so crashes, verges and gear abuse are covered too.
      if (n % 12 === 0) noisy = configs[c].map(() => rng() < 0.1)
      keys = r.players.map((p, j) =>
        noisy[j] ? keysFor(rng, p.config) : drive(r, p),
      )
      let action
      if (r.done && r.pass && r.i < 7) action = 'next'
      else if (r.done) action = 'reset'
      else if (n === 700 || n === 760) action = 'pause'
      if (action === 'next') r = next(r)
      if (action === 'reset') r = race(start, r.players.map((p) => p.config))
      if (action === 'pause' && !r.done) r.paused = !r.paused
      tick(r, keys, 1 / 60)
      steps.push(action ? { keys, action } : { keys })
      rows.push(compact(r))
      if (n % 60 === 59) snaps[n] = JSON.parse(JSON.stringify(r))
    }
    runs.push({ start, configs: configs[c], steps, rows, snaps })
  }
const probes = []
for (let d = -2000; d < 27000; d += 37.25) probes.push([d, curve(d)])
process.stdout.write(JSON.stringify({ probes, runs }))
