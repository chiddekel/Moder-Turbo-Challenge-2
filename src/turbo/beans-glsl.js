// Turns the unmodified crt-beans sources (src/turbo/crt-beans, RetroArch
// "slang" shaders, MIT, Andrew Duffey) into WebGL2 GLSL ES 3.00, and reads
// its presets. Pure text work: no WebGL here, so tests can run it in Node.
//
// The conversion is mechanical and keeps the shader code itself as it is:
// includes are inlined, the stages split, push-constant and UBO members
// become plain uniforms (params.X -> X), descriptor layouts are dropped,
// GLSL 4.50 conveniences that ES lacks are rewritten (array initialiser
// lists, implicit int to float conversions at known places), and a pass
// whose Source wraps "clamp_to_border" reads black outside the texture, as
// RetroArch's border does.

const dirOf = (path) => path.slice(0, path.lastIndexOf('/') + 1)
function join(dir, rel) {
  const parts = (dir + rel).split('/'),
    out = []
  for (const p of parts) {
    if (p === '..') out.pop()
    else if (p !== '.') out.push(p)
  }
  return out.join('/')
}

// Inline #include "x" recursively, relative to the including file.
export function inline(files, path, seen = []) {
  const text = files[path]
  if (text == null) throw new Error('crt-beans: missing ' + path)
  return text.replace(/^[ \t]*#include\s+"([^"]+)"[^\n]*$/gm, (_, rel) => {
    const target = join(dirOf(path), rel)
    if (seen.includes(target)) return ''
    return inline(files, target, [...seen, target])
  })
}

