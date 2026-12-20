import { WebSocketServer } from 'ws'
import { race, next, tick } from '../src/turbo/race.js'
import { pathToFileURL } from 'node:url'
export function serve(port = 8787, host = '0.0.0.0') {
  const server = new WebSocketServer({ port, host, maxPayload: 1024 })
  const rooms = new Map()
  server.on('connection', (ws, req) => {
    if (
      req.headers.origin &&
      (!URL.canParse(req.headers.origin) ||
        new URL(req.headers.origin).hostname !==
          req.headers.host?.split(':')[0])
    )
      return ws.close()
    const name = req.url.slice(1)
    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(name)) return ws.close()
    const room = rooms.get(name) || { members: [] }
    if (room.members.length >= 2) return ws.close()
    rooms.set(name, room)
    // Protocol errors (oversized or malformed frames) end in 'close'; without
    // a listener ws would throw them and stop every room.
    ws.on('error', () => {})
    const peer = { ws, keys: [] }
    room.members.push(peer)
    const send = () =>
      room.members.forEach((m) => {
        if (m.ws.readyState === 1 && m.ws.bufferedAmount < 16384)
          m.ws.send(JSON.stringify({ r: room.r, offset: m.offset }))
      })
    ws.on('message', (raw) => {
      let data
      try {
        data = JSON.parse(raw)
      } catch {
        return
      }
      if (!data) return
      if (!room.r) {
        if (
          !Array.isArray(data.config) ||
          ![1, 2].includes(data.config.length) ||
          !Number.isInteger(data.i) ||
          data.i < 0 ||
          data.i > 7
        )
          return
        peer.config = data.config.map((c) => ({
          manual: !!c?.manual,
          button: !!c?.button,
        }))
        peer.i = data.i
        peer.keys = peer.config.map(() => 0)
        if (room.members.length === 2 && room.members.every((m) => m.config)) {
          const [a, b] = room.members
          a.offset = 0
          b.offset = a.config.length
          room.r = race(a.i, [...a.config, ...b.config])
          send()
          room.timer = setInterval(() => {
            for (let j = 0; j < 2; j++)
              tick(
                room.r,
                room.members.flatMap((m) => m.keys),
                1 / 60,
              )
            send()
          }, 1000 / 30)
        }
        return
      }
      if (Array.isArray(data.keys))
        peer.keys = peer.config.map((_, j) => {
          try {
            return Number(data.keys[j]) & 31
          } catch {
            return 0 // e.g. {"valueOf":1,"toString":1} cannot become a number
          }
        })
      if (data.action === 'pause' && !room.r.done)
        room.r.paused = !room.r.paused
      const previous = room.r
      if (data.action === 'next') room.r = next(room.r)
      if (data.action === 'reset')
        room.r = race(
          room.members[0].i,
          room.r.players.map((p) => p.config),
        )
      if (previous !== room.r) {
        for (const member of room.members) member.keys.fill(0)
        send()
      }
    })
    ws.on('close', () => {
      clearInterval(room.timer)
      if (rooms.get(name) === room) rooms.delete(name)
      room.members.forEach((m) => m.ws.close())
    })
  })
  return server
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) serve()
