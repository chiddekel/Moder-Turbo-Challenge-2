// CRT on the GPU: a Sony Trinitron TV fed a North American PlayStation's
// NTSC composite signal (512x384 here), as in a 1990s US living room. The signal path, the
// tube and the set's ageing are simulated, cool-retro-term style:
// - composite NTSC decode (YIQ): luma with the set's sharpness peaking
//   (slight ringing), I limited to ~1.3 MHz and Q to ~0.5 MHz, 3.58 MHz
//   subcarrier residue in luma (dot crawl), a hue drift that grows with age
//   ("never the same colour"), snow and the slow 60 Hz hum bar;
// - Trinitron geometry: face curved across only, overscan, misconvergence
//   growing to the edges;
// - glass and light: halation in the faceplate, room reflection, bezel;
// - tube life: the raster breathes with picture load (HV sag), switching on
//   degausses (colour wobble), switching off collapses to a line and a dot;
// - an age knob (0 new .. 100 worn) scales noise, hum, misconvergence,
//   halation, breathing and colour fade.
//
// One fragment shader draws the tube face in a single pass at device
// resolution. Per pixel it works in linear light:
// - the electron gun: the video drive (the contrast and brightness knobs
//   act here, ahead of the gun) sets each channel's beam current;
// - the spot: a Gaussian across the line whose width grows with the
//   current (bright lines bloom into the gap, dark ones stay thin),
//   integrated over the device pixel, and a short Gaussian along the line
//   (the soft filter), energy preserved;
// - the beam: one beam scans the NTSC raster in real time (BEAM: 263-line
//   240p fields at ~59.83 Hz, 63.556 us lines, 240 picture lines); every
//   point knows when it was last hit, and its P22 phosphors (PHOSPHOR) give off light from each hit.
//   Each display frame shows the light emitted within its window: whole
//   fields on 60-90 Hz displays (steady, as the eye sees it), the frame's
//   own slice of the scan on 100 Hz and faster ones (the beam rolls).
// - the aperture grille: vertical R, G, B stripes in device pixels (never
//   resampled into moire), and a gentle falloff to the corners.
// The tube's face (aperture grille, scan-line gaps, darker corners) is a
// separate layer on top of everything, menus and HUD included, for the
// whole session: the shader then draws only the beam, and the face layer
// masks the beam and the page alike.
//
// The same tube core runs in two places. Before the race (loading screen,
// title) it has its own canvas fed with still pictures. In the race it runs
// inside the game's own WebGL context: the game's last pass writes the
// 512x384 signal into a texture and the tube draws it straight to the
// screen, so no frame is ever read back from the GPU.
import { lang, t } from './i18n.js'

export const COLUMNS = 512,
  ROWS = 384
const GLOW_MS = 60,
  // The face layer's grille passes more light than the beam's own (0.38):
  // the page under it has no hotter gun to make up for it.
  FACE_GRILLE = 0.62
// The beam: NTSC as a PlayStation sends it, non-interlaced (240p): fields
// of 263 lines of 63.556 us (1/15734 Hz), so ~59.83 fields a second; 240
// lines carry picture, from line 22; each line's picture lasts 52.66 us,
// starting 9.4 us after the sync edge (sync 4.7 us + back porch 4.7 us).
const LINE = 1 / 15734.264
export const BEAM = {
  field: 263 * LINE,
  line: LINE,
  active: 52.66e-6,
  start: 9.4e-6,
  first: 21,
  lines: 240,
}
// P22 phosphors as sums of exponential decays [share, time constant s]:
// red Y2O2S:Eu ~0.9 ms; green ZnS:Cu,Al and blue ZnS:Ag fall in tens of
// microseconds with a faint slow tail.
export const PHOSPHOR = [
  [[1, 0.9e-3]],
  [[0.95, 60e-6], [0.05, 5e-3]],
  [[0.97, 25e-6], [0.03, 3e-3]],
]

