// Frames from a LAN race host are untrusted: another machine, or anyone on
// the (unencrypted) network path, writes them. readFrame() accepts only a
// race state of the expected shape; esc() makes any text safe for HTML.

const num = (v) => typeof v === 'number' && Number.isFinite(v)
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi
const text = (v) => v == null || (typeof v === 'string' && v.length <= 64)
const flag = (v) => v == null || typeof v === 'boolean'
// Player fields the game reads for drawing, sound and the HUD.
const NUMBERS = ['z', 'x', 'v', 'time', 'score', 'rpm', 'gear', 'gate', 'until']

function player(p) {
  return (
    p && typeof p === 'object' &&
    int(p.id, 0, 3) &&
    NUMBERS.every((k) => num(p[k])) &&
    (p.gateUntil == null || num(p.gateUntil)) &&
    (p.finish == null || num(p.finish)) &&
    text(p.end) && text(p.message) &&
    p.config && typeof p.config === 'object' && flag(p.config.manual) && flag(p.config.button)
  )
}

// Returns {r, offset} for a valid frame, otherwise null.
export function readFrame(data, stageCount) {
  let m
  try {
    m = JSON.parse(data)
  } catch {
    return null
  }
  const r = m?.r
  if (!r || typeof r !== 'object' || !int(r.i, 0, stageCount - 1) || !num(r.t)) return null
  if (!flag(r.done) || !flag(r.pass) || !flag(r.paused)) return null
  if (!Array.isArray(r.players) || r.players.length < 1 || r.players.length > 4) return null
  if (!r.players.every(player)) return null
  if (!int(m.offset, 0, r.players.length - 1)) return null
  return { r, offset: m.offset }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c])
