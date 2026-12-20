// Inputs only. Works with both local and serialized LAN snapshots.
import { objects } from './race.js'
// The side of the road the driver heads for: clear of the next car ahead.
export function lane(r, p) {
  const traffic = objects(r.i, r.t)
    .filter(
      (o) =>
        o.z > p.z - 4 && o.z < p.z + 65 && ['car', 'incoming'].includes(o.type),
    )
    .sort((a, b) => a.z - b.z)[0]
  return traffic ? (traffic.x >= 0 ? -2.45 : 2.45) : 0
}
export function drive(r, p) {
  const target = lane(r, p)
  const error = target - p.x - 0.17 * p.dx
  const steer = error > 0.08 ? 8 : error < -0.08 ? 4 : 0
  const gas = p.v > 58 ? 0 : p.config.button ? 16 : 1
  const shift =
    p.config.manual && p.gear < 6 && p.rpm > 7400 && !p.last ? 17 : 0
  return gas | steer | shift
}
