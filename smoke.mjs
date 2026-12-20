import {stages,codes} from './src/turbo/race.js'
import assert from 'node:assert/strict'
import { chromium, firefox } from 'playwright'
// `node smoke.mjs desktop` drives the running desktop app (desktop/) through
// its DevTools port: launch it with --remote-debugging-port=9333 first.
const desktop = process.argv.includes('desktop')
const browser = desktop
  ? await chromium.connectOverCDP(process.env.CDP || 'http://127.0.0.1:9333')
  : process.argv.includes('firefox')
    ? await firefox.launch()
    : await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = desktop
    ? browser.contexts()[0].pages()[0]
    : await browser.newPage({ viewport: { width: 960, height: 600 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  await page.route('http://localhost/**', (r) =>
    r.fulfill({
      path:
        'dist/' +
        (new URL(r.request().url()).pathname.slice(1) || 'index.html'),
    }),
  )
  if (desktop) {
    await page.reload()
    console.log(
      await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2')
        const info = gl?.getExtension('WEBGL_debug_renderer_info')
        return 'WebGL2: ' + (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl ? 'yes' : 'NO')
      }),
    )
  } else await page.goto(
    process.argv.includes('offline')
      ? new URL('./play/ModernTurboChallenge.html', import.meta.url).href
      : 'http://localhost/',
  )
  await page.waitForSelector('#turbo form')
  await page.screenshot({ path: '/tmp/menu.png' })
  if (process.argv.includes('split'))
    await page.selectOption('#drivers', { index: 1 })
  const i=Math.max(0,stages.findIndex(name=>process.argv.includes(name)))
  await page.fill('#code',codes[i])
  await page.click('#turbo button', { timeout: 3000 })
  await page.waitForSelector('#telemetry header, #turbo article h2', {
    timeout: 150000,
  })
  // The pause dialog's own heading is always in the page (hidden).
  if (await page.locator('#turbo article h2').count())
    throw Error(await page.innerText('article'))
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(1700)
  assert.equal(
    await page.locator('#telemetry section').count(),
    process.argv.includes('split') ? 2 : 1,
  )
  assert.match(await page.locator('#telemetry').innerText(), new RegExp(stages[i], "i"))
  assert.deepEqual(errors, [])
  console.log(await page.innerText('#telemetry'))
  await page.screenshot({ path: '/tmp/mtch-'+stages[i]+(process.argv.includes('split')?'-split':'')+'.png', timeout: 60000 })
  await page.keyboard.press('F10')
  await page.waitForSelector('#pausemenu h2', { timeout: 30000 })
  // Any interface language: the pause menu's first choice resumes.
  assert.equal(await page.locator('#pausemenu button').first().getAttribute('data-a'), 'resume')
  // Esc closes the pause menu and the race goes on.
  await page.keyboard.press('Escape')
  await page.waitForSelector('#pausemenu', { state: 'hidden', timeout: 10000 })
} finally {
  await browser.close()
}
