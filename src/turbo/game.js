import { asset } from '../asset.js'
import {
  race,
  tick,
  next,
  decode,
  codes,
  rank,
  model,
  stages,
  gates,
  starts,
} from './race.js'
import { renderer } from './view.js'
import { crt } from './crt.js'
import './game.css'
import { LANGUAGES, lang, setLang, t, simText } from './i18n.js'
import { readFrame, esc } from './lan-frame.js'
import { engineSound } from './engine-sound.js'
import { drive, lane } from './driver.js'
import { TITLE, NAME_LENGTH, label, loadNames, saveNames, hall, enter } from './hall.js'

const layouts = [
  ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'],
  ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF'],
]
function controls(id) {
  return `<fieldset><legend>${t('driver', { n: id + 1 })} · ${id ? 'WASD / F' : t('arrowsSpace')}</legend>
 <select aria-label="${t('gearbox')}"><option>${t('automatic')}</option><option>${t('manual')}</option></select>
 <select aria-label="${t('throttle')}"><option>${t('gasDirection')}</option><option>${t('gasButton')}</option></select>
 <input class="name" maxlength="${NAME_LENGTH}" placeholder="${t('driverName')}" aria-label="${t('driverName')}" spellcheck="false" autocomplete="off"></fieldset>`
}
// One accent per stage, read by the HUD and the stage card.
const accent = [
  '#b6ff3b',
  '#ffb238',
  '#d8e6ee',
  '#7fd8ff',
  '#ff8a2a',
  '#ff3d6e',
  '#6effa8',
  '#a98bff',
]
// The desktop app (desktop/) loads the game with ?desktop.
const desktop = new URLSearchParams(location.search).has('desktop')
// Attract mode, as arcade cabinets had: the AI drives every local car.
// For trailers and shop screenshots (?demo).
const demo = new URLSearchParams(location.search).has('demo')
// Frame-by-frame capture for trailers (?capture): no clock, each
// __mtcStep() call moves the race by exactly 1/30 s and draws once.
const stepped = new URLSearchParams(location.search).has('capture')
// Main menu address: keeps ?desktop and the shell's ?lang, so the menu
// after a race still shows the desktop options.
const menuUrl = () => {
  const now = new URLSearchParams(location.search),
    keep = new URLSearchParams()
  for (const k of ['desktop', 'lang']) if (now.has(k)) keep.set(k, now.get(k))
  return '?' + keep.toString().replace(/=(?=&|$)/g, '')
}
// LAN host address on the desktop: each copy serves its own game files, so
// the guest names the host computer instead of opening the host's page.
const lanHost = () => {
  // The title panel (and #host) may already be replaced: fall back to the
  // address remembered when it was typed.
  let saved = ''
  try {
    saved = localStorage.getItem('turbo.lanHost') || ''
  } catch {}
  const typed = desktop && (document.querySelector('#host')?.value ?? saved).trim()
  if (!typed) return location.hostname + ':8787'
  return /:\d+$/.test(typed) ? typed : typed + ':8787'
}
export function turbo() {
  document.title = 'Modern Turbo Challenge'
  document.documentElement.lang = lang()
  const knob = (key, name) =>
    `<label>${t(name)} <span class="step" role="button" tabindex="0" data-knob="${key}" data-step="-5" aria-label="${t(name)} −">−</span><input type="range" id="${key}" min="0" max="100" step="1"><span class="step" role="button" tabindex="0" data-knob="${key}" data-step="5" aria-label="${t(name)} +">+</span><output></output></label>`
  document.body.innerHTML = `<section id="turbo"><canvas></canvas><div id="telemetry"></div><article>
 <small>${t('series').toLocaleUpperCase(lang())}</small><h1>MODERN<br>TURBO<br><em>CHALLENGE</em></h1>
 <form><select id="drivers" aria-label="${t('localPlayers')}"><option>${t('oneDriver')}</option><option>${t('twoDrivers')}</option></select>
 <input placeholder="${t('stageCode')}" maxlength="24" id="code">
 ${controls(0)}${controls(1)}
 <p>${t('help')}</p>
 <div class="monitor"><b>${t('monitor')}</b>
 ${knob('brightness', 'brightness')}
 ${knob('contrast', 'contrast')}
 ${knob('age', 'tvAge')}
 <label class="pick">${t('crtModel')} <select id="crtmodel"><option value="crt">CRT</option><option value="crt2">CRT2 (crt-beans)</option></select></label>
 <small>${t('knobKeys')}</small></div>
 <input id="room" placeholder="${t('lanRoom')}" pattern="[a-zA-Z0-9_\\-]{4,32}" title="${t('roomRule')}">
 ${desktop ? `<input id="host" placeholder="${t('lanHost')}" maxlength="64" spellcheck="false">` : ''}
 <button>${t('start')}　→</button><p id="preview"></p></form>
 <a href="#" id="hall">${TITLE}</a>
 <label id="langpick">${t('language')} <select id="lang">${LANGUAGES.map(([c, name]) => `<option value="${c}"${c === lang() ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
 ${desktop ? `<a href="#" id="quit">${t('quitGame')}</a><label id="windowmode"><input type="checkbox" id="fullscreen"> ${t('fullscreen')}</label><label id="promode" hidden>${t('proMode')} <select id="mode"></select></label><small id="version"></small>` : ''}</article></section>`
  const $ = (s) => document.querySelector('#turbo ' + s),
    panel = $('article'),
    form = $('form'),
    fields = form.querySelectorAll('fieldset')

  document
    .querySelector('#turbo')
    .style.setProperty(
      '--poster',
      'url("' + new URL(asset('./plates/2.webp'), document.baseURI).href + '")',
    )
  // The tube has been running since the loading screen: it moves onto the
  // title, whose poster becomes its signal. The menu stays above the
  // picture. In the race the game draws the tube itself.
  const tube = crt()
  const screenPick = $('#crtmodel')
  screenPick.value = tube.model()
  screenPick.onchange = () => (screenPick.value = tube.setModel(screenPick.value))
  // The C key changes the screen too.
  addEventListener('crtknobs', () => (screenPick.value = tube.model()))
  for (const name of ['brightness', 'contrast', 'age']) {
    const knob = $('#' + name),
      shown = knob.parentNode.querySelector('output')
    knob.value = shown.textContent = tube.knobs()[name]
    knob.oninput = () => (shown.textContent = tube.adjust(name, +knob.value))
    // Minus and plus beside each slider. They are not <button>s, so the
    // form's only button stays Start.
    for (const step of knob.parentNode.querySelectorAll('.step')) {
      const press = (e) => {
        e.preventDefault()
        knob.value = shown.textContent = tube.adjust(
          name,
          tube.knobs()[name] + +step.dataset.step,
        )
      }
      step.onclick = press
      step.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && press(e)
    }
    // The in-game keys move the same knobs.
    addEventListener('crtknobs', () => {
      knob.value = shown.textContent = tube.knobs()[name]
    })
  }
  tube.attach(
    document.querySelector('#turbo'),
    document.querySelector('#telemetry'),
  )
  const poster = new Image()
  poster.src = new URL(asset('./plates/2.webp'), document.baseURI).href
  const title = () =>
    !draw &&
    tube.still(poster, (g, w, h) => {
      const shade = g.createLinearGradient(0, 0, w, 0)
      shade.addColorStop(0, '#05141ff5')
      shade.addColorStop(0.42, '#08162299')
      shade.addColorStop(1, '#0000')
      g.fillStyle = shade
      g.fillRect(0, 0, w, h)
    })
  poster.decode().then(title, () => {})
  addEventListener('resize', title)
  if (!location.hostname || location.protocol !== 'http:')
    $('#room').hidden = true
  // The shell (desktop/app) answers under /__app/. X-MTC marks the page's
  // own requests.
  const shell = (path, body) =>
    fetch('/__app/' + path, body === undefined ? {} : { method: 'POST', headers: { 'X-MTC': '1' }, body })
      .then((r) => r.json())
  const quitGame = () => shell('quit', '').catch(() => window.close())
  if (desktop) {
    const host = $('#host')
    try {
      host.value = localStorage.getItem('turbo.lanHost') || ''
    } catch {}
    host.onchange = () => {
      try {
        localStorage.setItem('turbo.lanHost', host.value.trim())
      } catch {}
    }
    const full = $('#fullscreen'),
      mode = $('#mode')
    const show = (s) => {
      full.checked = !!s.fullscreen
      if (s.version) $('#version').textContent = t('version', { v: s.version })
      // Pro full screen: the shell switches the monitor while full screen
      // and restores the desktop resolution afterwards.
      if (s.modes?.length) {
        $('#promode').hidden = false
        const wanted = ['', ...s.modes]
        if (mode.options.length !== wanted.length)
          mode.innerHTML = wanted
            .map((m) => `<option value="${m}">${m ? m.replace('x', '×') : t('desktopResolution')}</option>`)
            .join('')
        mode.value = s.mode || ''
      }
    }
    mode.onchange = () => shell('mode', mode.value).then(show, () => {})
    shell('settings').then(show, () => {})
    full.onchange = () => shell('fullscreen', full.checked ? '1' : '0').then(show, () => {})
    // F11 is handled by the shell; follow it.
    addEventListener('resize', () => shell('settings').then(show, () => {}))
    $('#quit').onclick = (e) => {
      e.preventDefault()
      quitGame()
    }
  }
  // Driver names: remembered in the browser, shown instead of G1, G2.
  const nameFields = [...form.querySelectorAll('input.name')]
  const typed = loadNames()
  nameFields.forEach((f, j) => (f.value = typed[j] || ''))
  const keepNames = () => saveNames(nameFields.map((f) => f.value))
  for (const f of nameFields) f.onchange = keepNames
  let names = []
  // A driver of this screen goes by the typed name; LAN guests by G1, G2.
  const who = (p) => {
    const j = p.id - offset,
      here = j >= 0 && j < (config?.length ?? 0)
    return here ? label(names, j) : 'G' + (p.id + 1)
  }
  $('#hall').onclick = (e) => {
    e.preventDefault()
    showHall(Math.max(0, stage()))
  }
  function showHall(i) {
    const rows = hall(i)
    panel.innerHTML = `<small>MODERN TURBO CHALLENGE</small><h2>${TITLE}</h2>
 <select id="hallstage" aria-label="${t('stage')}">${stages.map((name, j) => `<option value="${j}"${j === i ? ' selected' : ''}>0${j + 1} / ${name}</option>`).join('')}</select>
 ${
   rows.length
     ? `<table id="halltable"><thead><tr><th>#</th><th>${t('name')}</th><th>${t('points')}</th><th>${t('seconds')}</th></tr></thead><tbody>${rows
         .map(
           (e, n) =>
             `<tr><td>${n + 1}</td><td>${esc(e.name)}</td><td>${e.points}</td><td>${e.time == null ? '—' : e.time.toFixed(2)}</td></tr>`,
         )
         .join('')}</tbody></table>`
     : `<p>${t('noResults')}</p>`
 }
 <a href="${menuUrl()}">${t('back')}</a>`
    $('#hallstage').onchange = (e) => showHall(+e.target.value)
  }
  const count = () => $('#drivers').selectedIndex + 1
  const stage = () => decode($('#code').value)
  function preview() {
    fields[1].hidden = count() === 1
    const i = stage()
    $('#preview').textContent =
      i < 0
        ? t('badCode')
        : `0${i + 1} / ${stages[i]} · ${model(i)} · ${t('gateCount', { n: gates[i] })}`
  }
  form.oninput = preview
  preview()
  // A new language rebuilds the page in it (the race has not started).
  $('#lang').onchange = (e) => {
    setLang(e.target.value)
    location.reload()
  }
  let r,
    draw,
    audio,
    ws,
    offset = 0,
    config,
    start,
    shown = '',
    last = 0,
    bank = 0
  const held = new Set()
  // Menu in the middle of the screen: Esc, F10, P or the pad's Start. In
  // the race it pauses; over the results it only comes and goes.
  const pause = document.createElement('div')
  pause.id = 'pausemenu'
  pause.hidden = true
  pause.setAttribute('role', 'dialog')
  pause.setAttribute('aria-modal', 'true')
  pause.setAttribute('aria-label', t('pause'))
  pause.innerHTML = `<div><small>MODERN TURBO CHALLENGE</small><h2>${t('pause')}</h2><nav>
 <button data-a="resume">${t('resume')}</button>
 <button data-a="reset">${t('newAttempt')}</button>
 <button data-a="menu">${t('mainMenu')}</button>
 ${desktop ? `<button data-a="quit">${t('quitGame')}</button>` : ''}</nav>
 <p>${t('menuHint', { back: t('resume') })}</p></div>`
  document.querySelector('#turbo').append(pause)
  const choices = [...pause.querySelectorAll('button')]
  const [heading, hint] = ['h2', 'p'].map((t) => pause.querySelector(t))
  const back = () => (r?.paused ? action('pause') : closePause())
  const choose = (a) => {
    if (a === 'resume') back()
    else if (a === 'reset') action('reset')
    else if (a === 'menu') location.assign(menuUrl())
    else if (a === 'quit') quitGame()
  }
  for (const b of choices) {
    b.onclick = () => choose(b.dataset.a)
    b.onmouseenter = () => b.focus()
  }
  const step = (d) => {
    const i = choices.indexOf(document.activeElement)
    choices[(i + d + choices.length) % choices.length].focus()
  }
  const activate = () => (choices.includes(document.activeElement) ? document.activeElement : choices[0]).click()
  function openPause() {
    held.clear()
    const racing = !r.done
    heading.textContent = t(racing ? 'pause' : 'menu')
    choices[0].textContent = t(racing ? 'resume' : 'back')
    hint.textContent = t('menuHint', { back: choices[0].textContent })
    pause.setAttribute('aria-label', heading.textContent)
    pause.hidden = false
    choices[0].focus()
  }
  function closePause() {
    if (pause.hidden) return
    pause.hidden = true
    document.activeElement?.blur()
  }
  // Pad buttons pressed last frame, to act on presses only.
  let padWas = 0
  function padMenu() {
    let pad
    try {
      pad = [...(navigator.getGamepads?.() || [])].find(Boolean)
    } catch {
      return
    }
    if (!pad) return
    const now = [9, 0, 1, 12, 13].reduce((v, n, k) => v | (pad.buttons[n]?.pressed << k), 0)
    const hit = now & ~padWas
    padWas = now
    if (hit & 1) r.done ? (pause.hidden ? openPause() : back()) : action('pause')
    else if (!pause.hidden) {
      if (hit & 2) activate()
      else if (hit & 4) back()
      else if (hit & 8) step(-1)
      else if (hit & 16) step(1)
    }
  }
  // After the finish line (or the clock) the car is not frozen: it drives on
  // by itself behind the results. View only: scores, ranks and the LAN host
  // never see it.
  const cruise = new Map()
  let coast = 0
  const CRUISE = 24, // m/s, about 86 km/h
    LANE = 1.6
  // Lateral speed that eases a car from x over to its lane, as the traffic
  // keeps its lane: the after-finish autopilot and ?demo both use it.
  const towards = (x, goal, rate) => (goal - x) * rate
  function autopilot(r, dt) {
    for (const id of cruise.keys())
      if (!r.players[id]?.end) cruise.delete(id)
    coast = r.done ? coast + dt : 0
    if (!cruise.size && !r.players.some((p) => p.end)) return r
    const players = r.players.map((p) => {
      if (!p.end) return p
      let c = cruise.get(p.id)
      if (!c) cruise.set(p.id, (c = { z: p.z, x: p.x, v: p.v, end: 0 }))
      // Stay on the modelled 24 km road; slow down before its end.
      c.end ||= Math.min(p.z + 3000, 23800 - starts[r.i])
      const goal = c.end - c.z < 120 ? 0 : CRUISE
      c.v += (goal - c.v) * Math.min(1, dt * (goal ? 0.6 : 2))
      const dx = towards(c.x, LANE, 1.2)
      c.x += dx * dt
      c.z = Math.min(c.end, c.z + c.v * dt)
      const top = r.i % 2 ? 82 : 72,
        gear = Math.max(1, Math.min(6, 1 + Math.floor((c.v * 6) / top)))
      return {
        ...p,
        z: c.z,
        x: c.x,
        v: c.v,
        dx,
        gear,
        rpm: Math.round(900 + 7100 * Math.min(1, c.v / ((top * gear) / 6))),
        brake: goal ? 0 : 1,
        skid: false,
      }
    })
    return { ...r, t: r.t + coast, players }
  }
  function action(a) {
    if (ws) {
      ws.send(JSON.stringify({ action: a }))
      return
    }
    if (a === 'pause' && !r.done) {
      r.paused = !r.paused
      last = performance.now()
    }
    if (a === 'reset') {
      r = grid(race(start, config))
      bank = 0
      last = performance.now()
    }
    if (a === 'next') r = next(r)
  }
  onkeydown = (e) => {
    if (!r) return
    // Held arrows keep moving through the pause menu; nothing else repeats.
    const menu = !pause.hidden
    if (e.repeat && !(menu && /^Arrow|^Key[WS]$/.test(e.code))) return
    if (['F10', 'KeyP', 'Escape', 'Space', ...layouts[0]].includes(e.code))
      e.preventDefault()
    if (menu) {
      if (['Escape', 'F10', 'KeyP'].includes(e.code)) back()
      else if (['ArrowUp', 'KeyW'].includes(e.code)) step(-1)
      else if (['ArrowDown', 'KeyS'].includes(e.code)) step(1)
      else if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) {
        e.preventDefault()
        activate()
      }
      return
    }
    // Over the results Esc opens the menu too, never a restart.
    if (e.code === 'Escape') r.done ? openPause() : action('pause')
    else if (['F10', 'KeyP'].includes(e.code)) action('pause')
    else held.add(e.code)
  }
  onkeyup = (e) => held.delete(e.code)
  onblur = () => {
    held.clear()
    if (r && !ws && !r.done) r.paused = true
  }
  // ?demo: drive() picks the lane, gas and gears, but its steering keys (full
  // lock or none, flicked in every bend) shook the camera. The car keeps its
  // lane like the traffic instead, with the after-finish autopilot's easing.
  // With two drivers each keeps to its own side and drifts across it at its
  // own pace (a slow wander, not a twin), unless traffic sends both aside.
  const wander = (p, rate, phase) =>
    Math.sin(r.t * (rate + 0.13 * p.id) + phase * (p.id + 1)) * 0.6 +
    Math.sin(r.t * (rate * 2.7 + 0.05 * p.id) + 1.7 * p.id) * 0.4
  function keepLane(held, dt) {
    const pair = r.players.length > 1
    for (const p of r.players) {
      if (p.end || p.air) continue
      let goal = lane(r, p)
      if (pair && !goal) goal = (p.id ? -1.1 : 1.1) + 1.2 * wander(p, 0.21, 2.3)
      const want = Math.max(-6, Math.min(6, towards(held[p.id], goal, 3)))
      p.dx += (want - p.dx) * Math.min(1, dt * 8)
      p.x = held[p.id] + p.dx * dt
    }
  }
  // ?demo with two drivers: player 1 starts 4 m ahead of player 2, so the
  // split screen shows each car from its own place instead of side by side;
  // pace() then lets the gap breathe without ever closing below 4 m.
  function grid(r) {
    if (demo) r.players.forEach((p, j) => (p.z += 4 * (r.players.length - 1 - j)))
    return r
  }
  // Player 2 now and then lifts off; player 1 lifts once the gap grows past
  // 10 m; player 2 brakes inside 5 m. Gas is key bits 1 and 16, brake 2.
  function pace(p, k) {
    const [lead, tail] = r.players
    if (!tail || lead.end || tail.end) return k
    const gap = lead.z - tail.z,
      w = wander(p, 0.17, 1.1)
    if (p === tail && gap < 5) return (k & ~17) | 2 // brake: keep 4 m
    const lift = p === tail ? w > 0.85 && p.v > 35 : gap > 10 && w > 0
    return lift ? k & ~17 : k
  }
  function keys() {
    if (demo)
      return config.map((_, j) => {
        const p = r.players[offset + j]
        return p && !p.end ? pace(p, drive(r, p) & ~12) : 0
      })
    let pads = []
    try {
      pads = navigator.getGamepads?.() || []
    } catch {
      /* Embedded browsers can disable Gamepad API. */
    }
    return config.map((_, j) => {
      const pad = pads[j],
        b = (n) => pad?.buttons[n]?.pressed
      const game = [
        b(12) || pad?.axes[1] < -0.4,
        b(13) || pad?.axes[1] > 0.4,
        b(14) || pad?.axes[0] < -0.4,
        b(15) || pad?.axes[0] > 0.4,
        b(0),
      ]
      return layouts[j].reduce(
        (v, k, n) => v | ((held.has(k) || game[n]) << n),
        0,
      )
    })
  }
  function show(title, description, label, a) {
    panel.hidden = false
    panel.innerHTML = `<small>MODERN TURBO CHALLENGE</small><h2>${title}</h2>${description}<button>${label}</button> <a href="${menuUrl()}">${t('menu')}</a>`
    $('button').onclick = () => (a ? action(a) : location.reload())
  }
  let hud = '',
    hudFrame = 0,
    hudScreen = ''
  function frame(now) {
    if (!r) return
    padMenu()
    const dt = stepped ? 1 / 30 : Math.max(0, Math.min(1, (now - last) / 1000))
    last = now
    if (!ws) {
      bank += dt
      const input = keys()
      while (bank >= 1 / 60) {
        const held = demo && r.players.map((p) => p.x)
        tick(r, input, 1 / 60)
        if (held) keepLane(held, 1 / 60)
        bank -= 1 / 60
      }
    }
    const local = r.players.slice(offset, offset + config.length)
    const mode = r.paused ? 'pause' : r.done ? 'end' : 'drive'
    const screen = mode + r.i
    if (screen !== shown) {
      if (mode !== 'drive') $('#telemetry').innerHTML = hud = ''
      shown = screen
      closePause()
      if (r.paused) {
        panel.hidden = true
        openPause()
      } else if (r.done) {
        const more = r.pass && r.i < 7
        const results = r.players
          .map((p) => {
            const k = 'turbo-v1-' + start + '-' + p.id,
              points = Math.floor(p.score)
            let best = points
            try {
              best = Math.max(points, Number(localStorage.getItem(k)) || 0)
              localStorage.setItem(k, best)
            } catch {}
            const mine = p.id >= offset && p.id < offset + config.length,
              place =
                mine && !demo && !stepped
                  ? enter(r.i, { name: who(p), points, time: p.finish || null })
                  : 0
            return `<p>${esc(who(p))} · ${esc(simText(p.end))} ${p.finish ? '#' + rank(r, p) + ' · ' + p.finish.toFixed(2) + ' ' + t('seconds') : ''}<br>${points} ${t('points')} · ${t('record', { n: best })}${place ? ` · ${TITLE} #${place}` : ''}</p>`
          })
          .join('')
        show(
          t(more ? 'promoted' : r.pass ? 'seriesComplete' : 'notPromoted'),
          results +
            (more
              ? `<p>${stages[r.i + 1]} · ${model(r.i + 1)} · ${t('password')} <b>${codes[r.i + 1]}</b></p>`
              : ''),
          t(more ? 'next' : 'retry'),
          more ? 'next' : 'reset',
        )
      } else panel.hidden = true
    }
    const view = autopilot(r, r.paused ? 0 : dt),
      seen = view.players.slice(offset, offset + config.length)
    if (!stepped) audio(view, seen)
    // The HUD is DOM: rebuild it at 30 Hz, and only when its text changed.
    hudFrame ^= 1
    if (mode !== 'pause') draw(view, seen)
    if (mode === 'drive' && (hudFrame || shown !== hudScreen)) {
      hudScreen = shown
      const html = local
        .map(
          (
            p,
          ) => `<section style="height:${100 / local.length}%;--accent:${accent[r.i]}"><header>0${r.i + 1}　${stages[r.i]} · ${model(r.i)}<br>${esc(who(p))}　#${rank(r, p)}/${r.players.length}　${r.players
            .filter((q) => q !== p)
            .map(
              (q) =>
                esc(who(q)) +
                ' ' +
                (q.z > p.z ? '+' : '') +
                Math.round(q.z - p.z) +
                ' m',
            )
            .join('　')}</header>
 <strong class="${p.time < 5 ? 'low' : ''}" style="opacity:${p.time < 5 && Math.floor(r.t * 4) % 2 ? 0.55 : 1}">${p.time.toFixed(1)} ${t('seconds')}</strong>
 <aside>${p.gate === gates[r.i] ? t('finish') : t('gate', { n: p.gate + 1, m: gates[r.i] })} · ${Math.ceil((p.gate + 1) * 600 - p.z)} m<br>${Math.floor(p.score)} ${t('points')}</aside>
 <footer><div class="tach"><i style="width:${Math.min(100, p.rpm / 80)}%"></i></div><b>${Math.round(p.v * 3.6)}</b> km/h　 <span>${p.config.manual ? 'M' : 'D'}${p.gear}</span><br>${p.rpm} ${t('rpm')}　 Esc Ⅱ ${t('menu')}</footer>
 ${r.t < 2.6 ? `<div class="card" style="opacity:${Math.min(1, r.t / 0.35, (2.6 - r.t) / 0.6).toFixed(2)};translate:${(Math.max(0, 0.35 - r.t) * -80 + Math.max(0, r.t - 2) * 60).toFixed(1)}% 0"><i>${t('stageCard')} 0${r.i + 1}</i><span>${stages[r.i]}</span></div>` : ''}<mark>${esc(simText(p.end || (p.gateUntil > r.t ? 'Bramka +13 s' : p.until > r.t ? p.message : '')))}</mark></section>`,
        )
        .join('')
      if (html !== hud) $('#telemetry').innerHTML = hud = html
    }
    if (!stepped) requestAnimationFrame(frame)
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    start = stage()
    if (start < 0) return
    keepNames()
    names = nameFields.map((f) => f.value)
    const room = $('#room').value
    config = Array.from(fields)
      .slice(0, count())
      .map((f) => ({
        manual: !!f.children[1].selectedIndex,
        button: !!f.children[2].selectedIndex,
      }))
    try {
      audio = engineSound()
      form
        .querySelectorAll('button, input, select')
        .forEach((el) => (el.disabled = true))
      const report = (msg) => {
        $('#preview').textContent = msg
      }
      $('button').textContent = t('loading')
      report(t('preparingTrack'))
      draw = await renderer($('canvas'), config, start, report, tube)
    } catch (err) {
      console.error(err)
      show(t('loadError'), '<p id="preview"></p>', t('tryAgain'))
      $('#preview').textContent = err.message
      return
    }
    function begin() {
      last = performance.now()
      if (stepped) globalThis.__mtcStep = () => frame(performance.now())
      else requestAnimationFrame(frame)
    }
    if (!room) {
      r = grid(race(start, config))
      begin()
      return
    }
    // Read the host field before show() replaces the title panel.
    const address = lanHost()
    show(t('lanRoomTitle'), `<p>${t('waitingStation')}</p>`, t('cancel'))
    ws = new WebSocket('ws://' + address + '/' + room)
    let timer
    ws.onopen = () => {
      ws.send(JSON.stringify({ config, i: start }))
      timer = setInterval(() => ws.send(JSON.stringify({ keys: keys() })), 33)
    }
    ws.onmessage = (e) => {
      // Close the room on the first malformed frame (see lan-frame.js).
      const frame = readFrame(e.data, stages.length)
      if (!frame) return ws.close()
      const first = !r
      ;({ r, offset } = frame)
      if (first) {
        start = r.i
        begin()
      }
    }
    ws.onclose = () => {
      clearInterval(timer)
      if (r) audio({ done: true }, [])
      r = null
      closePause()
      show(
        t('noConnection'),
        `<p>${t('checkServer')}</p>`,
        t('back'),
      )
    }
  }
}
