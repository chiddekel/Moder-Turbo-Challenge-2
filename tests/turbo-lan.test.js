import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { serve } from '../tools/lan-host.mjs'
import { readFrame } from '../src/turbo/lan-frame.js'
import { stages } from '../src/turbo/race.js'
// Runs against the Rust LAN host that the desktop app embeds.
test(
  'AT-08 BR-20 both clients agree after timeout',
  { timeout: 32000 },
  async () => {
    const server = serve(0, '127.0.0.1')
    try {
      await once(server, 'listening')
      await Promise.all(
        [
          [1, 1],
          [1, 2],
          [2, 2],
        ].map(async (counts, k) => {
          const results = await Promise.all(
            counts.map(
              (n) =>
                new Promise((resolve, reject) => {
                  const socket = new WebSocket(
                    'ws://127.0.0.1:' + server.address().port + '/room' + k,
                  )
                  socket.on('error', reject)
                  socket.on('open', () =>
                    socket.send(
                      JSON.stringify({ config: Array(n).fill({}), i: 7 }),
                    ),
                  )
                  socket.on('message', (raw) => {
                    // Every frame from the real host passes the client's check.
                    assert.ok(readFrame(String(raw), stages.length), 'frame rejected: ' + String(raw).slice(0, 200))
                    const state = JSON.parse(raw)
                    if (state.r.done) resolve(state)
                  })
                }),
            ),
          )
          assert.equal(results[1].offset, counts[0])
          assert.deepEqual(results[0].r, results[1].r)
          assert.equal(results[0].r.pass, false)
          assert.equal(results[0].r.players.length, counts[0] + counts[1])
        }),
      )
    } finally {
      for (const socket of server.clients) socket.terminate()
      server.close()
    }
  },
)

import { drive } from '../tools/turbo-driver.js'
test(
  'BR-17–20 LAN partial finish, promotion, reset and disconnect',
  { timeout: 100000 },
  async () => {
    const server = serve(0, '127.0.0.1')
    const clients = []
    try {
      await once(server, 'listening')
      for (const config of [[{ manual: true, button: true }], [{}, {}]]) {
        const ws = new WebSocket(
          'ws://127.0.0.1:' + server.address().port + '/team',
        )
        clients.push(ws)
        await once(ws, 'open')
        ws.send(JSON.stringify({ config, i: 0 }))
      }
      const [a, b] = clients
      const wait = (ws, predicate) =>
        new Promise((resolve, reject) => {
          function onMessage(raw) {
            const { r } = JSON.parse(raw)
            if (predicate(r)) {
              ws.off('message', onMessage)
              ws.off('close', onClose)
              resolve(r)
            }
          }
          function onClose() {
            reject(Error('unexpected disconnect'))
          }
          ws.on('message', onMessage)
          ws.on('close', onClose)
        })
      const both = (predicate) =>
        Promise.all(clients.map((ws) => wait(ws, predicate)))
      a.on('message', (raw) => {
        const { r } = JSON.parse(raw)
        if (!r.done && r.i === 0)
          a.send(JSON.stringify({ keys: [drive(r, r.players[0])] }))
      })
      const [first, second] = await both((r) => r.done)
      assert.deepEqual(first, second)
      assert.ok(first.pass)
      assert.deepEqual(
        first.players.map((p) => p.end),
        ['Meta', 'Koniec czasu', 'Koniec czasu'],
      )
      b.send(JSON.stringify({ keys: [1, 1] }))
      b.send(JSON.stringify({ action: 'next' }))
      for (const r of await both((r) => r.i === 1 && r.t > 0.1)) {
        assert.equal(r.players.length, 3)
        assert.ok(r.players.every((p) => !p.end && p.time > 0 && p.z === 0))
        assert.equal(r.players[0].score, first.players[0].score)
      }
      a.send(JSON.stringify({ action: 'reset' }))
      for (const r of await both((r) => r.i === 0))
        assert.ok(r.players.every((p) => p.gate === 0 && p.score < 10))
      const closed = once(b, 'close')
      a.close()
      await closed
    } finally {
      for (const socket of server.clients) socket.terminate()
      server.close()
    }
  },
)
