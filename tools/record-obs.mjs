// Records the gameplay takes for the Steam store media with OBS, in real
// time, picture and game sound in one file, so they cannot drift apart.
// The AI drives (?demo); this script starts each race in the running desktop
// app over CDP and starts/stops OBS over obs-websocket (OBS 28+:
// Tools → WebSocket Server Settings → Enable).
// Each take ends up as OUT/<take>.mkv plus OUT/<take>/shotN.png stills cut
// from that recording; tools/make-trailer.sh OUT KIT_DIR uses both.
// Title and key art stills are not recorded here: copy title/, keyart/ and
// keyart_night/ from an earlier capture-media.mjs run into OUT.
//
//   OBS: a capture source on the game window, Desktop Audio on (game only),
//        mic muted; video size, frame rate and MKV are set from here.
//   tools/promo-obs.sh runs the whole thing.
//   desktop/out/dev/launch.sh --no-lan --remote-debugging-port=9335
//   OBS_PASSWORD=... OUT=/tmp/mtc-obs node tools/record-obs.mjs [take…]
import { chromium } from 'playwright'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, rename, copyFile, unlink, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { codes } from '../src/turbo/race.js'
import { SHOTS } from './media-shots.mjs'

const CDP = process.env.CDP || 'http://127.0.0.1:9335'
const OBS = process.env.OBS_URL || 'ws://127.0.0.1:4455'
const OUT = process.env.OUT || '/tmp/mtc-obs'
const LANG = process.env.LANG_UI || 'en'
// Seconds recorded before and after the take, so the cuts have room.
const PAD = Number(process.env.PAD ?? 1)

const takes = Object.entries(SHOTS).filter(([, s]) => s.seconds && !s.audio && !s.art)
const wanted = process.argv.slice(2).length
  ? process.argv.slice(2)
  : takes.filter(([, s]) => !s.extra).map(([n]) => n)
for (const name of wanted)
  if (!takes.some(([n]) => n === name)) throw new Error(`unknown take ${name}: ${takes.map(([n]) => n).join(' ')}`)

// obs-websocket v5: Hello → Identify (with auth) → Identified, then requests.
function obs(url, password) {
  const ws = new WebSocket(url)
  const pending = new Map()
  const sha = (s) => createHash('sha256').update(s).digest('base64')
  const ready = new Promise((resolve, reject) => {
    ws.onerror = () => reject(new Error(`no OBS at ${url}: enable Tools → WebSocket Server Settings`))
    ws.onclose = (e) => {
      const error = new Error(`OBS closed the connection (${e.code} ${e.reason || ''})`)
      reject(error)
      // Requests still waiting would otherwise never settle.
      for (const p of pending.values()) p.reject(error)
      pending.clear()
    }
    ws.onmessage = ({ data }) => {
      const { op, d } = JSON.parse(data)
      if (op === 0) {
        const identify = { rpcVersion: 1 }
        if (d.authentication) {
          if (!password) return reject(new Error('OBS asks for a password: set OBS_PASSWORD'))
          identify.authentication = sha(sha(password + d.authentication.salt) + d.authentication.challenge)
        }
        ws.send(JSON.stringify({ op: 1, d: identify }))
      } else if (op === 2) resolve()
      else if (op === 7) {
        const p = pending.get(d.requestId)
        pending.delete(d.requestId)
        if (d.requestStatus.result) p?.resolve(d.responseData ?? {})
        else p?.reject(new Error(`${d.requestType}: ${d.requestStatus.comment ?? d.requestStatus.code}`))
      }
    }
  })
  const call = (requestType, requestData) =>
    new Promise((resolve, reject) => {
      const requestId = randomUUID()
      pending.set(requestId, { resolve, reject })
      ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }))
    })
  return { ready, call, close: () => ws.close() }
}

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))

const studio = obs(OBS, process.env.OBS_PASSWORD)
await studio.ready
// Ctrl+C mid-take: stop the recording before leaving.
process.once('SIGINT', () =>
  studio.call('StopRecord').catch(() => {}).finally(() => process.exit(130)),
)
const { outputActive } = await studio.call('GetRecordStatus')
if (outputActive) throw new Error('OBS is already recording: stop it first')
// The store media are 1920x1080 at 30 fps in MKV (a cut-off take stays
// readable): set OBS to that, in both the simple and advanced output modes.
const want = { baseWidth: 1920, baseHeight: 1080, outputWidth: 1920, outputHeight: 1080, fpsNumerator: 30, fpsDenominator: 1 }
const video = await studio.call('GetVideoSettings')
if (Object.entries(want).some(([k, v]) => video[k] !== v)) {
  await studio.call('SetVideoSettings', want)
  console.log(`OBS: video ${video.outputWidth}x${video.outputHeight} @ ${video.fpsNumerator / video.fpsDenominator} fps -> 1920x1080 @ 30 fps`)
}
for (const parameterCategory of ['SimpleOutput', 'AdvOut'])
  await studio.call('SetProfileParameter', { parameterCategory, parameterName: 'RecFormat2', parameterValue: 'mkv' })

const browser = await chromium.connectOverCDP(CDP)
const context = browser.contexts()[0]
const page = context.pages()[0] ?? (await context.waitForEvent('page'))
const base = new URL(page.url())
await mkdir(OUT, { recursive: true })

async function start(shot) {
  const url = new URL('/index.html', base)
  url.search = `?desktop&lang=${LANG}&demo`
  await page.goto(url.href)
  await page.waitForSelector('#turbo form button', { timeout: 120000 })
  await page.selectOption('#drivers', { index: shot.players - 1 })
  await page.fill('#code', codes[shot.stage])
  await page.click('#turbo form button')
  await page.waitForSelector('#telemetry header', { timeout: 180000 })
}

for (const name of wanted) {
  const shot = SHOTS[name]
  await start(shot)
  await sleep(Math.max(0, shot.warm - PAD))
  await studio.call('StartRecord')
  let outputPath
  try {
    await sleep(shot.seconds + 2 * PAD)
  } finally {
    // Never leave OBS recording the desktop after this script stops.
    ;({ outputPath } = await studio.call('StopRecord'))
  }
  // Give OBS a moment to close the file before it is moved.
  await sleep(1)
  const file = `${OUT}/${name}.mkv`
  await rename(outputPath, file).catch(async () => {
    await copyFile(outputPath, file)
    await unlink(outputPath)
  })
  // The take starts PAD s into the file (or at once when warm < PAD).
  const lead = Math.min(PAD, shot.warm)
  await mkdir(`${OUT}/${name}`, { recursive: true })
  for (const [n, s] of shot.shots.entries())
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(lead + s), '-i', file,
      '-frames:v', '1', '-vf', 'scale=1920:1080:flags=lanczos', `${OUT}/${name}/shot${n}.png`])
  // make-trailer.sh reads the take's start from here.
  await writeFile(`${OUT}/${name}.start`, `${lead}\n`)
  console.log(`${name}: ${file} (${shot.seconds} s from ${lead} s), ${shot.shots.length} stills`)
}

studio.close()
await browser.close().catch(() => {})
