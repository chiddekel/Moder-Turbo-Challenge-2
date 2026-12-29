// Driver names and the Hall of Fame: the ten best results of each stage,
// kept in the browser (localStorage). "Hall of Fame" is a title, shown in
// English in every interface language.
//
// Names stay out of the race state: the LAN host and the Rust port compare
// it bit for bit, so names are only put on the screen.

export const TITLE = 'Hall of Fame'
export const NAME_LENGTH = 12
export const PLACES = 10
const NAMES = 'turbo.names.v1',
  HALL = 'turbo.hall.v1'

function read(key, fallback, store) {
  try {
    const v = JSON.parse(store.getItem(key))
    return v ?? fallback
  } catch {
    return fallback
  }
}
function write(key, value, store) {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {}
}
const storage = () => globalThis.localStorage

// A typed name: control characters out, spaces folded, at most 12 letters.
export function clean(name) {
  return [
    ...String(name ?? '')
      .replace(/[\p{C}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, NAME_LENGTH)
    .join('')
    .trim()
}
// The name shown for driver `id` (0-based): the typed one, else G1, G2.
export const label = (names, id) => clean(names?.[id]) || 'G' + (id + 1)

export const loadNames = (store = storage()) => {
  const v = read(NAMES, [], store)
  return Array.isArray(v) ? v.map(clean) : []
}
export const saveNames = (names, store = storage()) =>
  write(NAMES, names.map(clean), store)

// Entries of one stage, best first: { name, points, time, date }.
export function hall(stage, store = storage()) {
  const all = read(HALL, {}, store),
    list = all && Array.isArray(all[stage]) ? all[stage] : []
  return list.filter(
    (e) => e && typeof e.name === 'string' && Number.isFinite(e.points),
  )
}
// More points first; equal points, the faster finish (no finish last),
// then the earlier entry.
const order = (a, b) =>
  b.points - a.points || (a.time ?? Infinity) - (b.time ?? Infinity)

// Enter one result. Returns its place (1-10), or 0 when it did not make it.
export function enter(stage, entry, store = storage()) {
  if (!(entry.points > 0)) return 0
  const all = read(HALL, {}, store),
    row = {
      name: clean(entry.name) || 'G1',
      points: Math.floor(entry.points),
      time: Number.isFinite(entry.time) ? entry.time : null,
      date: entry.date ?? Date.now(),
    }
  const list = [...hall(stage, store), row].sort(order)
  const place = list.indexOf(row) + 1
  if (place > PLACES) return 0
  write(
    HALL,
    { ...(all && typeof all === 'object' ? all : {}), [stage]: list.slice(0, PLACES) },
    store,
  )
  return place
}