// Light one phosphor component emits within the window [now - win, now],
// summed over every past hit of the beam (the last one `u` seconds ago, the
// others a field apart), relative to its steady-state average. A window of
// whole fields gives exactly 1 wherever the beam is; a shorter one shows
// the beam rolling down the screen.
export function emitted(u, win, tau, T = BEAM.field) {
  let e = 0,
    s = u
  for (let k = 0; k < 8 && s < win; k++, s += T) e += tau * (1 - Math.exp(-s / tau))
  e += (tau * (1 - Math.exp(-win / tau)) * Math.exp(-(s - win) / tau)) / (1 - Math.exp(-T / tau))
  return e / ((tau * win) / T)
}
// Integration window for a display frame of `dt` seconds: fast displays
// (100 Hz and up) show each frame's own slice of the scan; slower ones
// integrate whole fields, as the eye does, so the picture is steady.
export const windowFor = (dt, T = BEAM.field) => (dt < 0.01 ? dt : T * Math.max(1, Math.round(dt / T)))

// Whether the face layer is up; every tube core (still and in-race) reads it.
let faceUp = false
// Power switch times (ms, performance.now), shared by every tube core.
const power = { on: performance.now(), off: 0 }
export const OFF_MS = 450

// The C key steps round the screens: CRT, CRT2, no tube, CRT again.
export function nextScreen(on, model) {
  if (!on) return { on: true, model: 'crt' }
  if (model !== 'crt2') return { on: true, model: 'crt2' }
  return { on: false, model: 'crt2' }
}

// Power-on and power-off envelope at time `now` (ms): warm-up light level,
// degauss strength, and the raster's vertical/horizontal size while it
// collapses to a line and then a dot.
export function powerCurve(now, p = power) {
  const since = now - p.on
  const out = {
    light: Math.min(1, Math.max(0, since / 800)) ** 0.7,
    degauss: since < 0 ? 0 : Math.exp(-since / 450),
    v: 1,
    h: 1,
  }
  if (p.off && now >= p.off) {
    const k = Math.min(1, (now - p.off) / OFF_MS)
    out.v = Math.max(0.004, 1 - k * 3)
    out.h = k < 0.33 ? 1 : Math.max(0.01, 1 - (k - 0.33) * 1.5)
  }
  return out
}

// Cheap counters for tools/turbo-fps.mjs.
export const stats = (globalThis.turboStats ??= {
  draw: 0,
  drawMs: 0,
  tube: 0,
  tubeMs: 0,
})

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// Composite NTSC decode and the electron gun, at signal size: the decoded
// picture's video drive (contrast and brightness ahead of the gun) into
// beam current. Stored as current / RANGE.
const DRIVE = `#version 300 es
precision highp float;
uniform sampler2D signal;
uniform float gain, bias, range, time, age;
out vec4 color;
const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
vec3 yiq(ivec2 p) {
  p = clamp(p, ivec2(0), ivec2(${COLUMNS - 1}, ${ROWS - 1}));
  return toYIQ * texelFetch(signal, p, 0).rgb;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  // Luma, with the set's sharpness peaking: a slight ring at edges.
  float k[5] = float[](-0.06, 0.22, 0.68, 0.22, -0.06);
  float y = 0.0;
  for (int i = -2; i <= 2; i++) y += k[i + 2] * yiq(p + ivec2(i, 0)).x;
  // Chroma: I about 1.3 MHz wide, Q about 0.5 MHz.
  vec2 c = vec2(0.0), w = vec2(0.0);
  for (int i = -6; i <= 6; i++) {
    vec2 g = exp(-float(i * i) / vec2(8.0, 30.0));
    c += g * yiq(p + ivec2(i, 0)).yz;
    w += g;
  }
  c /= w;
  // 3.58 MHz subcarrier residue in luma (dot crawl): 227.5 cycles a line,
  // so the phase flips every line, and again each odd-length (263) field.
  float ph = float(p.x) * 2.313 + float(p.y) * 3.1416 + floor(time * 59.83) * 3.1416;
  vec2 here = yiq(p).yz;
  y += (0.035 + 0.06 * age) * (here.x * sin(ph) + here.y * cos(ph));
  // Snow and the hum bar, rolling slowly (60 Hz mains against 59.83 Hz).
  y += (hash(vec2(p) + fract(time * 7.13) * 91.0) - 0.5) * (0.012 + 0.05 * age * age);
  y *= 1.0 - (0.01 + 0.04 * age) * (0.5 + 0.5 * sin(6.2832 * (gl_FragCoord.y / ${ROWS}.0 - time * 0.17)));
  // An ageing set drifts in hue and fades.
  float h = 0.12 * age;
  c = mat2(cos(h), sin(h), -sin(h), cos(h)) * c * (1.0 - 0.15 * age);
  vec3 rgb = max(toRGB * vec3(y, c), 0.0);
  color = vec4(clamp(pow(rgb, vec3(2.2)) * gain + bias, 0.0, 4.0) / range, 1.0);
}`

