import { firefox } from 'playwright'
import assert from 'node:assert/strict'
import { serve } from './lan-host.mjs'
import { once } from 'node:events'
import { preview } from 'vite'
// Firefox renders on the GPU here. Two Chromium instances on SwiftShader
// share the CPU with the game and the CRT workers, and the menu of the
// second one then waits minutes for a stable frame to click.
const browsers = await Promise.all([0, 1].map(() => firefox.launch()))
const errors = []
async function pageFor(browser, count, room) {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 }, locale: 'pl-PL' })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.on('pageerror', (err) => errors.push(err.message))
  // The server runs the race clock in real time. On slow software GL one
  // page can reach the time limit before the other is checked, so each page
  // records its first race HUD.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      const hud = document.querySelector('#telemetry')
      if (!hud?.querySelector('header')) return
      globalThis.firstHud = {
        sections: hud.querySelectorAll('section').length,
        text: hud.innerText,
      }
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto(http.resolvedUrls.local[0])
  await page.selectOption('#drivers', { index: count - 1 })
  await page.fill('#code', 'THUNDER')
  await page.fill('#room', room)
  await page.click('#turbo button', { timeout: 120000 })
  return page
}
const http = await preview({
  base: '/',
  preview: { host: '127.0.0.1', port: 4173 },
})
const server = serve(8787, '127.0.0.1')
try {
  await once(server, 'listening')
  for (const [a, b] of [
    [1, 1],
    [1, 2],
    [2, 2],
  ]) {
    const room = 'test' + a + b
    const first = await pageFor(browsers[0], a, room)
    const second = await pageFor(browsers[1], b, room)
    const pages = [first, second]
    for (const [j, page] of pages.entries()) {
      await page
        .waitForFunction(() => globalThis.firstHud, null, { timeout: 150000 })
        .catch(async (e) => {
          console.log(errors, await page.innerText('body'))
          throw e
        })
      const hud = await page.evaluate(() => globalThis.firstHud)
      assert.equal(hud.sections, [a, b][j])
      assert.match(
        hud.text,
        new RegExp('G' + (j ? a + 1 : 1) + '\\s+#1/' + (a + b)),
      )
    }
    if (a === 1 && b === 1) {
      await first.keyboard.press('F10')
      for (const p of pages)
        await p.getByText('Pauza', { exact: true }).waitFor()
      await second.keyboard.press('F10')
      for (const p of pages) await p.waitForSelector('#telemetry header')
    }
    for (const p of pages) {
      await p
        .getByText('Brak awansu', { exact: true })
        .waitFor({ timeout: 35000 })
      assert.equal(await p.locator('#turbo article p').count(), a + b)
    }
    assert.equal(
      await first.innerText('article'),
      await second.innerText('article'),
    )
    assert.deepEqual(errors, [])
    console.log('AT-08', room, 'OK')
    await Promise.all(pages.map((p) => p.close()))
  }
} finally {
  for (const s of server.clients) s.terminate()
  server.close()
  await Promise.all(browsers.map((browser) => browser.close()))
  await http.close()
}
