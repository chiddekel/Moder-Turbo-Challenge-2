// CRT tube on the GPU, modelled on a broadcast PVM fed 512x384 RGB through
// a line multiplier in "PVM + soft filter" mode: 384 scan lines with dark
// gaps between them, a beam that widens with brightness, a soft spot along
// the line and a fine aperture grille.
//
// One fragment shader draws the tube face in a single pass at device
// resolution. Per pixel it works in linear light:
// - the electron gun: the video drive (the contrast and brightness knobs
//   act here, ahead of the gun) sets each channel's beam current;
// - the spot: a Gaussian across the line whose width grows with the
//   current (bright lines bloom into the gap, dark ones stay thin),
//   integrated over the device pixel, and a short Gaussian along the line
//   (the soft filter), energy preserved;
// - the phosphor: P22 light decays within microseconds, invisible at 60 Hz,
//   but 6% of it glows on for about 60 ms. That afterglow lives in a small
//   buffer at signal size, updated once per frame.
// - the aperture grille: vertical R, G, B stripes in device pixels (never
//   resampled into moire), and a gentle falloff to the corners.
// The tube's face (aperture grille, scan-line gaps, darker corners) is a
// separate layer on top of everything, menus and HUD included, for the
// whole session: the shader then draws only the beam, and the face layer
// masks the beam and the page alike.
//
// The same tube core runs in two places. Before the race (loading screen,
// title) it has its own canvas fed with still pictures. In the race it runs
// inside the game's own WebGL context: Strada's last pass writes the
// 512x384 signal into a texture and the tube draws it straight to the
// screen, so no frame is ever read back from the GPU.
import { lang, t } from './i18n.js'

export const COLUMNS = 512,
  ROWS = 384
const AFTERGLOW = 0.06,
  GLOW_MS = 60,
  // The face layer's grille passes more light than the beam's own (0.38):
  // the page under it has no hotter gun to make up for it.
  FACE_GRILLE = 0.62
// Whether the face layer is up; every tube core (still and in-race) reads it.
let faceUp = false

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

// The electron gun, at signal size: the video drive of each sample
// (contrast and brightness ahead of the gun) into beam current, through
// the soft filter along the line. Stored as current / RANGE.
const DRIVE = `#version 300 es
precision highp float;
uniform sampler2D signal;
uniform float gain, bias, range;
out vec4 color;
vec3 drive(ivec2 p) {
  p.x = clamp(p.x, 0, ${COLUMNS - 1});
  return clamp(pow(texelFetch(signal, p, 0).rgb, vec3(2.2)) * gain + bias, 0.0, 4.0);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 c = 0.2 * drive(p - ivec2(1, 0)) + 0.6 * drive(p) + 0.2 * drive(p + ivec2(1, 0));
  color = vec4(c / range, 1.0);
}`

// Afterglow, at signal size: A = A * fade + share * (1 - fade) * current.
const GLOW = `#version 300 es
precision highp float;
uniform sampler2D current, glow;
uniform float fade, range;
in vec2 uv;
out vec4 color;
void main() {
  vec3 c = texture(current, uv).rgb * range;
  color = vec4(texture(glow, uv).rgb * fade + ${AFTERGLOW} * (1.0 - fade) * c, 1.0);
}`

// The tube face, per device pixel: the beam spot of the two nearest scan
// lines and the afterglow.
const TUBE = `#version 300 es
precision highp float;
uniform sampler2D signal, current, glow;
uniform vec2 size;
uniform float sharp, range;
uniform float pixel; // device pixel height in scan lines
uniform float stripe; // grille stripe width, device pixels
uniform float face; // 1: grille and corners here; 0: the face layer has them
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
  vec3 c = texture(current, vec2(uv.x, (row + 0.5) / size.y)).rgb * range;
  vec3 sigma = mix(vec3(0.17), vec3(0.36), clamp(sqrt(c), 0.0, 1.0));
  vec3 k = 0.7071 / sigma;
  float h = 0.5 * pixel;
  return c * (erf((dy + h) * k) - erf((dy - h) * k)) / (4.0 * h);
}
void main() {
  // The sharp picture, with the tube switched off.
  if (sharp > 0.5) {
    color = vec4(texture(signal, uv).rgb, 1.0);
    return;
  }
  // Signal rows are stored bottom-up, like GL.
  float y = uv.y * size.y;
  float row = min(floor(y), size.y - 1.0);
  float dy = y - row - 0.5;
  float other = dy < 0.0 ? row - 1.0 : row + 1.0;
  vec3 light = line(row, dy);
  if (other >= 0.0 && other < size.y) light += line(other, y - other - 0.5);
  // The grille passes about 60% of the light: the gun runs hotter.
  light = light * ${(1 - AFTERGLOW).toFixed(2)} * 1.7 + texture(glow, uv).rgb * 1.7;
  int ch = int(mod(floor(gl_FragCoord.x / stripe), 3.0));
  vec3 grille = vec3(0.38);
  grille[ch] = 1.0;
  vec2 n = uv * 2.0 - 1.0;
  light *= face > 0.5
    ? grille * (1.0 - 0.1 * n.x * n.x) * (1.0 - 0.14 * n.y * n.y)
    : vec3(${(((1 + 2 * 0.38) / 3) / ((1 + 2 * FACE_GRILLE) / 3)).toFixed(3)});
  color = vec4(pow(min(light, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}`

