// Expose state only inside this in-memory test bundle to set up boundary cases.
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { firefox } from 'playwright'
import assert from 'node:assert/strict'
const result = await build({
  entryPoints: ['src/turbo/game.js'],
  bundle: true,
  format: 'iife',
  globalName: 'app',
  outdir: 'temp',
  write: false,
  plugins: [
    {
      name: 'fixture',
      setup(b) {
        b.onLoad({ filter: /turbo\/game\.js$/ }, async ({ path }) => ({
          contents: (
            "import {drive as testDrive} from '../../tools/turbo-driver.js';window.drive=testDrive;window.testSound=sound;" +
            (await readFile(path, 'utf8'))
          )
            .replace(
              'draw(view, seen)',
              'if(!window.fast || window.step%600===1) draw(view, seen)',
            )
            .replace(
              'const held = new Set()',
              'window.state=()=>r;const held = new Set()',
            ),
        }))
      },
    },
  ],
})
const browser = await firefox.launch()
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('http://localhost/**', (r) =>
    r.request().url()!=='http://localhost/' ? r.fulfill({path:'public'+new URL(r.request().url()).pathname}) : r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body></body>',
    }),
  )
  async function load() {
    await page.goto('http://localhost/')
    await page.addStyleTag({
      content: result.outputFiles.find((f) => f.path.endsWith('.css')).text,
    })
    await page.addScriptTag({
      content: result.outputFiles.find((f) => f.path.endsWith('.js')).text,
    })
    await page.evaluate(() => {
      window.pad = { axes: [0, 0], buttons: [{ pressed: false }] }
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [window.pad],
      })
      window.notes = []
      const create = AudioContext.prototype.createOscillator
      AudioContext.prototype.createOscillator = function () {
        const osc = create.call(this)
        notes.push(osc)
        return osc
      }
      app.turbo()
    })
  }
  await load()
  // Render the actual Web Audio graph to PCM, then measure individual bands.
  const bands = await page.evaluate(async () => {
    const Real = window.AudioContext
    try {
      const probe = async (rpm, skid, event) => {
        const ctx = new OfflineAudioContext(1, 4800, 48000)
        ctx.resume = async () => {}
        window.AudioContext = class {
          constructor() {
            return ctx
          }
        }
        testSound()({ i: 0, t: 1 }, [{ rpm, skid, event, sound: 65 }])
        const samples = (await ctx.startRendering()).getChannelData(0)
        const energy = (freq) => {
          let x = 0,
            y = 0
          for (let j = 0; j < samples.length; j++) {
            const phase = (2 * Math.PI * freq * j) / 48000
            x += samples[j] * Math.cos(phase)
            y += samples[j] * Math.sin(phase)
          }
          return (Math.hypot(x, y) * 2) / samples.length
        }
        return [100, 150, 750, 65].map(energy)
      }
      return Promise.all([
        probe(3800, false, 0),
        probe(5700, false, 0),
        probe(3800, true, 0),
        probe(3800, false, 1),
      ])
    } finally {
      window.AudioContext = Real
    }
  })
  console.log(
    'PCM amplitudes at 100/150/750/65 Hz',
    bands.map((row) => row.map((n) => n.toFixed(4))),
  )
  const [base, fast, slide, impact] = bands
  assert.ok(base[0] > 0.01 && fast[1] > 0.01 && fast[0] < base[0] / 4)
  assert.ok(slide[2] > base[2] + 0.02 && impact[3] > base[3] + 0.04)
  await page.fill('#code', 'invalid')
  await page.click('#turbo button')
  assert.equal(await page.evaluate(() => state()), undefined)
  await page.fill('#code', '')
  await page.selectOption('fieldset:first-of-type select:last-of-type', {
    index: 1,
  })
  await page.click('#turbo button')
  await page.waitForSelector('#telemetry header')
  await page.evaluate(() => (pad.buttons[0].pressed = true))
  await page.waitForFunction(() => state().players[0].v > 13)
  assert.ok(await page.evaluate(() => notes[0].frequency.value > 900 / 38))
  await page.evaluate(() => {
    pad.buttons[0].pressed = false
    Object.assign(state().players[0], { v: 40, z: 80 + 17 * state().t, x: 0 })
  })
  await page.waitForFunction(() =>
    notes.some((o) => o.type === 'square' && o.frequency.value === 65),
  )
  await page.evaluate(() => {
    Object.assign(state().players[0], { v: 40, z: 285, x: -3 })
  })
  await page.waitForFunction(() => notes.some((o) => o.frequency.value === 280))
  await page.evaluate(() => {
    Object.assign(state().players[0], { v: 40, z: 599, x: 0, time: 4 })
  })
  await page.getByText('Bramka +13 s', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.waitForFunction(
    () => state().players[0].gate === 0 && state().players[0].score === 0,
  )
  await page.evaluate(() =>
    Object.assign(state().players[0], { score: 4321, time: 0.01 }),
  )
  await page.getByText('Brak awansu', { exact: true }).waitFor()
  assert.equal(
    await page.evaluate(() => localStorage.getItem('turbo-v1-0-0')),
    '4321',
  )
  await load()
  await page.waitForSelector('#turbo form')
  await page.selectOption('#drivers', { index: 1 })
  await page.fill('#code', 'REED BED')
  await page.click('#turbo button')
  await page.waitForSelector('#telemetry header')
  await page.evaluate(() => {
    state().players[0].time = 0.01
    Object.assign(state().players[1], { gate: 10, z: 6599.9, v: 40 })
  })
  await page.getByText('Awans grupy', { exact: true }).waitFor()
  assert.match(await page.innerText('article'), /Koniec czasu/)
  await page.getByText('Dalej →', { exact: true }).click()
  await page.waitForFunction(
    () => state().i === 7 && state().players.every((p) => !p.end),
  )
  await page.evaluate(() => {
    for (const p of state().players)
      Object.assign(p, { gate: 6, z: 4199.9, v: 40 })
  })
  await page.getByText('Seria ukończona', { exact: true }).waitFor()
  assert.equal(await page.innerText('#turbo button'), 'Powtórz')
  assert.deepEqual(errors, [])
  console.log(
    'Gamepad, engine, impact, slide, gate, reset, score, group and final UI passed',
  )
  // Advance one 60 Hz frame at a time. Sample WebGL to keep the run practical
  // on software rendering. No positions, scores, gates or clocks in race state are set.
  await load()
  await page.selectOption('#drivers', { index: 1 })
  for (const select of await page
    .locator('fieldset:first-of-type select')
    .all())
    await select.selectOption({ index: 1 })
  await page.evaluate(() => {
    window.fast = true
    window.step = 0
    performance.now = () => (window.step * 1000) / 60
    window.requestAnimationFrame = (fn) => {
      window.advance = fn
      return 1
    }
    return document.querySelector('#turbo form').onsubmit(new Event('submit'))
  })
  await page.waitForFunction(()=>window.state()&&window.advance!==undefined,null,{polling:100})
  for (let stage = 0; stage < 8; stage++) {
    const result = await page.evaluate(() => {
      const keys = [
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'],
        ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF'],
      ]
      const race = state()
      let prev = [0, 0]
      for (let n = 0; n < 10000 && !race.done; n++) {
        race.players.forEach((p, j) => {
          const mask = drive(race, p)
          keys[j].forEach((code, k) => {
            if ((prev[j] ^ mask) & (1 << k))
              window.dispatchEvent(
                new KeyboardEvent(mask & (1 << k) ? 'keydown' : 'keyup', {
                  code,
                }),
              )
          })
          prev[j] = mask
        })
        step++
        advance(performance.now() + 0.001)
      }
      keys
        .flat()
        .forEach((code) =>
          window.dispatchEvent(new KeyboardEvent('keyup', { code })),
        )
      const title = document.querySelector('h2')?.textContent
      if (race.i < 7 && race.pass)
        document.querySelector('#turbo button').click()
      return {
        i: race.i,
        title,
        results: race.players.map((p) => p.end),
        config: race.players.map((p) => p.config),
      }
    })
    console.log(result.i, result.title, result.results)
    assert.equal(result.i, stage)
    assert.deepEqual(result.results, ['Meta', 'Meta'])
    assert.deepEqual(result.config, [
      { manual: true, button: true },
      { manual: false, button: false },
    ])
    assert.equal(result.title, stage === 7 ? 'Seria ukończona' : 'Awans grupy')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
