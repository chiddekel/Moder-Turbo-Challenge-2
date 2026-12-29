// Modern Turbo Challenge sound: a synthesized turbo four, voiced like a
// 16-bit home-computer sample (8-bit grain, ~28 kHz feel) but with a
// modern layered engine, intake filter, turbo whistle and blow-off.
// Every voice is generated; no recorded audio is used.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// Engine orders of a four-cylinder: firing frequency is rpm/60 * 2.
export const firing = (rpm) => (rpm / 60) * 2

// Heard rpm: true below 5500, then a soft knee, so the redline sits about
// 6900 'heard' rpm: high but never a whine.
export const heard = (rpm) => (rpm <= 5500 ? rpm : 5500 + 2500 * Math.tanh((rpm - 5500) / 2500) * 0.56)

// Waveshaper curve: soft saturation, then quantized to 2^bits levels.
// 8 bits gives the grain of the old 8-bit sample hardware.
export function crushCurve(bits = 8, drive = 1.6, n = 2048) {
  const curve = new Float32Array(n),
    steps = 2 ** (bits - 1)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1,
      y = Math.tanh(drive * x) / Math.tanh(drive)
    curve[i] = Math.round(y * steps) / steps
  }
  return curve
}

function noiseBuffer(ctx, seconds = 1) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate),
    d = b.getChannelData(0)
  let seed = 22222
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    d[i] = (seed / 0x3fffffff - 1) * 0.9
  }
  return b
}

// Exhaust pulse spectrum for a PeriodicWave: a short, decaying pressure
// pulse per firing, so harmonics fall off as ~1/n^1.3 with a dip at n=4
// (Farnell, Designing Sound, ch. 47; Baldan et al. 2015). Softer than a saw.
export function pulseHarmonics(n = 24) {
  const real = new Float32Array(n + 1),
    imag = new Float32Array(n + 1)
  for (let k = 1; k <= n; k++) imag[k] = (k === 4 ? 0.45 : 1) / k ** 1.3
  return { real, imag }
}

// Engine loudness in [0, 1]: grows linearly with rpm and with load, the
// "linear build" heard as power (Zwicker & Fastl; active sound design).
// Ease-out above ~6000 rpm leaves headroom: the top of the range stays
// strong but does not scream.
export const loudness = (rpm, load) => {
  const x = clamp((rpm - 900) / 7100, 0, 1)
  return clamp(0.35 + 0.33 * (1 - (1 - x) ** 2) + 0.2 * load, 0, 0.88)
}
// Filter opening also flattens towards the redline (less high-end at the top).
export const brightness = (rpm, load) => {
  const x = clamp((rpm - 900) / 7100, 0, 1)
  return 300 + 1500 * (1 - (1 - x) ** 2.2) * (0.6 + 0.4 * load)
}

// Rev limiter: above the cut-in rpm the ignition chops at ~16 Hz, the cue
// that tells a player to shift without looking at the tachometer.
// Top gear sounds like a tall cruising gear: its rpm range is heard 30%
// lower (the tachometer and the race are unchanged), so the last gear at
// full speed settles near 5900 rpm instead of the redline.
export const voiced = (rpm, gear) => (gear >= 6 ? 900 + (rpm - 900) * 0.7 : rpm)

// Heard fundamental, as classic sample-based racers did (one looped engine
// sample, pitch-shifted by a limited ratio; later games crossfaded a few
// loops, each shifted at most ~±30%): idle ~46 Hz (above the flutter
// range, so low gears hum instead of rattling), redline ~105 Hz, about
// 1.5 octaves overall instead of the 3 octaves of real firing frequency.
export const pitch = (rpm) => 46 * 2 ** (1.2 * clamp((rpm - 900) / 7100, 0, 1) ** 0.8)

// Overrun crackle (rally style): lifting off at mid/high rpm.
export const overrun = (load, rpm) => load < 0.4 && rpm > 3200

// GTR 2-style whistling overtone: a high partial locked to the heard engine
// pitch (so it climbs through each gear and drops at every shift), lifted
// about a fourth by turbo boost. ~460-1300 Hz: audible, below the harsh band.
export const overtone = (hz, boost) => hz * 10 * (1 + 0.25 * boost)

