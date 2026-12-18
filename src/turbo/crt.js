// CRT tube ported from Apex.html: the same beam timing, Gaussian spot,
// phosphor decay and afterglow and slot mask. No blur layer: the beam spot
// and the phosphor soften the picture by themselves. Only the raster
// changes: 240 lines (two interlaced fields of 120) fed from the game's
// RGB frame instead of Apex's indexed palette.
//
// One tube lives for the whole session, from the loading screen through
// the menu into the race. It is split into horizontal bands simulated by
// parallel workers: a scan line only reads its own video row and its own
// phosphor, so bands are independent. The page owns the beam clock and
// sends every band the same target, so the bands can never drift apart.
const ROWS = 240,
  HALF = ROWS / 2,
  FIELD = (HALF + 6) * 1200,
  PERIOD = 2 * FIELD

// Worker body, serialized into a Blob: it must not reference anything
// outside itself.
function tube() {
  const clamp = (v, l, h) => Math.max(l, Math.min(v, h))
  const ROWS = 240,
    HALF = ROWS / 2
  let y0 = 0,
    y1 = ROWS,
    grabCtx
  // One field consists of HALF sweeps plus six lines of vertical flyback.
  // The beam travels 960 samples in 1200 clock ticks per line.
  const sweep = 1200,
    active = 960,
    fieldTicks = (HALF + 6) * sweep,
    fieldMs = 1000 / 120
  // Hi-res framebuffer: 640 columns, packed 0xRRGGBB like Apex's palette.
  const W = 640,
    video = new Uint32Array(W * ROWS),
    pixels = new Uint32Array(W * ROWS)
  // Each of the 960 beam samples reads four hi-res pixels through a
  // Gaussian spot, sigma 0.6 hi-res pixels.
  const tapIndex = new Int16Array(960 * 4),
    tapWeight = new Float32Array(960 * 4)
  for (let x = 0; x < 960; x++) {
    const p = ((x + 0.5) * W) / 960 - 0.5,
      i0 = Math.floor(p) - 1
    let sum = 0
    for (let k = 0; k < 4; k++) {
      const w = Math.exp(-((i0 + k - p) ** 2) / 0.98)
      tapIndex[4 * x + k] = clamp(i0 + k, 0, W - 1)
      tapWeight[4 * x + k] = w
      sum += w
    }
    for (let k = 0; k < 4; k++) tapWeight[4 * x + k] /= sum
  }
  const levels = new Float32Array(256),
    encode = new Uint8Array(8193)
  for (let i = 0; i < 256; i++) levels[i] = (i / 255) ** 2.2
  for (let i = 0; i < 8193; i++)
    encode[i] = Math.round(255 * Math.min(1, i / 4096) ** (1 / 2.2))
  const beamEnergy = new Float32Array(active * ROWS * 3)
  // Long phosphor afterglow: a few percent of the light decays far slower
  // than the main emission and leaves faint trails behind bright moving dots.
  const afterglow = new Float32Array(active * ROWS * 3),
    afterglowShare = 0.06
  let resetTube = true,
    clockTick = 0
  function deflection(t) {
    const phase = t % fieldTicks,
      f = Math.floor(t / fieldTicks) % 2,
      line = Math.floor(phase / sweep),
      u = phase % sweep
    if (line >= HALF)
      return {
        x: 0,
        y:
          ((ROWS - 2 + f) * (HALF + 6 - phase / sweep)) / 6 +
          ((1 - f) * (phase / sweep - HALF)) / 6,
        mode: 'retrace-v',
      }
    const y = line * 2 + f
    if (u >= active) {
      const a = (u - active) / (sweep - active)
      return {
        x: (1 - a) * active,
        y: y + (line < HALF - 1 ? 2 * a : 0),
        mode: 'retrace-h',
      }
    }
    return { x: u, y, mode: 'scan' }
  }
  // Excitation at impact, in linear light.
  const lastHit = new Float64Array(active * ROWS)
  const period = 2 * fieldTicks
  const decayTable = new Float32Array(period + 1)
  function setDecay(ms) {
    const factor = (-Math.LN10 * fieldMs) / (ms * fieldTicks)
    for (let t = 0; t <= period; t++) decayTable[t] = Math.exp(t * factor)
  }
  setDecay(4)
  const afterglowTable = new Float32Array(period + 1)
  for (let t = 0; t <= period; t++)
    afterglowTable[t] = Math.exp((-t * Math.LN10 * fieldMs) / (60 * fieldTicks))
  // Vertical spot profile. Each gun's spot widens with its beam current
  // (sigma .55 to 1.55 sub-rows), so bright lines fill the gap to the next
  // line and dark ones stay thin. Rows sit .5 and 1.5 sub-rows off centre.
  // The gain compensates for the light the shadow mask blocks.
  const coreLevel = new Uint8Array(4097),
    edgeLevel = new Uint8Array(4097)
  const beamGain = 1.9
  for (let q = 0; q <= 4096; q++) {
    const L = q / 4096,
      sigma = 0.55 + L,
      g = 4096 * beamGain * L
    coreLevel[q] =
      encode[Math.min(8192, Math.round(g * Math.exp(-0.125 / (sigma * sigma))))]
    edgeLevel[q] =
      encode[Math.min(8192, Math.round(g * Math.exp(-1.125 / (sigma * sigma))))]
  }
  // Linear light of the current field, per hi-res pixel and gun (blue,
  // green, red as Apex's bit order). Decoding once per field instead of
  // once per tap gives exactly the same drive values.
  const lin = new Float32Array(W * ROWS * 3)
  // Monitor controls act on the video amplifier, before the guns:
  // contrast is its gain, brightness the black level (cut-off bias). At
  // 50/50 the drive equals the signal.
  const drive = new Float32Array(256)
  function adjust(contrast = 50, brightness = 50) {
    const gain = 2 ** ((contrast - 50) / 25),
      bias = ((brightness - 50) / 50) * 0.12
    for (let i = 0; i < 256; i++)
      drive[i] = Math.min(4, Math.max(0, levels[i] * gain + bias))
  }
  adjust()
  function decode() {
    for (let i = y0 * W, k = 3 * i; i < y1 * W; i++, k += 3) {
      const c = video[i]
      lin[k] = drive[c & 255]
      lin[k + 1] = drive[(c >> 8) & 255]
      lin[k + 2] = drive[(c >> 16) & 255]
    }
  }
  function paintLine(y, begin, end) {
    const row = y * W
    const keep = decayTable[period],
      gain = 1 - keep,
      hold = afterglowTable[period],
      fill = 1 - hold
    for (let x = begin; x < end; x++) {
      const p0 = 3 * (row + tapIndex[4 * x]),
        p1 = 3 * (row + tapIndex[4 * x + 1]),
        p2 = 3 * (row + tapIndex[4 * x + 2]),
        p3 = 3 * (row + tapIndex[4 * x + 3])
      const w0 = tapWeight[4 * x],
        w1 = tapWeight[4 * x + 1],
        w2 = tapWeight[4 * x + 2],
        w3 = tapWeight[4 * x + 3]
      const index = y * active + x
      lastHit[index] = clockTick + x - begin
      const k = index * 3
      const b = lin[p0] * w0 + lin[p1] * w1 + lin[p2] * w2 + lin[p3] * w3,
        g =
          lin[p0 + 1] * w0 +
          lin[p1 + 1] * w1 +
          lin[p2 + 1] * w2 +
          lin[p3 + 1] * w3,
        r =
          lin[p0 + 2] * w0 +
          lin[p1 + 2] * w1 +
          lin[p2 + 2] * w2 +
          lin[p3 + 2] * w3
      beamEnergy[k] = beamEnergy[k] * keep + b * gain
      beamEnergy[k + 1] = beamEnergy[k + 1] * keep + g * gain
      beamEnergy[k + 2] = beamEnergy[k + 2] * keep + r * gain
      afterglow[k] = afterglow[k] * hold + b * fill
      afterglow[k + 1] = afterglow[k + 1] * hold + g * fill
      afterglow[k + 2] = afterglow[k + 2] * hold + r * fill
    }
  }
  // Evaluate all points of the band, including unscanned rows and both
  // blanking intervals. Light is never negative, so +.5 and truncation
  // equal Math.round.
  function emitLight(surface, sync = false) {
    for (let y = y0; y < y1; y++) {
      const base = (y - y0) * 4 * active
      for (let x = 0; x < active; x++) {
        const index = y * active + x
        // Rolling readout at the end of each horizontal sweep.
        const age = clockTick - lastHit[index]
        const t = sync ? Math.min(age, active - x) : Math.min(period, age)
        const fade = decayTable[t],
          tail = afterglowShare * afterglowTable[t]
        const k = index * 3
        const qb =
            (4096 * Math.min(1, beamEnergy[k] * fade + afterglow[k] * tail) +
              0.5) |
            0,
          qg =
            (4096 *
              Math.min(1, beamEnergy[k + 1] * fade + afterglow[k + 1] * tail) +
              0.5) |
            0,
          qr =
            (4096 *
              Math.min(1, beamEnergy[k + 2] * fade + afterglow[k + 2] * tail) +
              0.5) |
            0
        const edge =
            (0xff000000 |
              (edgeLevel[qb] << 16) |
              (edgeLevel[qg] << 8) |
              edgeLevel[qr]) >>>
            0,
          bright =
            (0xff000000 |
              (coreLevel[qb] << 16) |
              (coreLevel[qg] << 8) |
              coreLevel[qr]) >>>
            0
        surface[base + x] = surface[base + 3 * active + x] = edge
        surface[base + active + x] = surface[base + 2 * active + x] = bright
      }
    }
  }
  function advance(target, source) {
    while (clockTick < target) {
      const offset = clockTick % fieldTicks
      if (offset === 0) {
        video.set(source)
        decode()
      }
      const pos = deflection(clockTick)
      let step =
        pos.mode === 'retrace-v'
          ? fieldTicks - offset
          : pos.mode === 'retrace-h'
            ? sweep - (offset % sweep)
            : active - pos.x
      step = Math.min(step, target - clockTick)
      // Every band follows the whole deflection; it only lights its rows.
      if (pos.mode === 'scan' && pos.y >= y0 && pos.y < y1)
        paintLine(pos.y, pos.x, pos.x + step)
      clockTick += step
    }
  }
  // Output frames circulate between the worker and the page, so no frame
  // is copied. Every emission writes all of its pixels.
  const pool = []
  let screen, frame, light, bands, raw
  function renderTube(target) {
    const now = performance.now()
    if (resetTube) {
      clockTick = 0
      beamEnergy.fill(0)
      afterglow.fill(0)
      lastHit.fill(0)
      resetTube = false
    }
    // Stable LCD readout, as Apex's default.
    const sync = true
    // After a stall, skip whole cycles without shifting the beam phase.
    if (target - clockTick > 2 * period) {
      clockTick = (Math.floor(target / period) - 1) * period
      beamEnergy.fill(0)
      afterglow.fill(0)
    }
    advance(target, pixels)
    if (screen) {
      // The band draws onto its own strip of the screen.
      emitLight(light, sync)
      screen.putImageData(frame, 0, 0)
      postMessage({ done: true, ms: performance.now() - now })
      return
    }
    const image =
      pool.pop() || new Uint8ClampedArray(active * 4 * (y1 - y0) * 4)
    emitLight(new Uint32Array(image.buffer), sync)
    // Hand the emitted light to the page, which only blits it.
    postMessage({ image, y0, ms: performance.now() - now }, [image.buffer])
  }
  onmessage = ({ data }) => {
    try {
      if (data.grabber) {
        // The grabber reads the game frames back from the GPU and sends
        // every band its rows, so the bands never wait for the GPU.
        grabCtx = new OffscreenCanvas(W, ROWS).getContext('2d', {
          willReadFrequently: true,
        })
        bands = data.grabber
        raw = new OffscreenCanvas(1, 1).getContext('2d')
      }
      if (data.band) {
        ;[y0, y1] = data.band
        data.port.onmessage = ({ data }) => pixels.set(data.rows, data.at * W)
        if (data.canvas) {
          screen = data.canvas.getContext('2d', { alpha: false })
          frame = new ImageData(active, 4 * (y1 - y0))
          light = new Uint32Array(frame.data.buffer)
        }
      }
      if (data.back) pool.push(data.back)
      if (data.reset) resetTube = true
      if (data.knobs) {
        adjust(data.knobs.contrast, data.knobs.brightness)
        // The picture changes from the next field.
        decode()
      }
      if (data.frames) {
        // Game frame grabber: the picture becomes the video signal. Split
        // views arrive separately and are stacked top to bottom. A view
        // that was not redrawn keeps its last picture in the grabber.
        // Each snapshot is one view, placed at its rows of the signal.
        data.frames.forEach((frame, j) => {
          const [top, bottom] = data.rows[j]
          if (frame instanceof ImageBitmap) {
            grabCtx.drawImage(frame, 0, top, W, bottom - top)
            frame.close()
            return
          }
          // WebGL pixels: bottom row first, alpha forced opaque.
          const { pixels, width, height } = frame
          for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255
          if (raw.canvas.width !== width || raw.canvas.height !== height) {
            raw.canvas.width = width
            raw.canvas.height = height
          }
          raw.putImageData(new ImageData(pixels, width, height), 0, 0)
          grabCtx.save()
          grabCtx.translate(0, bottom)
          grabCtx.scale(1, -1)
          grabCtx.drawImage(raw.canvas, 0, 0, W, bottom - top)
          grabCtx.restore()
        })
        const d = grabCtx.getImageData(0, 0, W, ROWS).data
        for (const { from, to, port } of bands) {
          const rows = new Uint32Array(W * (to - from))
          for (let i = 0, o = from * W; i < rows.length; i++, o++)
            rows[i] = (d[4 * o] << 16) | (d[4 * o + 1] << 8) | d[4 * o + 2]
          port.postMessage({ rows, at: from }, [rows.buffer])
        }
        postMessage(0)
      }
      if (data.target !== undefined) renderTube(data.target)
    } catch (err) {
      postMessage(String((err && err.stack) || err))
    }
  }
}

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

