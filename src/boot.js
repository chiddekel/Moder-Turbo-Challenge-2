import {launch} from './main.js'
import {turbo} from './turbo/game.js'

if (location.search === '?strada') {
  document.title = 'STRADA — Passo Sera'
  document.getElementById('load')?.classList.remove('quiet')
  launch()
}
else turbo()