// The tube face, per device pixel. One beam draws the picture: each of the
// 288 lines is swept at its own moment of the field, and what this pixel
// shows is the light its phosphors give off within the window, from every
// time the beam crossed it (spot profile across the line, P22 decays).
const TUBE = `#version 300 es
precision highp float;
uniform sampler2D signal, current;
uniform vec2 size; // signal columns, beam lines
uniform float sharp, range;
uniform float pixel; // device pixel height in scan lines
uniform float stripe; // grille stripe width, device pixels
uniform float face; // 1: grille and corners here; 0: the face layer has them
uniform float age, time, light0, degauss;
uniform vec2 raster; // vertical, horizontal size while switching off
uniform vec2 converge; // misconvergence at the edge, in uv
uniform float phase; // seconds since the current field began
uniform float win; // integration window, seconds
vec2 tuv;
const float T = ${BEAM.field};
float comp(float u, float tau) {
  float e = 0.0, s = u;
  for (int k = 0; k < 8; k++) {
    if (s >= win) break;
    e += tau * (1.0 - exp(-s / tau));
    s += T;
  }
  e += tau * (1.0 - exp(-win / tau)) * exp(-(s - win) / tau) / (1.0 - exp(-T / tau));
  return e / (tau * win / T);
}
// Each channel's light from a line the beam crossed at th (s in the field).
vec3 emit(float th) {
  float u = mod(phase - th, T);
  return vec3(${PHOSPHOR.map((c) => c.map(([a, tau]) => `${a.toFixed(3)} * comp(u, ${tau.toExponential(2)})`).join(' + ')).join(', ')});
}
in vec2 uv;
out vec4 color;
// Error function, Abramowitz-Stegun 7.1.27 (error below 5e-4).
vec3 erf(vec3 x) {
  vec3 a = abs(x);
  vec3 t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  return sign(x) * (1.0 - 1.0 / (t * t * t * t));
}
// One scan line's light at this pixel. Along the line the current is
// interpolated; across it the spot is a Gaussian whose sigma (in line
// pitches) grows from 0.17 dark to 0.36 at full drive, integrated over the
// device pixel so the gaps stay sharp without aliasing.
vec3 line(float row, float dy) {
  float v = (row + 0.5) / size.y, e = (tuv.x * 2.0 - 1.0);
  // When the beam crossed this point: lines count from the top.
  float th = (${BEAM.first}.0 + (size.y - 1.0 - row)) * ${BEAM.line} + ${BEAM.start} + tuv.x * ${BEAM.active};
  float off = converge.x * e * abs(e);
  vec3 c = vec3(
    textureLod(current, vec2(tuv.x + off, v), 0.0).r,
    textureLod(current, vec2(tuv.x, v), 0.0).g,
    textureLod(current, vec2(tuv.x - off, v), 0.0).b) * range;
  vec3 sigma = mix(vec3(0.17), vec3(0.36), clamp(sqrt(c), 0.0, 1.0));
  vec3 k = 0.7071 / sigma;
  float h = 0.5 * pixel;
  return emit(th) * c * (erf((dy + h) * k) - erf((dy - h) * k)) / (4.0 * h);
}
void main() {
  // The sharp picture, with the tube switched off.
  if (sharp > 0.5) {
    color = vec4(texture(signal, uv).rgb, 1.0);
    return;
  }
  // Trinitron geometry: the face is curved across only; overscan; the raster
  // breathes with the beam load (HV sag) and collapses when switched off.
  float apl = dot(textureLod(current, vec2(0.5), 9.0).rgb * range, vec3(0.3, 0.59, 0.11));
  vec2 n = uv * 2.0 - 1.0;
  vec2 s = vec2(n.x * (1.0 + 0.04 * n.x * n.x), n.y * (1.0 + 0.03 * n.x * n.x));
  s *= 0.975 / (1.0 + (0.004 + 0.02 * age) * apl);
  s.x += degauss * 0.012 * sin(n.y * 18.0 + time * 50.0);
  s /= vec2(raster.y, raster.x);
  if (abs(s.x) > 1.0 || abs(s.y) > 1.0) {
    color = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  tuv = s * 0.5 + 0.5;
  // Signal rows are stored bottom-up, like GL.
  float y = tuv.y * size.y;
  float row = min(floor(y), size.y - 1.0);
  float dy = y - row - 0.5;
  float other = dy < 0.0 ? row - 1.0 : row + 1.0;
  vec3 light = line(row, dy);
  if (other >= 0.0 && other < size.y) light += line(other, y - other - 0.5);
  // The grille passes about 60% of the light: the gun runs hotter.
  light *= 1.7;
  // Halation: light scattered in the faceplate glass, and its veil.
  light += (0.05 + 0.08 * age) * textureLod(current, tuv, 3.5).rgb * range + 0.015 * apl;
  // Degauss on switching on: colour blotches that swirl and fade; an old
  // set keeps a faint magnetised tint in the corners.
  float a = 4.0 * n.x + 3.0 * n.y + time * 30.0;
  light *= 1.0 + degauss * 0.6 * vec3(sin(a), sin(a + 2.094), sin(a + 4.189));
  light *= 1.0 + 0.08 * age * n.x * n.y * vec3(1.0, -0.5, 0.2);
  // Warm-up, and the dot glowing brighter as the raster collapses.
  light *= light0 * min(4.0, inversesqrt(raster.x * raster.y));
  // Rounded raster corners.
  light *= smoothstep(1.0, 0.97, max(abs(s.x), abs(s.y)) * 0.5 + 0.5 * length(s) * 0.72);
  int ch = int(mod(floor(gl_FragCoord.x / stripe), 3.0));
  vec3 grille = vec3(0.38);
  grille[ch] = 1.0;
  light *= face > 0.5
    ? grille * (1.0 - 0.1 * n.x * n.x) * (1.0 - 0.14 * n.y * n.y)
    : vec3(${(((1 + 2 * 0.38) / 3) / ((1 + 2 * FACE_GRILLE) / 3)).toFixed(3)});
  color = vec4(pow(min(light, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}`

