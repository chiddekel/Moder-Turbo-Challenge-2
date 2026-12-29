import { Renderer } from '../renderer.js'
import { t } from './i18n.js'
import { Motor } from '../motor.js'
import { SunCache } from '../sun-cache.js'
import { Group, NearestFilter, WebGLRenderTarget } from 'three'
import { habitatData, Nature } from '../nature.js'
import { Riva } from '../riva.js'
import { readRiva } from '../riva-records.js'
import { loadSprigs } from '../sprigs.js'
import { loadIvy } from '../ivy.js'
import { falesiaData } from '../falesia.js'
import { pietraData } from '../pietra.js'
import { argineData } from '../argine.js'
import { loadSottobosco } from '../sottobosco.js'
import { profiles } from '../fidelity.js'
import { CHUNK, roadPoint } from '../route.js'
import { Drive } from '../drive.js'
import { climate } from '../climate.js'
import { distance, objects, pose, race } from './race.js'
import { RouteProps } from './route-props.js'
import { COLUMNS, ROWS, screen, stats } from './crt.js'

const paint = [1, 6, 2, 4]
// Arcade chase camera: far back on a long lens so the body stays compact,
// low enough to hide most of the roof. It turns partly with the car, so a
// slide shows a little flank instead of the whole side.
export const chase = {
  back: 15,
  height: 2.45,
  ahead: 45,
  aim: 5,
  follow: 0.5,
  turn: 0.65,
  fov: 30,
}
function arcadeCamera(game, s) {
  const cam = game.camera
  const yaw = (s.yaw || 0) * chase.turn
  const l = s.l * chase.follow
  roadPoint(
    s.d - chase.back,
    l - chase.back * yaw,
    chase.height + (s.jumpHeight || 0) * 0.4,
    cam.position,
  )
  cam.up.set(0, 1, 0)
  // Split views are very wide: aim lower so the car keeps its bumper in frame.
  cam.lookAt(
    roadPoint(
      s.d + chase.ahead,
      l * 0.5 + chase.ahead * yaw,
      chase.aim - (cam.aspect > 2.4 ? 2.4 : 0),
    ),
  )
  cam.fov = chase.fov
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  game.u.eyePos.value.copy(cam.position)
}
const lateral = (x) => Math.max(-3.55, Math.min(3.55, x * 0.65))

function stateFor(stage, player, time, items, drivers, state) {
  const physics = pose(stage, player)
  const d = distance(stage, player.z)
  const id = stage % 2
  if (state.carId !== id) state.select(id)
  const weather = [1, 1, 1, 1, 3, 3, 1, 2][stage]
  climate(state, weather, d)
  const wheel = player.z / 0.34
  Object.assign(state, {
    d,
    time,
    l: lateral(player.x),
    vel: player.v,
    sideVel: player.dx * 0.65,
    yaw: player.dx * 0.012,
    steer: player.dx * 0.018,
    roll: player.dx * 0.003,
    // Over the logs race.js gives the wheels' height and pitch, which turn
    // the whole car, and the body's pitch and heave on its springs.
    pitch: physics.body + (player.brake ? -0.022 : 0),
    heave: physics.heave,
    bodyPitch: physics.pitch,
    jumpHeight: physics.height,
    frontWheel: wheel,
    rearWheel: wheel,
    gear: player.gear,
    rpm: player.rpm,
    brakeLight: player.brake || 0,
    brake: player.brake || 0,
    lamps: stage === 1 || stage === 2 || stage === 7 ? 1 : 0,
    rearSlip: player.skid ? 0.25 : 0,
    weather,
  })
  state.nearby.length = 0
  let n = 0
  function traffic(
    z,
    x,
    speed,
    sign,
    id,
    tint,
    yaw = 0,
    jumpHeight = 0,
    brake = 0,
    pitch = 0,
    body = { body: 0, heave: 0 },
  ) {
    if (z < player.z - 30 || z > player.z + 278) return
    const key = id + ':' + tint + ':' + n
    const t = (state.pool[key] ??= {})
    Object.assign(t, {
      active: true,
      d: distance(stage, z),
      l: lateral(x),
      sign,
      id,
      tint,
      speed,
      sideVel: 0,
      yaw,
      travel: z * sign,
      jumpHeight,
      brake,
      bodyPitch: pitch,
      pitch: body.body,
      heave: body.heave,
    })
    state.nearby.push(t)
    n++
  }
  for (const p of drivers)
    if (p !== player)
      traffic(
        p.z,
        p.x,
        p.v,
        1,
        id,
        paint[p.id],
        p.dx * 0.012,
        pose(stage, p).height,
        p.brake,
        pose(stage, p).pitch,
        pose(stage, p),
      )
  for (const o of items) {
    if (o.type === 'incoming' || o.type === 'car')
      traffic(o.z, o.x, o.speed, Math.sign(o.speed), o.variant, o.tint)
  }
  return state
}

