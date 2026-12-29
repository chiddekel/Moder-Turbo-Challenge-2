import test from 'node:test'
import assert from 'node:assert/strict'
import { firing, crushCurve } from '../src/turbo/engine-sound.js'

test('a four-cylinder fires twice per revolution', () => {
  assert.equal(firing(900), 30)
  assert.equal(firing(8000), 8000 / 30)
})

test('the crusher keeps 8-bit levels, stays in range and is symmetric', () => {
  const c = crushCurve(8)
  const levels = new Set(c)
  assert.ok(levels.size <= 257 && levels.size > 100)
  assert.ok(c.every((v) => v >= -1 && v <= 1))
  assert.equal(c[0], -c[c.length - 1])
  for (const v of c) assert.equal(Math.round(v * 128), v * 128)
})

import { pulseHarmonics, loudness, limiterOn } from '../src/turbo/engine-sound.js'
test('exhaust pulse harmonics fall off faster than a saw', () => {
  const { imag } = pulseHarmonics()
  assert.equal(imag[1], 1)
  assert.ok(imag[8] < 1 / 8 && imag[2] > imag[3])
})
test('loudness rises with rpm and load; limiter only at the cut-in', () => {
  assert.ok(loudness(8000, 1) > loudness(4000, 1) && loudness(4000, 1) > loudness(4000, 0))
  assert.equal([0, 1, 2, 3].some((k) => limiterOn(7000, k / 32)), false)
  assert.equal([0, 1, 2, 3].some((k) => limiterOn(8000, k / 32)), true)
})

import { brightness } from '../src/turbo/engine-sound.js'
test('headroom: loudness and brightness grow less near the redline', () => {
  assert.ok(loudness(8000, 1) - loudness(6500, 1) < loudness(3500, 1) - loudness(2000, 1))
  assert.ok(brightness(8000, 1) - brightness(6500, 1) < brightness(3500, 1) - brightness(2000, 1))
  assert.ok(loudness(8000, 1) <= 0.88)
})

import { heard } from '../src/turbo/engine-sound.js'
test('heard rpm is true at low revs and compressed at the redline', () => {
  assert.equal(heard(3000), 3000)
  assert.ok(heard(8000) < 7000 && heard(8000) > heard(7000) && heard(7000) > heard(6000))
})

import { voiced } from '../src/turbo/engine-sound.js'
test('top gear is voiced as a tall cruising gear', () => {
  assert.equal(voiced(8000, 5), 8000)
  assert.ok(voiced(8000, 6) < 6000 && voiced(900, 6) === 900)
})

import { pitch } from '../src/turbo/engine-sound.js'
test('heard pitch spans about 1.2 octaves, idle to redline', () => {
  assert.equal(Math.round(pitch(900)), 46)
  assert.ok(pitch(8000) > 100 && pitch(8000) < 110 && pitch(4000) < pitch(6000))
})

import { overrun } from '../src/turbo/engine-sound.js'
test('overrun crackle only when lifting off at mid/high rpm', () => {
  assert.equal(overrun(0.2, 5000), true)
  assert.equal(overrun(0.9, 5000), false)
  assert.equal(overrun(0.2, 1500), false)
})

import { overtone } from '../src/turbo/engine-sound.js'
test('whistling overtone tracks engine pitch and rises with boost', () => {
  assert.equal(overtone(46, 0), 460)
  assert.ok(overtone(105, 1) < 1400 && overtone(80, 1) > overtone(80, 0))
})

import { family, duckFor } from '../src/turbo/engine-sound.js'
test('all tonal layers stay in one harmonic family of the engine pitch', () => {
  for (const hz of [46, 70, 105]) {
    const t = family(hz, 0)
    for (const f of [t.gearbox, t.sing, t.turbo]) assert.equal(Number.isInteger(f / hz) || (f / hz) % 0.5 === 0, true)
    assert.ok(t.turbo < 2600, 'turbo stays below the harsh band at ' + hz)
  }
  assert.ok(family(80, 1).turbo > family(80, 0).turbo)
})
test('gameplay cues duck the engine', () => {
  assert.equal(duckFor(false, false), 1)
  assert.ok(duckFor(true, false) < 1 && duckFor(false, true) < 1)
})