// The selected tube in a WebGL2 context: CRT (classicScreen below) or CRT2
// (crt-beans, beans.js, loaded on first use). Same draw contract for both.
export function screen(gl) {
  const classic = classicScreen(gl)
  let crt2 = null,
    loading = false
  return function draw(signal, width, height, knobs, sharp = false, steady = false) {
    if (knobs.model === 'crt2') {
      if (crt2) return crt2(signal, width, height, { ...knobs, columns: COLUMNS, rows: ROWS }, sharp)
      if (!loading) {
        loading = true
        import('./beans.js')
          .then((m) => {
            crt2 = m.beans(gl)
            dispatchEvent(new Event('crtready'))
          })
          .catch((e) => console.error('CRT2: ' + e))
      }
    }
    return classic(signal, width, height, knobs, sharp, steady)
  }
}

// Tube core in a WebGL2 context. It owns its programs, vertex array and
// afterglow buffers; the signal is a texture of COLUMNS x ROWS given at
// each draw. It draws to the default framebuffer and leaves GL state
// changed: a host such as three.js must reset its state cache afterwards.
function classicScreen(gl) {
  function program(fragment) {
    const p = gl.createProgram()
    for (const [type, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        console.error('CRT: ' + gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'corner')
    gl.linkProgram(p)
    return p
  }
  // Beam current and afterglow need range beyond 1: half floats where the
  // GPU renders them, otherwise 8 bits over a range of 4.
  const half = !!gl.getExtension('EXT_color_buffer_float'),
    range = half ? 1 : 4
  function buffer(levels = 1) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      levels,
      half ? gl.RGBA16F : gl.RGBA8,
      COLUMNS,
      ROWS,
    )
    const f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      t,
      0,
    )
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { t, f }
  }
  // The beam current keeps mipmaps: picture load (breathing) and halation.
  const current = buffer(10)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  const driving = program(DRIVE),
    tube = program(TUBE)
  const at = (p, n) => gl.getUniformLocation(p, n)
  const u = {
    gain: at(driving, 'gain'),
    bias: at(driving, 'bias'),
    phase: at(tube, 'phase'),
    win: at(tube, 'win'),
    time: at(driving, 'time'),
    age: at(driving, 'age'),
    tAge: at(tube, 'age'),
    tTime: at(tube, 'time'),
    light0: at(tube, 'light0'),
    degauss: at(tube, 'degauss'),
    raster: at(tube, 'raster'),
    converge: at(tube, 'converge'),
    pixel: at(tube, 'pixel'),
    stripe: at(tube, 'stripe'),
    sharp: at(tube, 'sharp'),
    face: at(tube, 'face'),
  }
  for (const p of [driving, tube]) {
    gl.useProgram(p)
    gl.uniform1i(at(p, 'signal'), 0)
    gl.uniform1i(at(p, 'current'), 1)
    gl.uniform1i(at(p, 'glow'), 2)
    gl.uniform1f(at(p, 'range'), range)
  }
  gl.uniform2f(at(tube, 'size'), COLUMNS, BEAM.lines)
  let lastDraw = 0,
    frameDt = 1 / 60
  function pass(p, target, width, height) {
    gl.useProgram(p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, width, height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  // One tube frame: gun and afterglow at signal size, then the face at
  // width x height.
  // steady: a still picture drawn only on change integrates whole fields.
  return function draw(signal, width, height, knobs, sharp = false, steady = false) {
    const t0 = performance.now(),
      dt = Math.min(100, Math.max(1, t0 - (lastDraw || t0 - 16.7)))
    lastDraw = t0
    gl.bindVertexArray(vao)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.SCISSOR_TEST)
    gl.disable(gl.CULL_FACE)
    gl.colorMask(true, true, true, true)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, signal)
    if (!sharp) {
      gl.useProgram(driving)
      gl.uniform1f(u.gain, 2 ** ((knobs.contrast - 50) / 25))
      gl.uniform1f(u.bias, ((knobs.brightness - 50) / 50) * 0.12)
      gl.uniform1f(u.time, (t0 / 1000) % 1000)
      gl.uniform1f(u.age, (knobs.age ?? 35) / 100)
      pass(driving, current.f, COLUMNS, ROWS)
      gl.bindTexture(gl.TEXTURE_2D, current.t)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.bindTexture(gl.TEXTURE_2D, signal)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, current.t)
    }
    gl.useProgram(tube)
    gl.uniform1f(u.pixel, BEAM.lines / height)
    frameDt += (dt / 1000 - frameDt) * 0.1
    gl.uniform1f(u.phase, (t0 / 1000) % BEAM.field)
    gl.uniform1f(u.win, steady ? BEAM.field : windowFor(frameDt))
    gl.uniform1f(
      u.stripe,
      Math.max(1, Math.round((devicePixelRatio || 1) / 1.5)),
    )
    gl.uniform1f(u.sharp, sharp ? 1 : 0)
    gl.uniform1f(u.face, faceUp ? 0 : 1)
    const pw = powerCurve(t0),
      age = (knobs.age ?? 35) / 100
    gl.uniform1f(u.tAge, age)
    gl.uniform1f(u.tTime, (t0 / 1000) % 1000)
    gl.uniform1f(u.light0, pw.light)
    gl.uniform1f(u.degauss, pw.degauss)
    gl.uniform2f(u.raster, pw.v, pw.h)
    gl.uniform2f(u.converge, (0.4 + 1.6 * age) / COLUMNS, 0)
    pass(tube, null, width, height)
    gl.bindVertexArray(null)
    stats.tube++
    stats.tubeMs += performance.now() - t0
  }
}