// One GPU scene, shared textures and programs for both cameras.
// PS1 high-resolution class output: Strada shades a 512x384 frame (512x192
// per split view) and the browser enlarges it without filtering. The camera
// keeps the screen's aspect, so the stretched picture is not distorted.
const cols = 512,
  lines = 384
// Split screen: each view keeps its own vegetation (trees, rocks, ivy,
// shoots, understorey, shore). One shared set is rebuilt around each
// camera on every switch between two distant views; two sets are only
// rebuilt as their own car advances. Each set sits in a group, because
// some of its parts switch their own visibility.
const floraKeys = ['nature', 'ivy', 'sprigs', 'understory', 'riva']
async function plantFlora(game) {
  const u = game.u
  const [habitat, relief, strata, bankBeds, coast, ivy, understory] =
    await Promise.all([
      habitatData(),
      falesiaData(),
      pietraData(),
      argineData(),
      readRiva(),
      loadIvy(u),
      loadSottobosco(u),
    ])
  const nature = new Nature(
    habitat,
    u,
    game.landscape,
    relief,
    strata,
    bankBeds,
  )
  nature.view = game.view
  nature.density = game.view.density
  const second = {
    nature,
    ivy,
    sprigs: await loadSprigs(u, habitat),
    understory,
    riva: new Riva(habitat, u, coast),
  }
  const first = Object.fromEntries(floraKeys.map((k) => [k, game[k]]))
  const sets = [first, second].map((set) => {
    const group = new Group()
    for (const k of floraKeys) group.add(set[k].root)
    game.scene.add(group)
    return { set, group }
  })
  let active = 0
  sets[1].group.visible = false
  return (j) => {
    if (j === active) return
    sets[active].group.visible = false
    sets[j].group.visible = true
    for (const k of floraKeys) game[k] = sets[j].set[k]
    active = j
  }
}

// Split screen: each view keeps its own road mirror. Drawing both views
// every frame, the mirrors refresh in turn, as Strada's adaptive mode
// interleaves its mirror; each view reuses its own last reflection.
function mirrors(game) {
  const u = game.u,
    draw = game.mirror.bind(game),
    views = [0, 1].map((j) => ({
      target: j ? game.mirrorTex.clone() : game.mirrorTex,
      vp: u.mirrorVP.value.clone(),
      fresh: false,
    }))
  let view = views[0],
    turn = 0
  game.mirror = (d) => {
    if (view.fresh && view !== views[turn]) return
    draw(d)
    view.vp.copy(u.mirrorVP.value)
    view.fresh = true
  }
  return (j, frame) => {
    turn = frame
    view = views[j]
    if (game.mirrorTex.width !== view.target.width)
      view.target.setSize(game.mirrorTex.width, game.mirrorTex.height)
    game.mirrorTex = view.target
    u.mirrorMap.value = view.target.texture
    u.mirrorVP.value.copy(view.vp)
  }
}

