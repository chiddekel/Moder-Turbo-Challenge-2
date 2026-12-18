// Records gameplay for the Steam store page from a running desktop app.
// The AI drives (?demo) and the race moves frame by frame (?capture), so
// every video frame is exactly 1/30 s of play however slow the capture is.
// Frames and PNG screenshots go to OUT/<shot>/; game audio is recorded in
// real time in a separate pass (OUT/audio.wav, from a PulseAudio sink).
// tools/make-trailer.sh turns it all into the videos.
//
//   out/dev/launch.sh --no-lan --remote-debugging-port=9335   (1920x1080)
//   CDP=http://127.0.0.1:9335 OUT=/tmp/mtc-media SINK=mtc_rec node tools/capture-media.mjs [shot…]
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { codes } from '../src/turbo/race.js'

const CDP = process.env.CDP || 'http://127.0.0.1:9335'
const OUT = process.env.OUT || '/tmp/mtc-media'
const LANG = process.env.LANG_UI || 'en'
const FPS = 30

// stage: index into stages; warm: seconds driven before recording;
// seconds: recording length; shots: store screenshots (s into the take).
const SHOTS = {
  title: { title: true, shots: [0] },
  forest: { stage: 0, players: 1, warm: 0, seconds: 32, shots: [9, 20, 28] },
  night: { stage: 1, players: 1, warm: 4, seconds: 16, shots: [8] },
  fog: { stage: 2, players: 1, warm: 4, seconds: 12, shots: [6] },
  snow: { stage: 3, players: 1, warm: 4, seconds: 14, shots: [7] },
  desert: { stage: 4, players: 1, warm: 4, seconds: 14, shots: [7] },
  motorway: { stage: 5, players: 1, warm: 4, seconds: 12, shots: [6] },
  storm: { stage: 7, players: 1, warm: 4, seconds: 14, shots: [7] },
  split: { stage: 6, players: 2, warm: 4, seconds: 24, shots: [8, 18] },
  // Key art for the store capsules: stills only, no HUD.
  keyart: { stage: 0, players: 1, art: [14, 16, 21] },
  keyart_night: { stage: 1, players: 1, art: [10] },
  // Real-time pass for sound only.
  audio: { stage: 0, players: 1, audio: true, seconds: 60 },
}

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS)
const browser = await chromium.connectOverCDP(CDP)
const context = browser.contexts()[0]
const page = context.pages()[0] ?? (await context.waitForEvent('page'))
const base = new URL(page.url())
const cdp = await context.newCDPSession(page)
const jpeg = async () =>
  Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 })).data, 'base64')
const png = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')

async function open(shot) {
  const url = new URL('/index.html', base)
  const mode = shot.title ? '' : shot.audio ? '&demo' : '&demo&capture'
  url.search = `?desktop&lang=${LANG}${mode}`
  await page.goto(url.href)
  await page.waitForSelector('#turbo form button', { timeout: 120000 })
  if (shot.title) return page.waitForTimeout(2500)
  await page.selectOption('#drivers', { index: shot.players - 1 })
  await page.fill('#code', codes[shot.stage])
  await page.click('#turbo form button')
  if (shot.audio) return page.waitForSelector('#telemetry header', { timeout: 180000 })
  await page.waitForFunction(() => globalThis.__mtcStep, null, { timeout: 180000 })
}

const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__mtcStep() }, n)

async function record(name, shot) {
  const dir = `${OUT}/${name}`
  await mkdir(dir, { recursive: true })
  if (shot.audio) {
    const rec = spawn('parec', ['-d', `${process.env.SINK || 'mtc_rec'}.monitor`, '--file-format=wav', '--channels=2', '--rate=48000', `${OUT}/audio.wav`])
    await open(shot)
    await page.waitForTimeout(shot.seconds * 1000)
    rec.kill('SIGTERM')
    await new Promise((r) => rec.on('close', r))
    return console.log(`${name}: ${shot.seconds} s of sound`)
  }
  await open(shot)
  if (shot.title) {
    await writeFile(`${dir}/shot0.png`, await png())
    return console.log(`${name}: still`)
  }
  if (shot.art) {
    await page.addStyleTag({ content: '#telemetry,#tubeface{display:none!important}' })
    let at = 0
    for (const [n, s] of shot.art.entries()) {
      await step(s * FPS - at)
      at = s * FPS
      await page.evaluate(() => new Promise(requestAnimationFrame))
      await writeFile(`${dir}/art${n}.png`, await png())
    }
    return console.log(`${name}: ${shot.art.length} stills`)
  }
  await step(shot.warm * FPS)
  const total = shot.seconds * FPS,
    stills = new Set(shot.shots.map((s) => s * FPS)),
    t0 = Date.now()
  for (let k = 0; k < total; k++) {
    await step(1)
    // Let the compositor take the new frame before reading the surface.
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await writeFile(`${dir}/f${String(k).padStart(5, '0')}.jpg`, await jpeg())
    if (stills.has(k)) await writeFile(`${dir}/shot${[...stills].indexOf(k)}.png`, await png())
  }
  console.log(`${name}: ${total} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}

for (const name of wanted) await record(name, SHOTS[name])
await browser.close().catch(() => {})
