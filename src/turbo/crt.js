// CRT tube on the GPU, modelled on a broadcast PVM fed 512x384 RGB through a
// line multiplier in "PVM + soft filter" mode: 384 scan lines with dark
// gaps between them, a beam that widens with brightness, a soft spot along
// the line and a fine aperture grille.
//
// One fragment shader draws the tube face in a single pass at device
// resolution, so the CPU only uploads a 512x384 picture per frame. Per
// pixel it works in linear light:
// - the electron gun: the video drive (the contrast and brightness knobs
//   act here, ahead of the gun) sets each channel's beam current;
// - the spot: a Gaussian across the line whose width grows with the
//   current (bright lines bloom into the gap, dark ones stay thin), and a
//   short Gaussian along the line (the soft filter), energy preserved;
// - the phosphor: P22 light decays within microseconds, invisible at 60 Hz,
//   but 6% of it glows on for about 60 ms. That afterglow lives in a small
//   512x384 buffer updated once per frame.
// The aperture grille and the corner falloff are a static overlay (#mask)
// built in device pixels, so the menu and the HUD are seen through it too.
//
// One tube lives for the whole session, from the loading screen through
// the menu into the race. It draws only when a new picture arrives and
// while the afterglow fades; idle, it costs nothing.
const COLUMNS = 512,
  ROWS = 384,
  AFTERGLOW = 0.06,
  GLOW_MS = 60

// Cheap counters for tools/turbo-fps.mjs.
export const stats = (globalThis.turboStats ??= {
  draw: 0,
  drawMs: 0,
  tube: 0,
  tubeMs: 0,
})

const layer = (id, css) => {
  const c = document.createElement('canvas')
  c.id = id
  c.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;' +
    css
  return c
}

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// Afterglow, at signal size: A = A * fade + share * (1 - fade) * S.
const GLOW = `#version 300 es
precision highp float;
uniform sampler2D signal, glow;
uniform float fade, gain, bias;
in vec2 uv;
out vec4 color;
void main() {
  vec3 s = clamp(pow(texture(signal, uv).rgb, vec3(2.2)) * gain + bias, 0.0, 4.0);
  color = vec4(texture(glow, uv).rgb * fade + ${AFTERGLOW} * (1.0 - fade) * s, 1.0);
}`

const TUBE = `#version 300 es
precision highp float;
uniform sampler2D signal, glow;
uniform vec2 size;
uniform float gain, bias, pixel; // pixel: device pixel height in lines
in vec2 uv;
out vec4 color;
vec3 drive(vec3 c) {
  return clamp(pow(c, vec3(2.2)) * gain + bias, 0.0, 4.0);
}
// Error function, Abramowitz-Stegun 7.1.27 (error below 5e-4).
vec3 erf(vec3 x) {
  vec3 a = abs(x);
  vec3 t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  return sign(x) * (1.0 - 1.0 / (t * t * t * t));
}
// One scan line's light at this pixel: the line's samples along the beam
// through a short Gaussian (the soft filter), then the spot across it.
vec3 line(float row, float x, float dy) {
  float y = (row + 0.5) / size.y;
  float base = floor(x - 0.5);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int k = -1; k <= 2; k++) {
    float cx = base + float(k) + 0.5;
    float d = x - cx;
    float w = exp(-1.6 * d * d);
    sum += w * drive(texture(signal, vec2(cx / size.x, y)).rgb);
    total += w;
  }
  vec3 current = sum / total;
  // Spot sigma in line pitches: 0.17 dark, 0.36 at full drive. The spot is
  // integrated over the device pixel, so the gaps stay sharp without
  // aliasing at any screen height.
  vec3 sigma = mix(vec3(0.17), vec3(0.36), clamp(sqrt(current), 0.0, 1.0));
  vec3 k = 0.7071 / sigma;
  float h = 0.5 * pixel;
  return current * (erf((dy + h) * k) - erf((dy - h) * k)) / (4.0 * h);
}
void main() {
  // Signal rows are stored bottom-up, like GL.
  float x = uv.x * size.x,
    y = uv.y * size.y;
  float row = min(floor(y), size.y - 1.0);
  float dy = y - row - 0.5;
  float other = dy < 0.0 ? row - 1.0 : row + 1.0;
  vec3 light = line(row, x, dy);
  if (other >= 0.0 && other < size.y)
    light += line(other, x, y - other - 0.5);
  // The grille passes about 60% of the light: the gun runs hotter.
  light = light * ${(1 - AFTERGLOW).toFixed(2)} * 1.7 + texture(glow, uv).rgb * 1.7;
  color = vec4(pow(min(light, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}`

