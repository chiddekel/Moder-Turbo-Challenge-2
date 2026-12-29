import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { LANGUAGES, STRINGS, detect, setLang, t, simText } from '../src/turbo/i18n.js'

const codes = LANGUAGES.map(([c]) => c)
const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

test('every string exists in every language with the same placeholders', () => {
  assert.deepEqual(
    ['en', 'pl', 'de', 'es', 'tr', 'zh', 'ja'].filter((c) => !codes.includes(c)),
    [],
  )
  for (const [key, row] of Object.entries(STRINGS)) {
    assert.deepEqual(Object.keys(row).sort(), [...codes].sort(), key)
    for (const c of codes) {
      assert.ok(row[c].trim(), `${key}.${c} empty`)
      assert.deepEqual(holes(row[c]), holes(row.en), `${key}.${c} placeholders`)
    }
  }
})

test('language choice: stored pick, then URL, then browser, then English', () => {
  assert.equal(detect({ stored: 'tr', param: 'de', browser: ['ja'] }), 'tr')
  assert.equal(detect({ param: 'pt_BR', browser: ['ja'] }), 'pt')
  assert.equal(detect({ browser: ['nl-NL', 'zh-CN'] }), 'zh')
  assert.equal(detect({ stored: 'xx', browser: ['nl'] }), 'en')
})

test('placeholders fill and every race event text is translated', async () => {
  setLang('de')
  assert.equal(t('gate', { n: 2, m: 5 }), 'Tor 2/5')
  const race = await readFile(new URL('../src/turbo/race.js', import.meta.url), 'utf8')
  const events = [
    ...[...race.matchAll(/notice\(p, t, '([^']+)'/g)].map((m) => m[1]),
    ...[...race.matchAll(/p\.end = '([^']+)'/g)].map((m) => m[1]),
    'Bramka +13 s',
  ].filter((e) => e !== 'TURBO')
  assert.ok(events.length >= 9)
  setLang('ja') // differs from Polish in every event text
  for (const e of events) assert.notEqual(simText(e), e, e)
  assert.equal(simText('TURBO'), 'TURBO')
  setLang('en')
})
