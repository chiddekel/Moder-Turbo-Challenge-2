import * as T from 'three'
import { bank, grade, heading, roadPoint } from '../route.js'
import { distance, gates } from './race.js'

function mesh(root, geometry, color, x, y, z, texture = null) {
  const m = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ color, map: texture }),
  )
  m.position.set(x, y, z)
  root.add(m)
  return m
}
function panel(root, w, h, d, c, x, y, z) {
  return mesh(root, new T.BoxGeometry(w, h, d), c, x, y, z)
}
function sign(root, caption, accent, width, height, y) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0a1119'
  ctx.fillRect(0, 0, 1024, 128)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 1024, 6)
  ctx.fillRect(0, 122, 1024, 6)
  for (let j = 0; j < 4; j++)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side === 1 ? 32 + 32 * j : 992 - 32 * j, 64)
      ctx.scale(side, 1)
      ctx.beginPath()
      ctx.moveTo(-12, -37)
      ctx.lineTo(12, 0)
      ctx.lineTo(-12, 37)
      ctx.strokeStyle = accent
      ctx.lineWidth = 11
      ctx.stroke()
      ctx.restore()
    }
  ctx.font = 'italic 900 78px Arial'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(caption, 512, 91, 650)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  mesh(root, new T.PlaneGeometry(width, height), 0xffffff, 0, y, 0.19, map)
}
function build(type) {
  const root = new T.Group()
  if (type === 'gate' || type === 'finish') {
    const finish = type === 'finish',
      color = finish ? '#ff602a' : '#dfff53'
    sign(root, finish ? 'META' : 'BRAMKA    +13 s', color, 8.5, 1.04, 4.35)
    panel(root, 8.52, 1.05, 0.35, 0x151d27, 0, 4.35, 0)
    for (const x of [-4.08, 4.08]) {
      panel(root, 0.32, 4, 0.28, 0x222734, x, 2, 0)
      panel(root, 0.07, 3.8, 0.31, color, x, 2, 0)
    }
    for (let j = 0; j < 24; j++)
      for (let row = 0; row < 2; row++)
        panel(
          root,
          0.33,
          0.014,
          0.33,
          (j + row) % 2 ? 0x222323 : 0xeeeeee,
          (j - 11.5) * 0.33,
          0.034,
          row * 0.33,
        )
  } else if (type === 'truck') {
    panel(root, 5.6, 1.76, 2.4, 0xabb1b5, 0, 2.6, 0)
    panel(root, 5.6, 0.15, 2.43, 0xc53420, 0, 1.81, 0)
    panel(root, 1.55, 2.35, 2.28, 0xb32c16, -2.62, 1.56, 0)
    panel(root, 1.26, 0.68, 2.33, 0x162530, -2.67, 2.22, 0)
    for (const x of [-2.64, -1.98, 1.95, 2.61]) {
      panel(root, 0.67, 1.4, 2, 0x353639, x, 1.2, 0)
      for (const [r, z, c] of [
        [0.46, 0, 0x171719],
        [0.22, 0.04, 0xaab3b7],
      ])
        mesh(
          root,
          new T.CylinderGeometry(r, r, 2.34, 24),
          c,
          x,
          0.48,
          z,
        ).rotation.x = Math.PI / 2
    }
  } else if (type === 'turbo' || type === 'time') {
    const c = type === 'time' ? 0x34ff7d : 0xff3120
    mesh(root, new T.TorusGeometry(0.58, 0.065, 12, 48), c, 0, 1, 0)
    for (let j = 0; j < 2; j++)
      panel(root, 0.68, 0.13, 0.1, c, 0, 1, 0).rotation.z = (j * Math.PI) / 2
  } else if (type === 'log') {
    // Radius 0.175 m, the log of the jump physics in race.js.
    for (const [radius, color] of [
      [0.175, 0x613618],
      [0.15, 0xe6b876],
    ])
      mesh(
        root,
        new T.CylinderGeometry(radius, radius, radius > 0.16 ? 2.16 : 2.18, 20),
        color,
        0,
        0.175,
        0,
      ).rotation.z = Math.PI / 2
  } else if (type === 'bush') {
    for (let j = 0; j < 15; j++)
      mesh(
        root,
        new T.IcosahedronGeometry(0.42, 1),
        j % 2 ? 0x486454 : 0x37493a,
        0.77 * Math.sin(13 * j),
        0.28 + j * 0.024,
        0.35 * Math.cos(j),
      )
  } else {
    const c = { ice: 0xa7dafe, oil: 0x18152b, water: 0x589ac0, sand: 0xd9ac68 }[
      type
    ]
    const patch = mesh(root, new T.SphereGeometry(1, 28, 12), c, 0, 0.032, 0)
    patch.scale.set(1.23, type === 'sand' ? 0.18 : 0.018, 1.48)
    patch.material.transparent = true
    patch.material.opacity = 0.77
  }
  root.traverse((m) => m.layers.set(5))
  return root
}
export class RouteProps {
  constructor(scene) {
    this.scene = scene
    this.pool = new Map()
  }
  update(i, p, time, items) {
    for (const list of this.pool.values())
      for (const item of list) item.visible = false
    const place = (type, z, x) => {
      if (z < p.z - 9 || z > p.z + 245) return
      if (!this.pool.has(type)) this.pool.set(type, [])
      const list = this.pool.get(type)
      let item = list.find((m) => !m.visible)
      if (!item) {
        item = build(type)
        this.scene.add(item)
        list.push(item)
      }
      item.visible = true
      const d = distance(i, z)
      roadPoint(d, x * 0.65, 0, item.position)
      item.rotation.set(
        Math.atan(grade(d)),
        -heading(d),
        Math.atan(bank(d)),
        'YXZ',
      )
      if (type === 'time' || type === 'turbo')
        item.position.y += 0.13 * Math.sin(time * 4)
    }
    for (let j = 1; j <= gates[i] + 1; j++)
      place(j > gates[i] ? 'finish' : 'gate', j * 600, 0)
    for (const o of items)
      if (!['car', 'incoming'].includes(o.type)) place(o.type, o.z, o.x)
  }
}
