// Test fixtures may inject Blob URLs before the game module runs.
// Otherwise paths resolve relative to the game's index.
function key(path){return path.replace(/^\.\//,'')}
export function asset(path){
  return globalThis.__stradaFiles?.[key(path)]??path
}

export function binary(path){
  return fetch(asset(path))
}
