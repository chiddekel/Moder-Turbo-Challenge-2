// Picks and downloads three trailer tracks from Jamendo that may be used
// commercially (Creative Commons BY or BY-SA: no NC, no ND), instrumental
// and fast, one genre per spot (four spots), and writes their credits.
//   JAMENDO_CLIENT_ID=... node tools/fetch-music.mjs OUT_DIR
// A free client id comes from https://devportal.jamendo.com. OUT_DIR gets
// 1.mp3 … 4.mp3 and CREDITS.txt for tools/make-trailer.sh (MUSIC_DIR).
import { mkdir, writeFile } from 'node:fs/promises'

const id = process.env.JAMENDO_CLIENT_ID
const out = process.argv[2]
if (!id || !out) {
  console.error('usage: JAMENDO_CLIENT_ID=... node tools/fetch-music.mjs OUT_DIR')
  process.exit(1)
}
// Spot order matches make-trailer.sh: trailer, stages, duel, rush.
const SPOTS = [
  { name: 'trailer', tags: 'synthwave+retrowave', speed: 'high+veryhigh' },
  { name: 'stages', tags: 'chiptune+8bit', speed: 'high+veryhigh' },
  { name: 'duel', tags: 'outrun+electro+drumnbass', speed: 'veryhigh' },
  { name: 'rush', tags: 'drumnbass+breakbeat+electro', speed: 'veryhigh' },
]
const taken = new Set()

async function pick(spot) {
  const q = new URLSearchParams({
    client_id: id,
    format: 'json',
    limit: '50',
    fuzzytags: spot.tags,
    speed: spot.speed,
    vocalinstrumental: 'instrumental',
    ccnc: 'false',
    ccnd: 'false',
    audiodlformat: 'mp32',
    durationbetween: '90_420',
    order: 'popularity_total',
    include: 'licenses musicinfo',
  })
  const res = await fetch(`https://api.jamendo.com/v3.0/tracks/?${q}`)
  const body = await res.json()
  if (body.headers?.status !== 'success') throw new Error(`Jamendo: ${body.headers?.error_message}`)
  // The API filters are checked again on the license URL itself.
  const ok = body.results.filter(
    (t) =>
      t.audiodownload_allowed &&
      t.audiodownload &&
      /creativecommons\.org\/licenses\/by(-sa)?\//.test(t.license_ccurl) &&
      !taken.has(t.artist_id),
  )
  if (!ok.length) throw new Error(`no commercial-use track for ${spot.name}`)
  taken.add(ok[0].artist_id)
  return ok[0]
}

await mkdir(out, { recursive: true })
const credits = []
for (const [n, spot] of SPOTS.entries()) {
  const t = await pick(spot)
  const mp3 = await fetch(t.audiodownload)
  if (!mp3.ok) throw new Error(`download failed: ${t.name}`)
  await writeFile(`${out}/${n + 1}.mp3`, Buffer.from(await mp3.arrayBuffer()))
  const license = t.license_ccurl.replace(/^https?:\/\/creativecommons\.org\/licenses\//, 'CC ').replace(/\/$/, '').toUpperCase()
  credits.push(`${n + 1}. ${spot.name}: "${t.name}" by ${t.artist_name}\n   ${license} ${t.license_ccurl}\n   ${t.shareurl}`)
  console.log(`${n + 1}.mp3  ${t.artist_name} – ${t.name}  (${license}, ${t.duration} s)`)
}
await writeFile(`${out}/CREDITS.txt`, credits.join('\n') + '\n')