// The session's tube. Later calls return the same one.
export function crt() {
  if (globalThis.__tube) return globalThis.__tube
  const glow = layer('glow', ''),
    mask = layer('mask', 'mix-blend-mode:multiply;z-index:10')
  glow.className = 'glow'
  let box = null,
    on = true,
    dirty = true
  const gl = glow.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  })
  if (!gl) on = false

  // Aperture grille in device pixels, so it never gets resampled into
  // moire: vertical R, G, B stripes and a gentle falloff to the corners.
  // Transmission is linear light stored gamma-encoded: a multiply commutes
  // with the power curve.
  function buildMask() {
    if (!box) return
    const r = devicePixelRatio || 1,
      rect = box.getBoundingClientRect()
    const w = Math.ceil(rect.width * r - 0.01),
      h = Math.ceil(rect.height * r - 0.01)
    if (!w || !h) return
    if (glow.width !== w || glow.height !== h) {
      glow.width = w
      glow.height = h
      dirty = true
      wake()
    }
    if (mask.width === w && mask.height === h && mask.dataset.r == r) return
    mask.width = w
    mask.height = h
    mask.dataset.r = r
    mask.style.width = glow.style.width = w / r + 'px'
    mask.style.height = glow.style.height = h / r + 'px'
    const m = mask.getContext('2d'),
      img = m.createImageData(w, h),
      out = new Uint32Array(img.data.buffer)
    const lut = new Uint8Array(1025)
    for (let i = 0; i <= 1024; i++)
      lut[i] = Math.round(255 * (i / 1024) ** (1 / 2.2))
    const stripe = Math.max(1, Math.round(r / 1.5)),
      other = 0.38
    const across = new Float32Array(w)
    for (let x = 0; x < w; x++) {
      const nx = (2 * x) / w - 1
      across[x] = 1 - 0.1 * nx * nx
    }
    for (let y = 0; y < h; y++) {
      const ny = (2 * y) / h - 1,
        fall = 1 - 0.14 * ny * ny
      for (let x = 0; x < w; x++) {
        const ch = Math.floor(x / stripe) % 3,
          v = 1024 * across[x] * fall
        out[y * w + x] =
          0xff000000 |
          (lut[Math.round(v * (ch === 2 ? 1 : other))] << 16) |
          (lut[Math.round(v * (ch === 1 ? 1 : other))] << 8) |
          lut[Math.round(v * (ch === 0 ? 1 : other))]
      }
    }
    m.putImageData(img, 0, 0)
  }
  const resized = new ResizeObserver(buildMask)
  addEventListener('resize', buildMask)

  // GPU state: the signal texture, two afterglow buffers, two programs.
  let signal, glows, targets, tube, glowing, uniforms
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
  function texture(format, filter) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, COLUMNS, ROWS)
    return t
  }
  if (gl) {
    const half = !!gl.getExtension('EXT_color_buffer_float')
    signal = texture(gl.RGBA8, gl.NEAREST)
    glows = [0, 1].map(() => texture(half ? gl.RGBA16F : gl.RGBA8, gl.LINEAR))
    targets = glows.map((t) => {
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
      return f
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    )
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    glowing = program(GLOW)
    tube = program(TUBE)
    const at = (p, n) => gl.getUniformLocation(p, n)
    uniforms = [glowing, tube].map((p) => ({
      fade: at(p, 'fade'),
      gain: at(p, 'gain'),
      bias: at(p, 'bias'),
      pixel: at(p, 'pixel'),
    }))
    for (const p of [glowing, tube]) {
      gl.useProgram(p)
      gl.uniform1i(at(p, 'signal'), 0)
      gl.uniform1i(at(p, 'glow'), 1)
    }
    gl.uniform2f(at(tube, 'size'), COLUMNS, ROWS)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    glow.addEventListener('webglcontextlost', (e) => e.preventDefault())
  }

  // Contrast and brightness, 0-100 each; 50/50 is the picture as sent.
  // Contrast is the video gain (x0.25 to x4), brightness the black level
  // (+-0.12 of full light), both ahead of the gun.
  let knobs = { contrast: 50, brightness: 50 }
  try {
    knobs = { ...knobs, ...JSON.parse(localStorage.getItem('turbo-crt')) }
  } catch {}
  function adjust(name, value) {
    knobs = { ...knobs, [name]: Math.max(0, Math.min(100, Math.round(value))) }
    dirty = true
    wake()
    try {
      localStorage.setItem('turbo-crt', JSON.stringify(knobs))
    } catch {}
    return knobs[name]
  }

  // The tube draws once per new picture, plus a few frames after the last
  // one while the afterglow fades.
  let flip = 0,
    lastPicture = 0,
    lastDraw = 0,
    fresh = false,
    frame = 0
  function render(now) {
    frame = 0
    if (!on || !gl || gl.isContextLost()) return
    collect()
    const settling = now - lastPicture < 5 * GLOW_MS
    if (!fresh && !dirty && !settling) {
      // A read still on the GPU is picked up next frame.
      if (reads.length) wake()
      return
    }
    const t0 = performance.now()
    const dt = Math.min(100, Math.max(1, now - (lastDraw || now - 16.7)))
    lastDraw = now
    const gain = 2 ** ((knobs.contrast - 50) / 25),
      bias = ((knobs.brightness - 50) / 50) * 0.12
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, signal)
    // Afterglow step.
    gl.useProgram(glowing)
    gl.uniform1f(uniforms[0].fade, Math.exp(-dt / GLOW_MS))
    gl.uniform1f(uniforms[0].gain, gain)
    gl.uniform1f(uniforms[0].bias, bias)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, glows[flip])
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[flip ^ 1])
    gl.viewport(0, 0, COLUMNS, ROWS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    flip ^= 1
    // The tube face.
    gl.bindTexture(gl.TEXTURE_2D, glows[flip])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, glow.width, glow.height)
    gl.useProgram(tube)
    gl.uniform1f(uniforms[1].gain, gain)
    gl.uniform1f(uniforms[1].bias, bias)
    gl.uniform1f(uniforms[1].pixel, ROWS / glow.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    fresh = dirty = false
    stats.tube++
    stats.tubeMs += performance.now() - t0
    if (settling || reads.length) wake()
  }
  function wake() {
    if (!frame && on && gl) frame = requestAnimationFrame(render)
  }

  // A frame is one or more stacked views. Each snapshot is taken as soon as
  // its view is drawn, so split screen needs no 2D compositing pass.
  // A snapshot of the game's WebGL canvas is read asynchronously: the
  // pixels go into a pixel buffer and are collected once the GPU has
  // finished, usually one frame later, so the page never waits for the GPU.
  // Other pictures (2D canvases) are uploaded directly.
  let views = 1
  const reads = [],
    spare = []
  const contexts = new WeakMap()
  const glOf = (source) => {
    if (!contexts.has(source)) {
      const g = source.getContext('webgl2')
      contexts.set(source, g && g.isContextLost() ? null : g)
    }
    return contexts.get(source)
  }
  // Signal rows of a stacked view, bottom-up (the top view is slot 0).
  const rowsOf = (slot) => [((views - 1 - slot) * ROWS) / views, ROWS / views]
  const fit = document.createElement('canvas')
  fit.width = COLUMNS
  function upload(picture, width, height, slot) {
    const [y, rows] = rowsOf(slot)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, signal)
    if (ArrayBuffer.isView(picture)) {
      // GL pixels: already bottom-up.
      if (width !== COLUMNS || height !== rows) return
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        y,
        width,
        height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture,
      )
    } else {
      if (width !== COLUMNS || height !== rows) {
        fit.height = rows
        fit.getContext('2d').drawImage(picture, 0, 0, COLUMNS, rows)
        picture = fit
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        y,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture,
      )
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    }
    fresh = true
    lastPicture = performance.now()
  }
  // slot: which stacked view this snapshot is (top 0, bottom 1).
  function grab(source, slot = 0) {
    if (!on || !gl) return
    const g = glOf(source)
    if (!g) {
      upload(source, source.width, source.height, slot)
      wake()
      return
    }
    // A view still in flight is not read again.
    if (reads.some((read) => read.slot === slot)) return
    const width = g.drawingBufferWidth,
      height = g.drawingBufferHeight,
      size = width * height * 4,
      buffer = spare.pop() || g.createBuffer()
    g.bindBuffer(g.PIXEL_PACK_BUFFER, buffer)
    if (buffer.size !== size) {
      g.bufferData(g.PIXEL_PACK_BUFFER, size, g.STREAM_READ)
      buffer.size = size
      buffer.pixels = new Uint8Array(size)
    }
    g.readPixels(0, 0, width, height, g.RGBA, g.UNSIGNED_BYTE, 0)
    g.bindBuffer(g.PIXEL_PACK_BUFFER, null)
    const fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0)
    g.flush()
    reads.push({ g, buffer, fence, width, height, slot })
    wake()
  }
  function collect() {
    while (reads.length) {
      const { g, buffer, fence, width, height, slot } = reads[0]
      const state = g.clientWaitSync(fence, 0, 0)
      if (state === g.TIMEOUT_EXPIRED) break
      reads.shift()
      g.deleteSync(fence)
      if (state !== g.WAIT_FAILED) {
        g.bindBuffer(g.PIXEL_PACK_BUFFER, buffer)
        g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, buffer.pixels)
        g.bindBuffer(g.PIXEL_PACK_BUFFER, null)
        upload(buffer.pixels, width, height, slot)
      }
      spare.push(buffer)
    }
  }
  function send() {
    wake()
  }
  function feed(source) {
    views = 1
    grab(source)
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
    views = 1
    upload(c, COLUMNS, ROWS, 0)
    wake()
  }
  function show() {
    glow.style.display = mask.style.display = on ? '' : 'none'
    box?.classList.toggle('crt', on)
  }
  // Move the tube onto a new screen. The phosphor keeps glowing.
  function attach(screenBox, before) {
    if (box) resized.unobserve(box)
    box = screenBox
    if (before) before.before(glow)
    else box.append(glow)
    box.append(mask)
    resized.observe(box)
    show()
    buildMask()
    dirty = true
    wake()
  }
  function toggle() {
    if (!gl) return
    on = !on
    show()
    dirty = true
    wake()
  }
  // On-screen display of the monitor, drawn on the tube under the mask.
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
      (name === 'contrast' ? 'KONTRAST ' : 'JASNOSC  ') +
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
    feed,
    grab,
    send,
    toggle,
    on: () => on,
    knobs: () => ({ ...knobs }),
    adjust,
    // Number of stacked views in the video signal.
    stack(n) {
      views = n
    },
  })
}
