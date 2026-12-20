// Starts the Rust LAN race host (desktop/lan, the one the Steam app embeds)
// for tests and browser checks. TURBO_LAN_BIN overrides the binary; by
// default it is built once with cargo into desktop/target/release.
import { EventEmitter } from 'node:events'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const desktop = fileURLToPath(new URL('../desktop/', import.meta.url))
function binary() {
  if (process.env.TURBO_LAN_BIN) return process.env.TURBO_LAN_BIN
  const built = desktop + 'target/release/turbo-lan'
  const r = spawnSync('cargo', ['build', '--quiet', '--release', '-p', 'turbo-lan'], { cwd: desktop, stdio: 'inherit' })
  if (r.status !== 0 || !existsSync(built)) throw Error('could not build the turbo-lan host (cargo build -p turbo-lan)')
  return built
}

export function serve(port, host) {
  const server = new EventEmitter()
  const child = spawn(binary(), ['--host', host, '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] })
  let address
  child.on('error', (e) => server.emit('error', e))
  child.stdout.setEncoding('utf8').on('data', (line) => {
    const match = /listening .*:(\d+)/.exec(line)
    if (match && !address) {
      address = { port: Number(match[1]) }
      server.emit('listening')
    }
  })
  server.address = () => address
  // The Rust host owns its sockets; tests close them by stopping it.
  server.clients = new Set()
  server.close = () => child.kill()
  return server
}
