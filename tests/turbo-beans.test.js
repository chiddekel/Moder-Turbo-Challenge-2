import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { convert, preset, passSize } from '../src/turbo/beans-glsl.js'

const root = fileURLToPath(new URL('../src/turbo/crt-beans/', import.meta.url))
const files = {}
for (const f of fs.readdirSync(root, { recursive: true })) {
  const p = path.join(root, f)
  if (fs.statSync(p).isFile() && /\.(slang|slangp|inc)$/.test(p)) files[f] = fs.readFileSync(p, 'utf8')
}
const chain = preset(files, 'system-presets/ps1.slangp')

test('the PS1 preset is crt-beans NTSC with its PlayStation values', () => {
  assert.equal(chain.passes.length, 16)
  assert.deepEqual(chain.parameters, { LumaTrapDepth: 14, System: 7, FilterType: 2, LumaBandwidth: 2.8, ChromaBandwidth: 0.8 })
  assert.equal(chain.passes[7].alias, 'Scanlines')
  assert.deepEqual(passSize(chain.passes[1], false, [512, 384], [1280, 800]), [900, 384])
  assert.deepEqual(passSize(chain.passes[6], false, [1800, 384], [1280, 800]), [1280, 384])
  assert.deepEqual(passSize(chain.passes[15], true, [160, 100], [1280, 800]), [1280, 800])
})

let validator = null
try {
  execFileSync('glslangValidator', ['--version'], { stdio: 'pipe' })
  validator = 'glslangValidator'
} catch {}
test('every pass converts to valid GLSL ES 3.00', { skip: !validator && 'glslangValidator not installed' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beans-'))
  chain.passes.forEach((p, i) => {
    const c = convert(files, p.shader, { border: p.wrap === 'clamp_to_border' })
    for (const [stage, text] of [['vert', c.vertex], ['frag', c.fragment]]) {
      const f = path.join(dir, `p${i}.${stage}`)
      fs.writeFileSync(f, text)
      execFileSync(validator, [f], { stdio: 'pipe' })
    }
  })
  fs.rmSync(dir, { recursive: true })
})
