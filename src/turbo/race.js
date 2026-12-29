import { curve } from '../route.js'
export const stages = [
  'Forest',
  'Night',
  'Fog',
  'Snow',
  'Desert',
  'Motorway',
  'Marsh',
  'Storm',
]
export const codes = [
  '',
  'LANTERN',
  'GREY VEIL',
  'FIRN LINE',
  'SAND DUNE',
  'FAST LANE',
  'REED BED',
  'THUNDER',
]
export const decode = (s) =>
  codes.indexOf(s.trim().toUpperCase().replace(/\s+/g, ' '))
export const gates = [5, 7, 8, 6, 10, 8, 10, 6]
export const model = (i) => (i % 2 ? 'Falco R' : 'Corsa 6S')
export const length = (i) => (gates[i] + 1) * 600
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
// Distances on Strada's 24 km spline. Gate spacing stays in metres.
// Snow climbs into the 16.0–18.3 km firn band; Desert stays on the dry lowland.
export const starts = [3890, 960, 11200, 15200, 8600, 7300, 2950, 18400]
export const distance = (i, z) => starts[i] + z
// Motorway trucks shuttle across the road and never leave it: past the
// kerbs there is only the drop. From one kerb they drive cab first to the
// other, stop, back up trailer first, stop, and drive in again. Turn points
// come from the road (kerb 4.35 m from the centre, src/road.js) and the
// truck as drawn in route-props.js (cab nose 3.4 m ahead of its centre,
// rear wheels 2.95 m behind), in race units (0.65 m each).
const KERB = 4.35 - 0.1,
  UNIT = 0.65,
  NEAR = -(KERB - 3.4) / UNIT, // cab nose at the far kerb
  FAR = (KERB - 2.95) / UNIT, // trailer wheels at the near kerb
  AHEAD = 2, // units/s driving in
  BACK = 1.5, // units/s reversing
  HALT = 1.5 // s stopped at each kerb
export function truck(t) {
  const span = FAR - NEAR,
    go = span / AHEAD,
    back = span / BACK,
    period = go + back + 2 * HALT,
    s = ((t % period) + period) % period
  if (s < go) return FAR - AHEAD * s
  if (s < go + HALT) return NEAR
  if (s < go + HALT + back) return NEAR + BACK * (s - go - HALT)
  return FAR
}
export function objects(i, t) {
  const list = []
  for (let n = 0; n < length(i) / 150; n++) {
    const x = [0, -3, 3, 0, 3, -3][n % 6],
      z = 140 + n * 150
    const kind = [
      ['log', 'water'],
      ['water'],
      ['water'],
      ['ice', 'bush'],
      ['sand'],
      ['truck'],
      ['oil', 'time', 'water'],
      ['turbo', 'water'],
    ][i]
    if (i !== 5 || n % 3 === 0)
      list.push({
        z,
        x: i === 5 ? truck(t + n * 0.6) : x,
        type: kind[n % kind.length],
      })
    if (i === 0 && n % 2 === 0) list.push({ z: z + 13, x, type: 'water' })
    const incoming = i === 5 && n % 2 === 0
    if (i === 5 || n % 2 === 0)
      list.push({
        type: incoming ? 'incoming' : 'car',
        speed: incoming ? -32 : 17 + (n % 4) * 3,
        variant: 3 + (n % 3),
        tint: [4, 0, 6, 2, 7][n % 5],
        x: incoming ? -3 : i === 5 ? 3 : -x,
        z:
          (((n * 150 + 80 + t * (incoming ? -32 : 17 + (n % 4) * 3)) %
            length(i)) +
            length(i)) %
          length(i),
      })
  }
  return list
}
// Body over the logs. The car is a rigid body on two axles; each axle is a
// quarter car: the wheel has its own mass on the tyre, the body rides on
// spring, damper and a rubber bump stop. A log lifts the front tyre first,
// so the nose kicks up, then the rear; wheels can leave the ground and the
// body flies, pitches and lands under the same equations. Hub positions
// are Strada's (src/ride.js), weight share and wheel radius its chassis
// setup (src/chassis.js): Corsa 6S, Falco R.
export const bodies = [
  { front: 1.202, rear: 1.338, radius: 0.352, share: 0.421 },
  { front: 1.317, rear: 1.453, radius: 0.364, share: 0.438 },
]
const LOG = 0.175, // log radius, as drawn in route-props.js: its top meets the hubs
  G = 9.81,
  UNSPRUNG = 0.12, // wheel, hub and brake share of the mass
  SAG = 0.1, // static spring deflection: about 1.6 Hz body bounce
  DAMP = 9, // about 0.45 of critical damping
  BLOW = 1.5, // damper blow-off speed, m/s
  STOP = 0.12, // spring travel before the bump stop
  DROOP = 0.12, // travel to full extension
  TYRE = 0.018, // static tyre deflection
  PATCH = 0.09 // half contact length: the tyre envelops the log
