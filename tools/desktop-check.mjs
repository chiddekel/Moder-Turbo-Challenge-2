// Checks two running copies of the desktop app (desktop/app) through their
// DevTools ports: A hosts LAN (default), B was started with --no-lan.
//   A: modern-turbo-challenge --remote-debugging-port=9333
//   B: XDG_DATA_HOME=<other> modern-turbo-challenge --no-lan --remote-debugging-port=9334
// Covers the full-screen option, a LAN race between the two copies through
// B's host field, and quitting from the title menu.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const open = async (port) => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:' + port)
  const context = browser.contexts()[0]
  const page = context.pages()[0] ?? (await context.waitForEvent('page'))
  await page.reload()
  await page.waitForSelector('#turbo form')
  return page
}
const [a, b] = [await open(9333), await open(9334)]
const size = (p) => p.evaluate(() => [innerWidth, innerHeight, screen.width, screen.height])

// Full screen is the default; the option turns it off and is remembered.
await a.waitForFunction(() => document.querySelector('#fullscreen').checked)
let [w, h, sw, sh] = await size(a)
assert.ok(w === sw && h === sh, `full screen ${w}x${h} on ${sw}x${sh}`)
await a.click('#fullscreen')
await a.waitForFunction(() => innerWidth < screen.width || innerHeight < screen.height)
;[w, h] = await size(a)
console.log('windowed', w, 'x', h)
await a.reload()
await a.waitForSelector('#turbo form')
await a.waitForTimeout(500)
assert.equal(await a.isChecked('#fullscreen'), false, 'windowed choice remembered')
assert.match(await a.innerText('#version'), /^Wersja \d+\.\d+\.\d+/)

// LAN: B joins A's room through the host field.
await b.fill('#host', '127.0.0.1')
await b.dispatchEvent('#host', 'change')
for (const p of [a, b]) {
  await p.fill('#room', 'deck-test')
  await p.click('#turbo button')
}
await Promise.all([a, b].map((p) => p.waitForSelector('#telemetry header', { timeout: 150000 })))
await Promise.all([a, b].map((p) => p.keyboard.down('ArrowUp')))
await a.waitForTimeout(3000)
const headers = await Promise.all([a, b].map((p) => p.innerText('#telemetry header')))
console.log(headers.map((t) => t.replace(/\n/g, ' | ')).join('\n'))
// Join order decides who is G1; each station shows its own driver of two.
assert.deepEqual(headers.map((t) => /^G(\d)\s+#\d\/2/m.exec(t)?.[1]).sort(), ['1', '2'])
await b.screenshot({ path: process.env.SHOT || '/tmp/mtc-desktop-lan.png' })
assert.equal(await b.evaluate(() => localStorage.getItem('turbo.lanHost')), '127.0.0.1')

// Quit from the title menu (B goes back to the title when A leaves).
// The page goes away with the app, so the call itself may not return.
await a.evaluate(() => fetch('/__app/quit', { method: 'POST', headers: { 'X-MTC': '1' } })).catch(() => {})
await b.waitForSelector('#turbo h2', { timeout: 10000 })
console.log('B after A quit:', await b.innerText('#turbo h2'))
await b.reload()
await b.waitForSelector('#quit')
await b.click('#quit').catch(() => {})
console.log('ok')
process.exit(0)
