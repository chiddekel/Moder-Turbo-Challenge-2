// Starts the CRT tube on the loading screen, before the game itself loads.
// The portable edition inlines this file ahead of its packed payload.
import { crt } from './crt.js'
import { localize } from './i18n.js'

const load = document.getElementById('load')
if (load && location.search !== '?strada' && !globalThis.__tube) {
  localize(document)
  const tube = crt()
  tube.attach(load, null)
  const plate = load.querySelector('.plate.visible')
  // The plate layer sits below the loader text; the beam replaces it.
  document.getElementById('plates')?.append(load.querySelector('#glow'))
  const show = () => tube.still(plate)
  if (plate?.complete) show()
  else plate?.addEventListener('load', show)
  addEventListener('resize', () => document.contains(plate) && show())
}