const layer = (id, css) => {
  const c = document.createElement('canvas')
  c.id = id
  c.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;' +
    css
  return c
}

// The tube face over the whole page: grille stripes in device pixels, the
// gaps between the 240 scan lines and the corner falloff, multiplied onto
// everything below. It never takes input.
function tubeFace() {
  const el = document.createElement('div')
  el.id = 'tubeface'
  el.setAttribute('aria-hidden', 'true')
  const off = Math.round(255 * FACE_GRILLE)
  function fit() {
    const r = devicePixelRatio || 1,
      stripe = Math.max(1, Math.round(r / 1.5)) / r,
      pitch = innerHeight / BEAM.lines
    el.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:none;' +
      'mix-blend-mode:multiply;background-blend-mode:multiply;' +
      `background:` +
      // Gaps between scan lines: line centres clear, boundaries dim.
      `linear-gradient(#9a9a9a, #fff 30%, #fff 70%, #9a9a9a) 0 0/100% ${pitch}px repeat-y,` +
      `linear-gradient(90deg, rgb(255,${off},${off}) 0 ${stripe}px, rgb(${off},255,${off}) ${stripe}px ${2 * stripe}px, rgb(${off},${off},255) ${2 * stripe}px) 0 0/${3 * stripe}px 100% repeat-x,` +
      'radial-gradient(ellipse at center, #fff 45%, #c6c6c6 100%),#fff'
  }
  fit()
  addEventListener('resize', fit)
  // The set's bezel (rounded screen opening, dark plastic) and the room's
  // reflection on the glass.
  const bezel = document.createElement('div'),
    glass = document.createElement('div')
  bezel.style.cssText =
    'position:absolute;inset:1.1vmin;border-radius:2.4vmin/3vmin;' +
    'box-shadow:0 0 0 100vmax #0b0b0c,inset 0 0 2.6vmin rgba(0,0,0,.55)'
  glass.style.cssText =
    'position:absolute;inset:0;mix-blend-mode:screen;' +
    'background:radial-gradient(ellipse 60% 45% at 28% 18%,rgba(255,255,255,.055),transparent 70%),' +
    'linear-gradient(160deg,rgba(255,255,255,.03),transparent 40%)'
  el.append(glass, bezel)
  // Beside <body>, not in it: the title replaces the body's content.
  document.documentElement.append(el)
  return el
}