// One harmonic family: every tonal layer is a fixed multiple of the heard
// engine pitch, so engine, gearbox, overtone and turbo move together and
// never beat against each other. Ratios are consonant (octaves, fifths).
export const family = (hz, boost) => ({
  gearbox: hz * 6,
  sing: overtone(hz, boost),
  turbo: hz * 24 * (1 + 0.25 * boost),
})

// Mix priorities: gameplay cues first. A race chime ducks the engine, and
// sliding tyres duck the tonal layers so the grip warning is always heard.
export const duckFor = (chime, skid) => (chime ? 0.55 : 1) * (skid ? 0.6 : 1)

export const limiterOn = (rpm, t) => rpm >= 7900 && Math.floor(t * 32) % 2 === 1

// One car's engine voice. pan: -1 left .. 1 right (split screen); tone
// shifts the second car's pipe so two engines stay distinguishable.
function voice(ctx, out, noise, pan, tone = 1) {
  const at = (param, v, t = 0.03) => param.setTargetAtTime(v, ctx.currentTime, t)
  const panner = ctx.createStereoPanner()
  panner.pan.value = pan
  panner.connect(out)
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(panner)

  // Firing pulses (PeriodicWave) plus the half order of a lumpy four.
  const { real, imag } = pulseHarmonics()
  const fire = ctx.createOscillator()
  fire.setPeriodicWave(ctx.createPeriodicWave(real, imag))
  const half = ctx.createOscillator()
  half.type = 'triangle'
  const halfGain = ctx.createGain()
  halfGain.gain.value = 0.28
  half.connect(halfGain)
  fire.start()
  half.start()

  // Exhaust pipe as a damped waveguide: delay with filtered feedback gives
  // the pipe's comb resonances (Baldan et al. 2015).
  const pipe = ctx.createDelay(0.05),
    loop = ctx.createGain(),
    damp = ctx.createBiquadFilter()
  pipe.delayTime.value = 0.0061 * tone
  loop.gain.value = 0.52
  damp.type = 'lowpass'
  damp.frequency.value = 2400
  const engine = ctx.createGain()
  fire.connect(engine)
  halfGain.connect(engine)
  engine.connect(pipe)
  pipe.connect(damp).connect(loop).connect(pipe)

  // Intake/ear filter: opens with load. A 5 kHz ceiling keeps sharpness low
  // so long sessions do not tire the ear.
  const intake = ctx.createBiquadFilter()
  intake.type = 'lowpass'
  intake.Q.value = 1.4
  const ceiling = ctx.createBiquadFilter()
  ceiling.type = 'lowpass'
  ceiling.frequency.value = 5000
  engine.connect(intake)
  pipe.connect(intake)
  intake.connect(ceiling)

  // 16-bit nod: 8-bit grain mixed in parallel, a flavour not a distortion.
  const crush = ctx.createWaveShaper()
  crush.curve = crushCurve()
  crush.oversample = 'none'
  const dry = ctx.createGain(),
    wet = ctx.createGain()
  dry.gain.value = 0.8
  wet.gain.value = 0.22
  ceiling.connect(dry).connect(master)
  ceiling.connect(crush).connect(wet).connect(master)

  // Off-throttle layer (load crossfade, as Forza/PGR blend on and off
  // loops): a dark, burbling exhaust that takes over when the driver lifts.
  const overrunTone = ctx.createBiquadFilter(),
    overrunGain = ctx.createGain()
  overrunTone.type = 'lowpass'
  overrunTone.frequency.value = 420
  overrunTone.Q.value = 0.7
  overrunGain.gain.value = 0
  engine.connect(overrunTone).connect(overrunGain).connect(master)

  // Straight-cut gearbox whine (GT-class sim style): follows road speed,
  // quiet, under load only.
  const whine = ctx.createOscillator(),
    whineGain = ctx.createGain()
  whine.type = 'triangle'
  whineGain.gain.value = 0
  whine.connect(whineGain).connect(master)
  whine.start()

  // Whistling overtone (GTR 2): two sines, the second a fifth above, softer.
  const partial = (type) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = type
    g.gain.value = 0
    o.connect(g).connect(master)
    o.start()
    return { o, g }
  }
  const sing = partial('sine'),
    singFifth = partial('sine')

  // Turbo whistle: quiet sine with boost; it marks the boost window.
  const whistle = ctx.createOscillator(),
    whistleGain = ctx.createGain()
  whistle.type = 'sine'
  whistleGain.gain.value = 0
  whistle.connect(whistleGain).connect(master)
  whistle.start()

  // Speed cue independent of rpm (it keeps rising through gear changes):
  // wind and road roar, low-passed noise that grows with velocity.
  const noiseSrc = (rate) => {
    const n = ctx.createBufferSource()
    n.buffer = noise
    n.loop = true
    n.playbackRate.value = rate
    n.start()
    return n
  }
  const roar = ctx.createBiquadFilter(),
    roarGain = ctx.createGain()
  roar.type = 'lowpass'
  roarGain.gain.value = 0
  noiseSrc(1).connect(roar).connect(roarGain).connect(panner)

  // Tyres at the grip limit: band-passed noise.
  const skidBand = ctx.createBiquadFilter(),
    skidGain = ctx.createGain()
  skidBand.type = 'bandpass'
  skidBand.frequency.value = 2100
  skidBand.Q.value = 7
  skidGain.gain.value = 0
  noiseSrc(0.83).connect(skidBand).connect(skidGain).connect(panner)

  let rpm = 900,
    load = 0,
    boost = 0,
    gear = 1,
    dip = 0,
    jitter = 0,
    held = 0

  // Rally-style backfire: a short, low, band-passed crack.
  function pop() {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t = ctx.currentTime
    s.buffer = noise
    s.playbackRate.value = 0.6 + Math.random() * 0.3
    f.type = 'bandpass'
    f.frequency.value = 700 + Math.random() * 500
    f.Q.value = 1.5
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
    s.connect(f).connect(g).connect(panner)
    s.start(t, Math.random() * 0.5)
    s.stop(t + 0.07)
  }

  function blowOff(amount) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t = ctx.currentTime
    s.buffer = noise
    f.type = 'bandpass'
    f.frequency.value = 3200
    f.Q.value = 0.8
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.075 * amount, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    s.connect(f).connect(g).connect(panner)
    s.start(t)
    s.stop(t + 0.35)
  }

  return {
    update(p, now, dt, chiming = false) {
      const running = !p.end
      const rise = dt > 0 ? (p.rpm - rpm) / dt : 0
      const pulling = !p.brake && (rise > -400 || p.rpm > 7600)
      const boosted = p.turbo > now
      load += ((pulling ? 1 : 0.15) - load) * clamp(dt * 6, 0, 1)
      const wasBoost = boost
      boost += ((boosted ? 1 : pulling ? 0.35 * (p.rpm / 8000) : 0) - boost) * clamp(dt * (boosted ? 3 : 2.2), 0, 1)
      if (wasBoost > 0.4 && load < 0.5 && !this.blown) {
        blowOff(wasBoost)
        this.blown = true
      }
      if (load > 0.7) this.blown = false
      if (p.gear !== gear) {
        dip = 0.08
        // Upshift under boost vents the turbo: the shift is heard, not only seen.
        if (p.gear > gear && boost > 0.3) blowOff(boost * 0.6)
      }
      gear = p.gear
      dip = Math.max(0, dip - dt)
      rpm = p.rpm
      const sound = voiced(rpm, gear)
      // Cycle-to-cycle variation keeps the engine alive (Baldan et al.).
      jitter += (Math.random() - 0.5) * 3 - jitter * 0.3

      // Holding the top rpm (top speed): after a moment the engine settles,
      // quieter and darker, so a long straight is not a drone.
      held = rpm >= 7600 ? Math.min(1, held + dt / 1.2) : Math.max(0, held - dt * 2)
      const top = clamp((sound - 5500) / 2500, 0, 1)
      const f = pitch(sound) * 2 ** (jitter / 1200)
      at(halfGain.gain, 0.1 - 0.05 * top, 0.1)
      at(loop.gain, 0.35 - 0.15 * top, 0.1)
      at(ceiling.frequency, 5000 - 2200 * top - 800 * held, 0.1)
      at(fire.frequency, f)
      at(half.frequency, f / 2)
      at(intake.frequency, brightness(sound, load) + boost * 450, 0.05)
      at(intake.Q, 1.4 - 0.6 * clamp((sound - 5500) / 2500, 0, 1), 0.1)
      const onLoad = 0.4 + 0.6 * load
      at(dry.gain, 0.8 * onLoad, 0.06)
      at(wet.gain, 0.12 * onLoad, 0.1)
      at(overrunGain.gain, running ? 0.35 * (1 - load) : 0, 0.08)
      if (running && overrun(load, rpm) && Math.random() < dt * 1.5) pop()
      const tones = family(pitch(sound), boost),
        singHz = tones.sing,
        tonal = duckFor(false, p.skid && running)
      at(sing.o.frequency, singHz, 0.03)
      at(singFifth.o.frequency, singHz * 1.5, 0.03)
      const singLevel = running ? tonal * (0.004 + 0.007 * boost) * (0.3 + 0.7 * load) : 0
      at(sing.g.gain, singLevel, 0.06)
      at(singFifth.g.gain, singLevel * 0.35, 0.06)
      at(whine.frequency, tones.gearbox, 0.03)
      at(whineGain.gain, running ? tonal * 0.012 * load * clamp((p.v || 0) / 80, 0, 1) : 0, 0.1)
      at(whistle.frequency, tones.turbo, 0.05)
      at(whistleGain.gain, running ? tonal * 0.011 * boost : 0, 0.08)
      const speed = clamp((p.v || 0) / 90, 0, 1.3)
      at(roar.frequency, 180 + 900 * speed, 0.1)
      at(roarGain.gain, running ? 0.05 * speed : 0, 0.1)
      at(skidGain.gain, p.skid && running ? 0.06 : 0, 0.02)
      // Only a manual gearbox below 6th needs the shift cue; at top speed it would nag.
      const cut = dip > 0 || (p.config?.manual && p.gear < 6 && limiterOn(rpm, now))
      at(master.gain, running ? (cut ? 0.2 : 1) * duckFor(chiming, false) * 0.11 * loudness(sound, load) * (1 - 0.3 * held) : 0, cut ? 0.008 : 0.04)
    },
  }
}