// The session's tube. Later calls return the same one.
export function crt() {
  if (globalThis.__tube) return globalThis.__tube
  // The glow is one strip per band. Where workers can draw on the page
  // (OffscreenCanvas), each band paints its own strip and the page does no
  // pixel work at all; otherwise the page blits the bands it receives.
  const glow = document.createElement('div'),
    mask = layer('mask', 'mix-blend-mode:multiply;z-index:10')
  glow.id = 'glow'
  glow.style.cssText = 'position:absolute;inset:0;pointer-events:none'
  let box = null,
    on = true
  // Slot mask in device pixels, so it never gets resampled into moire.
  // Triads of R, G, B stripes; each stripe is cut once per scan line, and
  // odd triads are offset by half a line, which gives the brick pattern.
  // Transmission is linear light stored gamma-encoded: a multiply commutes
  // with the power curve. A gentle falloff darkens the corners.
  function buildMask() {
    if (!box) return
    const r = devicePixelRatio || 1,
      rect = box.getBoundingClientRect()
    const w = Math.ceil(rect.width * r - 0.01),
      h = Math.ceil(rect.height * r - 0.01)
    if (
      !w ||
      !h ||
      (mask.width === w && mask.height === h && mask.dataset.r == r)
    )
      return
    mask.width = w
    mask.height = h
    mask.dataset.r = r
    mask.style.width = w / r + 'px'
    mask.style.height = h / r + 'px'
    const m = mask.getContext('2d'),
      img = m.createImageData(w, h),
      out = new Uint32Array(img.data.buffer)
    const lut = new Uint8Array(1025)
    for (let i = 0; i <= 1024; i++)
      lut[i] = Math.round(255 * (i / 1024) ** (1 / 2.2))
    const stripe = Math.max(1, Math.round(r)),
      linePx = h / ROWS,
      cut = Math.max(1, Math.round(r)),
      other = 0.3
    for (let y = 0; y < h; y++) {
      const ny = (2 * y) / h - 1
      for (let x = 0; x < w; x++) {
        const triad = Math.floor(x / (3 * stripe)),
          ch = Math.floor(x / stripe) % 3,
          nx = (2 * x) / w - 1
        const slot = (y + ((triad & 1) * linePx) / 2) % linePx < cut ? 0.45 : 1
        const v =
          1024 *
          slot *
          (1 - 0.12 * nx * nx - 0.16 * ny * ny - 0.1 * nx * nx * ny * ny)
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
  // Bands: one per spare core, up to four. 240 divides by 1-4.
  const count =
    globalThis.tubeBands ||
    Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))
  const source = URL.createObjectURL(
    new Blob(['(' + tube + ')()'], { type: 'text/javascript' }),
  )
  let queued = null,
    pending = 0,
    worst = 0,
    feeding = 0
  const bands = Array.from({ length: count }, (_, n) => [
    (n * ROWS) / count,
    ((n + 1) * ROWS) / count,
  ])
  const offscreen = !!HTMLCanvasElement.prototype.transferControlToOffscreen
  const grabber = new Worker(source),
    links = bands.map(() => new MessageChannel())
  grabber.postMessage(
    {
      grabber: bands.map(([from, to], n) => ({
        from,
        to,
        port: links[n].port1,
      })),
    },
    links.map((link) => link.port1),
  )
  grabber.onmessage = ({ data }) => {
    if (typeof data === 'string') console.error('CRT: ' + data)
    else {
      feeding--
      if (queued) {
        // A still picture waited for the frame in flight.
        const picture = queued
        queued = null
        feed(picture)
      } else send()
    }
  }
  const workers = Array.from({ length: count }, (_, n) => {
    const w = new Worker(source),
      band = bands[n],
      port = links[n].port2,
      strip = document.createElement('canvas')
    strip.className = 'glow'
    strip.width = 960
    strip.height = 4 * (band[1] - band[0])
    strip.style.cssText = `position:absolute;left:0;width:100%;top:${(100 * n) / count}%;height:${100 / count}%`
    glow.append(strip)
    let display
    if (offscreen) {
      const canvas = strip.transferControlToOffscreen()
      w.postMessage({ band, canvas, port }, [canvas, port])
    } else {
      display = strip.getContext('2d', { alpha: false })
      display.fillRect(0, 0, strip.width, strip.height)
      w.postMessage({ band, port }, [port])
    }
    w.onmessage = ({ data }) => {
      if (typeof data === 'string') console.error('CRT: ' + data)
      else if (data && (data.image || data.done)) {
        if (data.image) {
          display.putImageData(
            new ImageData(data.image, 960, strip.height),
            0,
            0,
          )
          w.postMessage({ back: data.image }, [data.image.buffer])
        }
        worst = Math.max(worst, data.ms)
        if (!--pending) {
          stats.tube++
          stats.tubeMs += worst
          worst = 0
          tick()
        }
      }
    }
    w.onerror = (e) => console.error('CRT worker: ' + e.message)
    return w
  })
  const all = (message) => workers.forEach((w) => w.postMessage(message))
  // Contrast and brightness, 0-100 each; 50/50 is the picture as sent.
  let knobs = { contrast: 50, brightness: 50 }
  try {
    knobs = { ...knobs, ...JSON.parse(localStorage.getItem('turbo-crt')) }
  } catch {}
  all({ knobs })
  function adjust(name, value) {
    knobs = { ...knobs, [name]: Math.max(0, Math.min(100, Math.round(value))) }
    all({ knobs })
    try {
      localStorage.setItem('turbo-crt', JSON.stringify(knobs))
    } catch {}
    return knobs[name]
  }
  // Beam clock: 120 fields per second from the last reset. With the stable
  // LCD readout the picture advances in whole frame periods.
  // The next period is requested as soon as every band has delivered the
  // last one, or exactly when it begins: waiting for the page's next
  // animation frame would cost the tube every other period.
  let origin = performance.now(),
    last = -1,
    timer = 0
  function reset() {
    origin = performance.now()
    last = -1
    all({ reset: true })
    tick()
  }
  function tick() {
    clearTimeout(timer)
    timer = 0
    if (!on || pending) return
    const elapsed = ((performance.now() - origin) * FIELD * 120) / 1000
    const target = Math.round(elapsed / PERIOD) * PERIOD
    if (target !== last) {
      last = target
      pending = count
      all({ target })
      return
    }
    const wait = ((target + PERIOD / 2 - elapsed) * 1000) / (FIELD * 120)
    timer = setTimeout(tick, Math.max(1, wait))
  }

  // A frame is one or more stacked views. Each snapshot is taken as soon as
  // its view is drawn, so split screen needs no 2D compositing pass.
  // A snapshot of the game's WebGL canvas is read asynchronously: the
  // pixels go into a pixel buffer and are collected once the GPU has
  // finished, usually one frame later, so the page never waits for the GPU.
  // Other pictures (2D canvases) are snapshot as ImageBitmaps.
  let views = 1,
    reads = [],
    done = new Map(),
    spare = []
  const contexts = new WeakMap()
  const glOf = (source) => {
    if (!contexts.has(source)) {
      const gl = source.getContext('webgl2')
      contexts.set(source, gl && gl.isContextLost() ? null : gl)
    }
    return contexts.get(source)
  }
  // slot: which stacked view this snapshot is (top 0, bottom 1).
  function grab(source, slot = 0) {
    if (!on) return
    const rows = [(slot * ROWS) / views, ((slot + 1) * ROWS) / views],
      gl = glOf(source)
    if (!gl) {
      if (feeding) return
      done.set(slot, { shot: createImageBitmap(source), rows })
      return
    }
    // A view still in flight is not read again.
    if (reads.some((read) => read.slot === slot)) return
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight,
      size = width * height * 4,
      buffer = spare.pop() || gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
    if (buffer.size !== size) {
      gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ)
      buffer.size = size
    }
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    reads.push({ gl, buffer, fence, width, height, slot, rows })
  }
  function collect() {
    while (reads.length) {
      const { gl, buffer, fence, width, height, slot, rows } = reads[0]
      const state = gl.clientWaitSync(fence, 0, 0)
      if (state === gl.TIMEOUT_EXPIRED) break
      reads.shift()
      gl.deleteSync(fence)
      if (state === gl.WAIT_FAILED) {
        spare.push(buffer)
        continue
      }
      const pixels = new Uint8ClampedArray(width * height * 4)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      spare.push(buffer)
      // The newest picture of a view replaces one not yet sent.
      done.set(slot, { shot: { pixels, width, height }, rows })
    }
  }
  let later = 0
  const retry = () => {
    later = 0
    send()
  }
  function send() {
    collect()
    if (feeding || !done.size) {
      // Pick up reads still on the GPU even if no new frame is drawn.
      if (reads.length && !later) later = requestAnimationFrame(retry)
      return
    }
    const parts = [...done.values()]
    done = new Map()
    feeding = 1
    Promise.all(parts.map((part) => part.shot)).then(
      (frames) => {
        grabber.postMessage(
          { frames, rows: parts.map((part) => part.rows) },
          frames.map((frame) =>
            frame instanceof ImageBitmap ? frame : frame.pixels.buffer,
          ),
        )
      },
      () => {
        feeding = 0
        if (queued) feed(queued)
        queued = null
      },
    )
  }
  function feed(source) {
    views = 1
    grab(source)
    send()
  }
  // A still picture (loading screen, title) scaled to cover the screen.
  function still(image, shade) {
    if (!image.naturalWidth) return
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 240
    const g = c.getContext('2d')
    // Cover-fit in screen space, then squeeze to the 320x240 signal.
    g.save()
    g.scale(320 / innerWidth, 240 / innerHeight)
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
    if (shade) shade(g, 320, 240)
    if (feeding) queued = c
    else feed(c)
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
  }
  function toggle() {
    on = !on
    show()
    if (on) reset()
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
  reset()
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