// Tube core in a WebGL2 context. It owns its programs, vertex array and
// afterglow buffers; the signal is a texture of COLUMNS x ROWS given at
// each draw. It draws to the default framebuffer and leaves GL state
// changed: a host such as three.js must reset its state cache afterwards.
export function screen(gl) {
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
  function buffer() {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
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
  const current = buffer(),
    glows = [buffer(), buffer()]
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
    glowing = program(GLOW),
    tube = program(TUBE)
  const at = (p, n) => gl.getUniformLocation(p, n)
  const u = {
    gain: at(driving, 'gain'),
    bias: at(driving, 'bias'),
    fade: at(glowing, 'fade'),
    pixel: at(tube, 'pixel'),
    stripe: at(tube, 'stripe'),
    sharp: at(tube, 'sharp'),
    face: at(tube, 'face'),
  }
  for (const p of [driving, glowing, tube]) {
    gl.useProgram(p)
    gl.uniform1i(at(p, 'signal'), 0)
    gl.uniform1i(at(p, 'current'), 1)
    gl.uniform1i(at(p, 'glow'), 2)
    gl.uniform1f(at(p, 'range'), range)
  }
  gl.uniform2f(at(tube, 'size'), COLUMNS, ROWS)
  let flip = 0,
    lastDraw = 0
  function pass(p, target, width, height) {
    gl.useProgram(p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, width, height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  // One tube frame: gun and afterglow at signal size, then the face at
  // width x height.
  return function draw(signal, width, height, knobs, sharp = false) {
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
      pass(driving, current.f, COLUMNS, ROWS)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, current.t)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, glows[flip].t)
      gl.useProgram(glowing)
      gl.uniform1f(u.fade, Math.exp(-dt / GLOW_MS))
      pass(glowing, glows[flip ^ 1].f, COLUMNS, ROWS)
      flip ^= 1
      gl.bindTexture(gl.TEXTURE_2D, glows[flip].t)
    }
    gl.useProgram(tube)
    gl.uniform1f(u.pixel, ROWS / height)
    gl.uniform1f(
      u.stripe,
      Math.max(1, Math.round((devicePixelRatio || 1) / 1.5)),
    )
    gl.uniform1f(u.sharp, sharp ? 1 : 0)
    gl.uniform1f(u.face, faceUp ? 0 : 1)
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
// gaps between the 384 scan lines and the corner falloff, multiplied onto
// everything below. It never takes input.
function tubeFace() {
  const el = document.createElement('div')
  el.id = 'tubeface'
  el.setAttribute('aria-hidden', 'true')
  const off = Math.round(255 * FACE_GRILLE)
  function fit() {
    const r = devicePixelRatio || 1,
      stripe = Math.max(1, Math.round(r / 1.5)) / r,
      pitch = innerHeight / ROWS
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
  addEventListener('resize', buildMask)

  // Contrast and brightness, 0-100 each; 50/50 is the picture as sent.
  // Contrast is the video gain (x0.25 to x4), brightness the black level
  // (+-0.12 of full light), both ahead of the gun.
  let knobs = { contrast: 50, brightness: 50 }
  try {
    knobs = { ...knobs, ...JSON.parse(localStorage.getItem('turbo-crt')) }
  } catch {}
  function adjust(name, value) {
    knobs = { ...knobs, [name]: Math.max(0, Math.min(100, Math.round(value))) }
    settle()
    try {
      localStorage.setItem('turbo-crt', JSON.stringify(knobs))
    } catch {}
    return knobs[name]
  }

  // The still tube draws after a new picture or a change and for a few
  // frames more while the afterglow settles. Nothing runs while idle.
  let until = 0,
    frame = 0
  function render(now) {
    frame = 0
    if (!on || live || !gl || gl.isContextLost()) return
    draw(signal, glow.width, glow.height, knobs)
    if (now < until) frame = requestAnimationFrame(render)
  }
  function settle() {
    until = performance.now() + 5 * GLOW_MS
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
    faceUp = on
    face.hidden = !on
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
    settle()
  }
  // From the race on, the game draws the tube in its own context: the
  // still tube's canvas steps aside and stops.
  function goLive() {
    live = true
    show()
  }
  function toggle() {
    if (!gl) return
    on = !on
    show()
    settle()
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
    if (e.code === 'KeyC') toggle()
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
    live: goLive,
    on: () => on,
    knobs: () => ({ ...knobs }),
    adjust,
  })
}