// The session's tube. Later calls return the same one.
export function crt() {
  if (globalThis.__tube) return globalThis.__tube
  const glow = layer('glow', '')
  glow.className = 'glow'
  const face = tubeFace()
  let box = null,
    on = true,
    live = false
  // Contrast, brightness and age 0-100; the tube model (see adjust below).
  let knobs = { contrast: 50, brightness: 50, age: 35, model: 'crt' }
  try {
    knobs = { ...knobs, ...JSON.parse(localStorage.getItem('turbo-crt')) }
  } catch {}
  const gl = glow.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
  })
  const draw = gl && screen(gl)
  let signal = null
  if (gl) {
    signal = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, signal)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, COLUMNS, ROWS)
    glow.addEventListener('webglcontextlost', (e) => e.preventDefault())
  } else on = false
  show()

  // The still tube's canvas covers its screen in device pixels.
  function buildMask() {
    if (!box) return
    const r = devicePixelRatio || 1,
      rect = box.getBoundingClientRect()
    const w = Math.ceil(rect.width * r - 0.01),
      h = Math.ceil(rect.height * r - 0.01)
    if (!w || !h || (glow.width === w && glow.height === h)) return
    glow.width = w
    glow.height = h
    glow.style.width = w / r + 'px'
    glow.style.height = h / r + 'px'
    settle()
  }
  const resized = new ResizeObserver(buildMask)
  addEventListener('crtready', () => settle(1500))
  addEventListener('resize', buildMask)

  // Contrast and brightness, 0-100 each; 50/50 is the picture as sent.
  // Contrast is the video gain (x0.25 to x4), brightness the black level
  // (+-0.12 of full light), both ahead of the gun.
  function adjust(name, value) {
    knobs = { ...knobs, [name]: Math.max(0, Math.min(100, Math.round(value))) }
    settle()
    save()
    return knobs[name]
  }
  function save() {
    try {
      localStorage.setItem('turbo-crt', JSON.stringify(knobs))
    } catch {}
  }
  // CRT or CRT2 (crt-beans). CRT2 draws its own mask: the face layer steps aside.
  function setModel(model) {
    knobs = { ...knobs, model: model === 'crt2' ? 'crt2' : 'crt' }
    save()
    show()
    settle(1500)
    return knobs.model
  }

  // The still tube draws after a new picture or a change and for a few
  // frames more while the afterglow settles. Nothing runs while idle.
  let until = 0,
    frame = 0
  function render(now) {
    frame = 0
    if (!on || live || !gl || gl.isContextLost()) return
    draw(signal, glow.width, glow.height, knobs, false, true)
    if (now < until) frame = requestAnimationFrame(render)
  }
  function settle(ms = 5 * GLOW_MS) {
    until = Math.max(until, performance.now() + ms)
    if (!frame && on && !live && gl) frame = requestAnimationFrame(render)
  }
  // A still picture (loading screen, title) scaled to cover the screen.
  function still(image, shade) {
    if (!image.naturalWidth || !gl) return
    const c = document.createElement('canvas')
    c.width = COLUMNS
    c.height = ROWS
    const g = c.getContext('2d')
    // Cover-fit in screen space, then squeeze to the 512x384 signal.
    g.save()
    g.scale(COLUMNS / innerWidth, ROWS / innerHeight)
    const s = Math.max(
      innerWidth / image.naturalWidth,
      innerHeight / image.naturalHeight,
    )
    g.drawImage(
      image,
      (innerWidth - image.naturalWidth * s) / 2,
      (innerHeight - image.naturalHeight * s) / 2,
      image.naturalWidth * s,
      image.naturalHeight * s,
    )
    g.restore()
    if (shade) shade(g, COLUMNS, ROWS)
    gl.bindTexture(gl.TEXTURE_2D, signal)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    settle()
  }
  function show() {
    faceUp = on && knobs.model !== 'crt2'
    face.hidden = !faceUp
    glow.style.display = on && !live ? '' : 'none'
    box?.classList.toggle('crt', on && !live)
  }
  // Move the tube onto a new screen.
  function attach(screenBox, before) {
    if (box) resized.unobserve(box)
    box = screenBox
    if (before) before.before(glow)
    else box.append(glow)
    resized.observe(box)
    show()
    buildMask()
    // First picture on this screen: the set warms up and degausses.
    settle(1600)
  }
  // From the race on, the game draws the tube in its own context: the
  // still tube's canvas steps aside and stops.
  function goLive() {
    live = true
    show()
  }
  // The power switch: off collapses the raster first, on warms up and
  // degausses.
  let switching = 0
  function toggle() {
    if (!gl || switching) return
    if (on) {
      power.off = performance.now()
      settle(OFF_MS + 50)
      switching = setTimeout(() => {
        switching = 0
        power.off = 0
        on = false
        show()
      }, OFF_MS)
      return
    }
    power.on = performance.now()
    on = true
    show()
    settle(1600)
  }
  // CRT, CRT2, off, CRT... The model changes at once; off and on go
  // through the power switch, so the raster collapses and warms up.
  function cycle() {
    if (!gl || switching) return
    const next = nextScreen(on, knobs.model)
    if (next.model !== knobs.model) setModel(next.model)
    if (next.on !== on) toggle()
    dispatchEvent(new Event('crtknobs'))
  }
  // On-screen display of the monitor, drawn over the tube.
  const osd = document.createElement('div')
  osd.style.cssText =
    'position:absolute;left:50%;top:12%;translate:-50% 0;z-index:9;pointer-events:none;' +
    "font:bold 22px/1.3 'Courier New',monospace;color:#7dff6a;text-shadow:2px 2px 0 #000;" +
    'white-space:pre;opacity:0;transition:opacity .3s'
  let hide = 0
  function display(name) {
    const value = knobs[name],
      bar = '|'.repeat(Math.round(value / 5)).padEnd(20, '.')
    osd.textContent =
      t(name).toLocaleUpperCase(lang()) +
      ' ' +
      String(value).padStart(3) +
      '\n' +
      bar
    box?.append(osd)
    osd.style.opacity = 1
    clearTimeout(hide)
    hide = setTimeout(() => (osd.style.opacity = 0), 1500)
  }
  const keys = {
    KeyV: ['brightness', -5],
    KeyB: ['brightness', 5],
    KeyN: ['contrast', -5],
    KeyM: ['contrast', 5],
    Minus: ['brightness', -5],
    Equal: ['brightness', 5],
    BracketLeft: ['contrast', -5],
    BracketRight: ['contrast', 5],
  }
  addEventListener('keydown', (e) => {
    // Typing a stage code or a room name never touches the monitor.
    if (e.target.closest?.('input, select, textarea')) return
    if (e.code === 'KeyC') cycle()
    const key = keys[e.code]
    if (!key || !on) return
    adjust(key[0], knobs[key[0]] + key[1])
    display(key[0])
    dispatchEvent(new Event('crtknobs'))
  })
  return (globalThis.__tube = {
    attach,
    still,
    toggle,
    cycle,
    live: goLive,
    on: () => on,
    knobs: () => ({ ...knobs }),
    adjust,
    model: () => knobs.model,
    setModel,
  })
}