export async function renderer(canvas, configs, start, report, tube) {
  const split = configs.length === 2
  const game = new Renderer(canvas, (v) =>
    report(t('loadingLandscape', { p: Math.min(95, Math.round(v * 100)) })),
  )
  await game.prepare(0, () => {
    game.force = true
  })
  await game.model(1)
  game.motion = false
  // At 512x384 behind the console haze, Strada's Low preset (smaller probe
  // and sun map) looks the same and draws far less. The stage haze in
  // optics.js covers everything past 130 m, so road and forest are only
  // built as far as the road mirror reaches (267 m), which still reflects
  // the trees beyond the haze. Strada's aerial perspective (sight) stays.
  if (globalThis.turboFidelity !== 0) {
    const low = profiles[1],
      ahead = 320,
      back = 160
    game.setFidelity(
      Object.freeze({
        ...low,
        ahead,
        back,
        forest: 280,
        road: Math.ceil(ahead / CHUNK),
        rear: Math.ceil(back / CHUNK),
      }),
      1,
      low.mirror,
    )
  }
  // The console frame: hard pixel edges, no dither, no temporal or
  // stochastic smoothing. The tube (CRT or CRT2) does the rest.
  game.u.crisp.value = 1
  const flora = split ? await plantFlora(game) : null
  const mirror = split ? mirrors(game) : null
  // Over a log the whole car pitches about its lateral axis, wheels
  // included; Strada's own pitch only tilts the body on its springs.
  const placeCar = game.updateCar.bind(game)
  game.updateCar = (s, shutter) => {
    placeCar(s, shutter)
    if (!s.bodyPitch) return
    game.car.rotateX(s.bodyPitch)
    game.car.updateMatrixWorld()
    game.reflector.quaternion.copy(game.car.quaternion)
    game.reflector.updateMatrixWorld()
  }
  if (!Motor.prototype.turboPitch) {
    const poseTraffic = Motor.prototype.poseTraffic
    Motor.prototype.turboPitch = true
    Motor.prototype.poseTraffic = function (t, ...rest) {
      poseTraffic.call(this, t, ...rest)
      if (t.bodyPitch) this.rotateX(t.bodyPitch)
    }
  }
  game.camIndex = 0
  const place = game.positionCamera.bind(game)
  game.positionCamera = (s, orbit) => {
    place(s, orbit)
    if (!orbit && !game.incident) arcadeCamera(game, s)
  }
  const states = configs.map(() => {
    const s = new Drive()
    s.trafficEnabled = false
    s.pool = {}
    return s
  })
  const props = new RouteProps(game.scene)
  let current = -1
  // Strada sizes its frame from the canvas's CSS box: it is given the
  // 512x384 (512x192) box for that, then the canvas covers the screen at
  // device resolution for the tube.
  function resize() {
    const dpr = devicePixelRatio || 1
    const rows = split ? lines / 2 : lines
    Object.assign(canvas.style, {
      width: cols / dpr + 'px',
      height: rows / dpr + 'px',
      transform: '',
      opacity: '',
    })
    game.resize()
    // One drawn pixel per signal pixel: a fractional devicePixelRatio
    // rounds the CSS box, and any resampling into the signal would soften
    // the edges the tube is meant to resolve.
    const frame = game.mainTarget
    if (frame.width !== cols || frame.height !== rows) {
      frame.setSize(cols, rows)
      game.optics.resize(cols, rows, game.optics.u.airQuality.value)
    }
    Object.assign(canvas.style, { width: '100%', height: '100%' })
    game.r.setSize(
      Math.round(innerWidth * dpr),
      Math.round(innerHeight * dpr),
      false,
    )
    game.camera.aspect = innerWidth / (split ? innerHeight / 2 : innerHeight)
    game.camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()
  let turn = 0
  // Each split view keeps its own sun shadow atlas. The atlas follows the
  // camera along the road, so with one cache two distant views would
  // redraw it on every switch.
  const shades = [],
    shadeKeys = ['shadeDepth', 'shadeLast', 'shadeHistory', 'shadePixel']
  let shading = -1
  function shade(j) {
    if (shading === j) return
    const u = game.u
    if (shading >= 0)
      shades[shading] = {
        cache: game.sunCache,
        mark: game.lightMark,
        values: shadeKeys.map((k) => u[k].value),
        vp: u.shadeVP.value.clone(),
        lastVP: u.shadeLastVP.value.clone(),
      }
    const next = shades[j]
    if (next) {
      game.sunCache = next.cache
      game.lightMark = next.mark
      shadeKeys.forEach((k, n) => (u[k].value = next.values[n]))
      u.shadeVP.value.copy(next.vp)
      u.shadeLastVP.value.copy(next.lastVP)
    } else if (shading >= 0) {
      // A new view starts with its own empty atlas.
      game.sunCache = new SunCache()
      game.sunCache.resolution = shades[shading].cache.resolution
      game.lightMark = -Infinity
    }
    shading = j
  }
  // The video signal: Strada's last pass (the film) writes each view into
  // its rows of a 512x384 texture instead of the screen. The tube then
  // draws that texture to the screen in the same GPU context.
  const signal = new WebGLRenderTarget(COLUMNS, ROWS, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  })
  let slot = 0
  const finish = game.optics.finish.bind(game.optics)
  game.optics.finish = (r) => {
    const target = r.setRenderTarget
    r.setRenderTarget = function (to, ...rest) {
      if (to === null) {
        const rows = split ? ROWS / 2 : ROWS
        signal.viewport.set(0, split ? (1 - slot) * rows : 0, COLUMNS, rows)
        // The pass clears its target: keep the clear in this view's rows,
        // or the second split view wipes the first.
        signal.scissor.copy(signal.viewport)
        signal.scissorTest = split
        to = signal
      }
      return target.call(this, to, ...rest)
    }
    try {
      finish(r)
    } finally {
      r.setRenderTarget = target
    }
  }
  const face = screen(game.r.getContext())
  let draw = function (r, local) {
    const { i, t } = r
    if (current !== i) {
      // Both models are resident, so changeCar installs the cached pair synchronously.
      game.changeCar(i % 2, paint[local[0].id])
      game.rig.style = [1, 4, 7].includes(i) ? 'sunset' : 'afternoon'
      game.optics.u.turboStage.value = i
      game.optics.u.turboConsole.value = 1
      current = i
    }
    const items = objects(i, t)
    // Far apart, each split view jumps the scene between two stretches of
    // road (vegetation, sun shadow and road mirror rebuild). Then the views
    // take turns at 30 Hz each, as console split screens did; close
    // together both draw every frame.
    // The same holds while the GPU cannot draw both views in one display
    // frame: the screen and the tube stay at 60 Hz.
    // Trailer capture (?capture) has all the time it needs: both, always.
    const far = split && !capture && (busy || Math.abs(local[0].z - local[1].z) > 60)
    turn ^= 1
    for (const [j, p] of local.entries()) {
      if (far && j !== turn) continue
      const state = stateFor(i, p, t, items, r.players, states[j])
      game.rig.weather = state.weather
      if (split) {
        shade(j)
        flora(j)
        mirror(j, turn)
        game.secondaryIndex = game.landscape.secondaryIndex = Math.floor(
          distance(i, local[1 - j].z) / CHUNK,
        )
        game.car.setPaint(paint[p.id])
        game.optics.valid = false
        // One environment probe serves both cars: switching views would
        // otherwise rebuild all six cube faces twice per frame. Single faces
        // still refresh in rotation.
        game.probeMark = state.d
      }
      props.update(i, p, t, items)
      slot = j
      game.draw(state, t, null, false)
    }
  }
  // The CRT tube is the topmost layer: every finished frame drives its beam.
  const show = draw
  // Frame pacing for split screen: two display intervals in a row above
  // 17.5 ms mean both views no longer fit in a frame. Then the views take
  // turns; after 20 calm seconds both are tried again for a moment.
  const capture = new URLSearchParams(location.search).has('capture')
  let busy = false,
    slow = 0,
    previous = 0,
    alone = 0
  draw = (r, local) => {
    const t0 = performance.now()
    if (split && previous) {
      const gap = t0 - previous
      slow = gap > 17.5 && gap < 100 ? slow + 1 : 0
      if (!busy && slow >= 2) {
        busy = true
        alone = 0
      } else if (busy && ++alone > 1200) busy = false
    }
    previous = t0
    show(r, local)
    // The tube (or, switched off, the sharp picture) on the screen.
    face(
      game.r.properties.get(signal.texture).__webglTexture,
      canvas.width,
      canvas.height,
      tube.knobs(),
      !tube.on(),
    )
    game.r.resetState()
    stats.draw++
    stats.drawMs += performance.now() - t0
  }
  report(t('preparingPaint'))
  await new Promise((resolve) => setTimeout(resolve, 0))
  const preview = race(start, configs)
  draw(preview, preview.players)
  tube.live()
  // Pay first-frame shader compilation before the player clock starts.
  game.r.getContext().finish()
  return draw
}
