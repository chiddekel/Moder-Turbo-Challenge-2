import test from 'node:test'
import assert from 'node:assert/strict'
import { clean, label, enter, hall, loadNames, saveNames, PLACES, TITLE } from '../src/turbo/hall.js'

function memory() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  }
}

test('Hall of Fame keeps its English title', () => {
  assert.equal(TITLE, 'Hall of Fame')
})

test('names are cleaned, capped and fall back to G1, G2', () => {
  assert.equal(clean('  Ada \n  Lovelace\u0007  '), 'Ada Lovelace')
  assert.equal(clean('ABCDEFGHIJKLMNOP'), 'ABCDEFGHIJKL')
  assert.equal(label(['', 'Zoe'], 0), 'G1')
  assert.equal(label(['', 'Zoe'], 1), 'Zoe')
  const store = memory()
  saveNames(['  Ola ', 'Jan'], store)
  assert.deepEqual(loadNames(store), ['Ola', 'Jan'])
  store.setItem('turbo.names.v1', '{broken')
  assert.deepEqual(loadNames(store), [])
})

test('each stage keeps its own ten best, points first, then time', () => {
  const store = memory()
  assert.equal(enter(5, { name: 'A', points: 100, time: 50 }, store), 1)
  assert.equal(enter(5, { name: 'B', points: 300, time: 60 }, store), 1)
  assert.equal(enter(5, { name: 'C', points: 100, time: 40 }, store), 2)
  assert.equal(enter(5, { name: 'D', points: 100, time: null }, store), 4)
  assert.equal(enter(5, { name: 'Z', points: 0 }, store), 0)
  assert.deepEqual(hall(5, store).map((e) => e.name), ['B', 'C', 'A', 'D'])
  assert.deepEqual(hall(4, store), [])
  for (let n = 0; n < 20; n++) enter(5, { name: 'x' + n, points: 1000 + n }, store)
  assert.equal(hall(5, store).length, PLACES)
  assert.equal(enter(5, { name: 'low', points: 1 }, store), 0)
  assert.equal(hall(5, store)[0].points, 1019)
})