// The sound director for the local cars of one screen layout.
export function engineSound(AudioCtx = globalThis.AudioContext) {
  const ctx = new AudioCtx(),
    out = ctx.createDynamicsCompressor(),
    noise = noiseBuffer(ctx)
  out.threshold.value = -14
  out.ratio.value = 4
  out.connect(ctx.destination)
  const voices = []
  let thunder = -1,
    last = 0,
    chimeUntil = 0

  function chime(freq, type, volume, duration) {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(volume, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + duration)
  }
  function rumble() {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t = ctx.currentTime
    s.buffer = noise
    s.loop = true
    f.type = 'lowpass'
    f.frequency.value = 120
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.15)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2)
    s.connect(f).connect(g).connect(out)
    s.start(t)
    s.stop(t + 2.3)
  }

  return (r, local) => {
    if (r.paused || r.done) {
      if (ctx.state === 'running') ctx.suspend()
      return
    }
    if (ctx.state === 'suspended') ctx.resume()
    const dt = last ? clamp(r.t - last, 0, 0.1) : 0
    last = r.t
    if (r.i === 7 && Math.floor(r.t / 8) !== thunder) {
      thunder = Math.floor(r.t / 8)
      rumble()
    }
    local.forEach((p, j) => {
      const pan = local.length > 1 ? (j ? 0.6 : -0.6) : 0
      const v = (voices[j] ??= voice(ctx, out, noise, pan, j ? 0.86 : 1))
      v.update(p, r.t, dt, r.t < chimeUntil)
      // Race events (gates, bonuses): bright chip-style chimes.
      if (p.event && p.event !== v.event) chimeUntil = r.t + 0.35
      if (p.event && p.event !== v.event) chime(p.sound, p.sound === 65 ? 'square' : 'triangle', 0.1, 0.42)
      v.event = p.event
    })
  }
}
