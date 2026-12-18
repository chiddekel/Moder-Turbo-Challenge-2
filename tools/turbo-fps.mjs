// Frame-rate bench for the campaign:
// node tools/turbo-fps.mjs [chromium] [split [both]] [bands=N] [Stage]
// Needs `npm run build`. Reports main-thread frame pacing, the cost of one
// game frame (render + CRT feed) and the CRT tube's own output rate.
import { chromium, firefox } from 'playwright'
import { stages, codes } from '../src/turbo/race.js'
const arg = process.argv.slice(2)
const browser = arg.includes('chromium')
  ? await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  : await firefox.launch()
const i = Math.max(
  0,
  stages.findIndex((s) => arg.includes(s)),
)
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
// bands=N forces the CRT worker count.
const bands = arg.find((a) => a.startsWith('bands='))
if (bands) await page.addInitScript(`globalThis.tubeBands=${+bands.slice(6)}`)
// full: keep Strada's default fidelity instead of the campaign's Low preset.
if (arg.includes('full')) await page.addInitScript('globalThis.turboFidelity=0')
await page.route('http://localhost/**', (r) =>
  r.fulfill({
    path:
      'dist/' + (new URL(r.request().url()).pathname.slice(1) || 'index.html'),
  }),
)
await page.goto('http://localhost/')
await page.waitForSelector('#turbo form')
if (arg.includes('split')) await page.selectOption('#drivers', { index: 1 })
await page.fill('#code', codes[i])
await page.click('#turbo button')
await page.waitForSelector('#telemetry header', { timeout: 150000 })
await page.keyboard.down('ArrowUp')
// both: the second driver accelerates too, so the cars stay close.
if (arg.includes('both')) await page.keyboard.down('KeyW')
await page.waitForTimeout(2500)
async function sample(label) {
  const r = await page.evaluate(
    () =>
      new Promise((done) => {
        const s = globalThis.turboStats,
          base = { ...s },
          gaps = []
        let last = performance.now()
        const t0 = last
        function f(now) {
          gaps.push(now - last)
          last = now
          if (now - t0 < 5000) requestAnimationFrame(f)
          else {
            gaps.sort((a, b) => a - b)
            const n = s.draw - base.draw,
              m = s.tube - base.tube
            done({
              fps: +(gaps.length / ((now - t0) / 1000)).toFixed(1),
              p50: +gaps[gaps.length >> 1].toFixed(1),
              p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1),
              max: +gaps[gaps.length - 1].toFixed(1),
              drawMs: n ? +((s.drawMs - base.drawMs) / n).toFixed(2) : 0,
              tubeFps: +(m / ((now - t0) / 1000)).toFixed(1),
              tubeMs: m ? +((s.tubeMs - base.tubeMs) / m).toFixed(2) : 0,
            })
          }
        }
        requestAnimationFrame(f)
      }),
  )
  console.log(label.padEnd(8), JSON.stringify(r))
}
await sample('crt on')
await page.keyboard.press('KeyC')
await sample('crt off')
await browser.close()