// Ground under one tyre: the wheel centre lift over a lying log, averaged
// along the contact patch.
function over(logs, z, r) {
  let lift = 0
  for (const zz of [z - PATCH, z, z + PATCH])
    for (const o of logs) {
      const reach = LOG + r,
        dz = zz - o.z
      if (Math.abs(dz) < reach)
        lift += Math.max(0, LOG + Math.sqrt(reach * reach - dz * dz) - r) / 3
    }
  return lift
}
// One axle for one substep h: returns the spring force on the body per
// unit of car mass. x is the body's axle point, vx its vertical speed;
// the wheel state lives in p under the given keys.
function corner(p, wheel, speed, share, ground, rise, x, vx, h) {
  const sprung = share * (1 - UNSPRUNG),
    unsprung = share * UNSPRUNG
  let y = p[wheel],
    u = p[speed]
  // Full extension: the wheel hangs from the body.
  if (y < x - DROOP) {
    y = x - DROOP
    u = Math.max(u, vx)
  }
  const c = y - x,
    rate = u - vx
  let spring =
    sprung * (G * (1 + c / SAG) + DAMP * Math.max(-BLOW, Math.min(BLOW, rate)))
  // Rubber bump stop: stiff, and it soaks up the blow.
  if (c > STOP)
    spring += sprung * (G * ((c - STOP) / 0.02) + 40 * Math.max(0, rate))
  spring = Math.max(0, spring)
  const d = ground - y
  const tyre =
    d > -TYRE ? share * (G * (1 + d / TYRE) + 30 * (rise - u) * (d > 0)) : 0
  u += ((Math.max(0, tyre) - spring) / unsprung - G) * h
  y += u * h
  p[wheel] = y
  p[speed] = u
  p.contact += d > -TYRE
  return spring
}
function bounce(p, car, logs, from, dt) {
  const wb = car.front + car.rear,
    a = wb * (1 - car.share), // centre of mass to front axle
    b = wb * car.share
  const near = logs.some(
    (o) => o.z > from - car.rear - 1 && o.z < p.z + car.front + 1,
  )
  const moving =
    Math.abs(p.h) +
    Math.abs(p.th) +
    Math.abs(p.vh) +
    Math.abs(p.w) +
    Math.abs(p.yf) +
    Math.abs(p.yr) +
    Math.abs(p.uf) +
    Math.abs(p.ur)
  if (!near && moving < 1e-4) {
    p.h = p.th = p.vh = p.w = p.yf = p.yr = p.uf = p.ur = 0
    p.air = false
    return
  }
  const steps = 16,
    h = dt / steps
  for (let n = 1; n <= steps; n++) {
    const z = from + ((p.z - from) * n) / steps
    const gf = over(logs, z + car.front, car.radius),
      gr = over(logs, z - car.rear, car.radius)
    p.contact = 0
    const ff = corner(
        p,
        'yf',
        'uf',
        car.share,
        gf,
        (gf - p.gf) / h,
        p.h + a * p.th,
        p.vh + a * p.w,
        h,
      ),
      fr = corner(
        p,
        'yr',
        'ur',
        1 - car.share,
        gr,
        (gr - p.gr) / h,
        p.h - b * p.th,
        p.vh - b * p.w,
        h,
      )
    p.gf = gf
    p.gr = gr
    const body = 1 - UNSPRUNG
    p.vh += ((ff + fr) / body - G) * h
    p.w += ((ff * a - fr * b) / (body * a * b)) * h
    p.h += p.vh * h
    p.th += p.w * h
    p.air = !p.contact
  }
}
// Pose for the renderer at the car origin (between the hubs): the wheels
// set the height and pitch of the whole car, the body moves on its springs
// above them (pitch nose up and heave), so the axles visibly work.
export function pose(i, p) {
  const car = bodies[i % 2],
    wb = car.front + car.rear,
    a = wb * (1 - car.share)
  const wheels = p.yr + ((p.yf - p.yr) * car.rear) / wb,
    tilt = (p.yf - p.yr) / wb,
    body = p.h + (a - car.front) * p.th
  return {
    height: wheels,
    pitch: tilt,
    body: p.th - tilt,
    heave: body - wheels,
  }
}
export function race(i, configs, previous = []) {
  return {
    i,
    t: 0,
    paused: false,
    players: configs.map((config, id) => ({
      config,
      id,
      z: 0,
      x: configs.length === 1 ? 0 : (id - (configs.length - 1) / 2) * 2.3,
      v: 0,
      dx: 0,
      time: 23 - i * 0.5,
      score: previous[id]?.score || 0,
      gear: 1,
      rpm: 900,
      gate: 0,
      h: 0,
      vh: 0,
      th: 0,
      w: 0,
      gf: 0,
      gr: 0,
      yf: 0,
      yr: 0,
      uf: 0,
      ur: 0,
      contact: 2,
      air: false,
      slip: 0,
      turbo: 0,
      hit: 0,
      event: 0,
      message: '',
      until: 0,
    })),
  }
}
export function next(r) {
  if (!r.done || !r.pass || r.i === 7) return r
  return race(
    r.i + 1,
    r.players.map((p) => p.config),
    r.players,
  )
}
export function rank(r, p) {
  return (
    1 +
    r.players.filter(
      (q) => q.z > p.z || (q.finish && p.finish && q.finish < p.finish),
    ).length
  )
}
function notice(p, t, msg, sound) {
  p.message = msg
  p.until = t + 1.4
  p.sound = sound
  p.event++
}
export function tick(r, inputs, dt) {
  if (r.done || r.paused) return
  r.t += dt
  const { i, t } = r,
    items = objects(i, t)
  for (const p of r.players) {
    if (p.end) continue
    const key = inputs[p.id] || 0,
      up = !!(key & 1),
      down = !!(key & 2),
      fire = !!(key & 16)
    const button = p.config.button,
      gas = button ? fire : up
    const shift = button || fire ? Number(up) - Number(down) : 0
    const top = i % 2 ? 82 : 72
    if (p.config.manual) {
      if (shift && shift !== p.last) p.gear = clamp(p.gear + shift, 1, 6)
    } else p.gear = clamp(1 + Math.floor((p.v * 6) / top), 1, 6)
    p.brake = down ? 1 : 0
    p.last = shift
    const limit = (top * p.gear) / 6
    p.rpm = Math.round(900 + 7100 * Math.min(1, p.v / limit))
    const grip =
      (i % 2 ? 0.83 : 1) *
      (p.slip > t ? 0.48 : i === 3 ? 0.59 : i === 7 ? 0.75 : 1)
    const steer = Number(!!(key & 8)) - Number(!!(key & 4))
    const bend = curve(distance(i, p.z))
    // Airborne, the tyres neither steer nor hold the bend.
    if (!p.air)
      p.dx +=
        (steer * 10 * grip - (bend * p.v * p.v * 0.095) / grip - p.dx) *
        Math.min(1, dt * 10 * grip)
    p.x = clamp(p.x + dt * p.dx * Math.min(1, p.v / 10), -8, 8)
    const edge = Math.abs(p.x)
    // Rolling resistance falls at low speed so a stopped car can leave the verge.
    const drag =
      Math.min(1, p.v / 20) * (edge > 5.6 ? 34 : i === 4 && edge > 3 ? 15 : 0)
    p.skid = p.v > 19 && (p.slip > t || (Math.abs(p.dx) > 7 && grip < 0.9))
    const accel = down
      ? -30 * grip
      : gas && p.v < limit
        ? 12 / Math.sqrt(p.gear)
        : p.v > limit
          ? -12
          : gas
            ? 0
            : -4
    p.v = clamp(
      p.v + dt * ((p.turbo > t && !down ? 45 : accel) - drag),
      0,
      p.turbo > t ? 115 : top,
    )
    const old = p.z,
      travel = p.v * dt
    p.z += travel
    p.time -= dt
    const crossing = p.z >= (p.gate + 1) * 600
    const remain =
      p.time + (crossing && p.v ? (p.z - (p.gate + 1) * 600) / p.v : 0)
    // A time pickup reached before expiry can save the last fraction of a tick.
    const pickup =
      i === 6 &&
      !p.air &&
      items.find(
        (o) =>
          o.type === 'time' &&
          old < o.z &&
          p.z >= o.z &&
          Math.abs(o.x - p.x) <= 1.8 &&
          p.time + (p.z - o.z) / p.v > 1e-9,
      )
    if (pickup) {
      p.time += 4
      notice(p, t, '+4 s', 910)
    }
    if (p.time <= 1e-9 && (!crossing || remain <= 1e-9)) {
      p.z = old + p.v * Math.max(0, dt + p.time)
      p.score += (p.z - old) * 10
      p.time = 0
      p.end = 'Koniec czasu'
      continue
    }
    p.score += (Math.min(p.z, length(i)) - old) * 10
    if (crossing) {
      if (p.gate === gates[i]) {
        p.z = length(i)
        p.time = remain
        p.finish = t - dt + (p.z - old) / p.v
        p.end = 'Meta'
        continue
      }
      p.gate++
      p.time += 13
      p.gateUntil = t + 1.4
      notice(p, t, 'Bramka +13 s', 740)
    }
    function crash() {
      p.v *= 0.42
      p.hit = t + 2.4
      notice(p, t, 'Uderzenie', 65)
    }
    const flying = p.air
    bounce(
      p,
      bodies[i % 2],
      items.filter((o) => o.type === 'log' && Math.abs(o.x - p.x) <= 1.8),
      old,
      dt,
    )
    if (p.air && !flying) notice(p, t, 'Skok', 510)
    // Wheels off the ground touch no hazard.
    if (p.air) continue
    if (
      edge > 6.9 &&
      i !== 4 &&
      i !== 5 &&
      Math.floor(p.z % 20) < 2 &&
      p.hit < t &&
      p.v > 5
    )
      crash()
    for (const o of items) {
      const d = Math.abs(o.x - p.x)
      if (o.type === 'car' || o.type === 'incoming') {
        if (d < 1.85 && Math.abs(o.z - p.z) < 3.8 && p.hit < t && p.v > 3)
          crash()
        continue
      }
      if (old >= o.z || p.z < o.z) continue
      if (o.type === 'truck') {
        if (d < 2.1) {
          p.score += 2500
          notice(p, t, 'Pod naczepą +2500', 980)
        } else if (d < 5) crash()
        continue
      }
      if (d > 1.8) continue
      switch (o.type) {
        case 'log':
          break
        case 'time':
          break
        case 'turbo':
          p.turbo = t + 2
          notice(p, t, 'TURBO', 1050)
          break
        case 'sand':
          p.v *= 0.62
          notice(p, t, 'Piasek', 140)
          break
        case 'bush':
          crash()
          break
        default:
          p.slip = t + 1.1
          p.v *= 0.91
          notice(p, t, 'Poślizg', 280)
      }
    }
  }
  r.done = r.players.every((p) => p.end)
  r.pass = r.done && r.players.some((p) => p.finish)
}