// GLSL 4.50 accepts these mixed int/float expressions; ES 3.00 does not.
// Each fix is an exact text match in the upstream source.
const FIXES = [
  ['float t0 = start * source_size.z;', 'float t0 = float(start) * source_size.z;'],
  ['float t1 = (pix_x + 1) * source_size.z;', 'float t1 = float(pix_x + 1) * source_size.z;'],
  ['float delta = (distance_x + weight1 / scale) * params.SourceSize.z;', 'float delta = (float(distance_x) + weight1 / scale) * params.SourceSize.z;'],
  ['float delta = (distance_y + weight1 / scale) * params.SourceSize.w;', 'float delta = (float(distance_y) + weight1 / scale) * params.SourceSize.w;'],
]

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
`

// Black outside [0, 1]: RetroArch's clamp_to_border for the Source input.
const BORDER = `
vec4 beans_border(vec4 v, vec2 uv) {
  return any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0))) ? vec4(0.0) : v;
}
vec4 beans_textureLod(sampler2D s, vec2 uv, float l) { return beans_border(textureLod(s, uv, l), uv); }
vec4 beans_texture(sampler2D s, vec2 uv) { return beans_border(texture(s, uv), uv); }
#define beans_textureLodOffset(s, uv, l, o) beans_textureLod(s, (uv) + vec2(o) / vec2(textureSize(s, 0)), l)
`

// One .slang file into { vertex, fragment, format, parameters }.
export function convert(files, path, { border = false } = {}) {
  let text = inline(files, path)
  for (const [from, to] of FIXES) text = text.split(from).join(to)
  const format = /#pragma\s+format\s+(\w+)/.exec(text)?.[1] ?? null
  const parameters = {}
  for (const m of text.matchAll(/#pragma\s+parameter\s+(\w+)\s+"[^"]*"\s+([-\d.]+)/g))
    parameters[m[1]] ??= Number(m[2])
  text = text
    .replace(/^[ \t]*#version[^\n]*$/gm, '')
    .replace(/^[ \t]*#pragma\s+(parameter|format|name)[^\n]*$/gm, '')
    // Uniform blocks (UBO, push constants) into plain uniforms.
    .replace(/layout\s*\([^)]*\)\s*uniform\s+\w+\s*\{([^}]*)\}\s*\w*\s*;/g, (_, body) =>
      body
        .split(';')
        .map((m) => m.trim())
        .filter((m) => m && !/\bMVP\b/.test(m))
        .map((m) => `uniform ${m};`)
        .join('\n'),
    )
    .replace(/layout\s*\(\s*set\s*=\s*\d+\s*,\s*binding\s*=\s*\d+\s*\)\s*uniform/g, 'uniform')
    .replace(/layout\s*\(\s*location\s*=\s*\d+\s*\)\s*/g, '')
    .replace(/\bparams\./g, '')
    .replace(/MVP\s*\*\s*Position/g, 'Position')
    // vec3[N] name = { a, b };  ->  vec3[N] name = vec3[N](a, b);
    .replace(/\b(\w+)\[(\d+)\]\s+(\w+)\s*=\s*\{([\s\S]*?)\};/g, '$1[$2] $3 = $1[$2]($4);')
  // An identical #define twice (two includes) is an error in ES.
  const defined = new Set()
  text = text.replace(/^[ \t]*#define\s+(\w+)\b[^\n]*$/gm, (line, name) => {
    if (defined.has(name)) return ''
    defined.add(name)
    return line
  })
  const parts = text.split(/^[ \t]*#pragma\s+stage\s+(vertex|fragment)[^\n]*$/m)
  const shared = parts[0],
    stage = {}
  for (let i = 1; i < parts.length; i += 2) stage[parts[i]] = parts[i + 1]
  let fragment = stage.fragment
  if (border && /uniform\s+sampler2D\s+Source\s*;/.test(fragment))
    fragment = fragment
      .replace(/(uniform\s+sampler2D\s+Source\s*;)/, `$1\n${BORDER}`)
      .replace(/\btextureLodOffset\s*\(\s*Source\b/g, 'beans_textureLodOffset(Source')
      .replace(/\btextureLod\s*\(\s*Source\b/g, 'beans_textureLod(Source')
      .replace(/\btexture\s*\(\s*Source\b/g, 'beans_texture(Source')
  return {
    vertex: HEADER + shared + stage.vertex,
    fragment: HEADER + shared + fragment,
    format,
    parameters,
  }
}

// A .slangp preset (with #reference) into { passes, textures, parameters }.
export function preset(files, path) {
  const values = {}
  function read(p) {
    const text = files[p]
    if (text == null) throw new Error('crt-beans: missing ' + p)
    const own = {}
    for (const raw of text.split('\n')) {
      const ref = /^\s*#reference\s+"([^"]+)"/.exec(raw)
      if (ref) {
        read(join(dirOf(p), ref[1]))
        continue
      }
      const line = raw.replace(/\/\/.*$/, '').trim()
      const m = /^(\w+)\s*=\s*"?([^"]*?)"?$/.exec(line)
      if (m) own[m[1]] = m[2]
    }
    // Paths in a preset are relative to that preset.
    for (const [k, v] of Object.entries(own))
      values[k] = /^shader\d+$/.test(k) || /Tex$/.test(k) ? join(dirOf(p), v) : v
  }
  read(path)
  const count = Number(values.shaders)
  const passes = []
  for (let i = 0; i < count; i++) {
    const get = (k) => values[k + i]
    passes.push({
      shader: get('shader'),
      alias: get('alias') ?? null,
      linear: get('filter_linear') === 'true',
      wrap: get('wrap_mode') ?? 'clamp_to_border',
      scaleType: [get('scale_type_x') ?? get('scale_type'), get('scale_type_y') ?? get('scale_type')],
      scale: [Number(get('scale_x') ?? get('scale') ?? 1), Number(get('scale_y') ?? get('scale') ?? 1)],
    })
  }
  const textures = {}
  for (const name of (values.textures ?? '').split(';').filter(Boolean))
    textures[name] = { path: values[name], linear: values[name + '_linear'] === 'true', wrap: values[name + '_wrap_mode'] ?? 'clamp_to_border' }
  const reserved = /^(shaders|textures|shader|alias|filter_linear|wrap_mode|mipmap_input|scale|scale_type|scale_x|scale_y|scale_type_x|scale_type_y|float_framebuffer|srgb_framebuffer)\d*$/
  const parameters = {}
  for (const [k, v] of Object.entries(values))
    if (!reserved.test(k) && !(k in textures) && !/_(linear|wrap_mode|mipmap)$/.test(k) && v !== '' && !isNaN(Number(v)))
      parameters[k] = Number(v)
  return { passes, textures, parameters }
}

// Output size of a pass. The last pass always fills the viewport.
export function passSize(pass, last, source, viewport) {
  return [0, 1].map((a) => {
    const type = pass.scaleType[a] ?? (last ? 'viewport' : 'source')
    const base = type === 'viewport' ? viewport[a] : type === 'absolute' ? 1 : source[a]
    return Math.max(1, Math.round(base * pass.scale[a]))
  })
}
