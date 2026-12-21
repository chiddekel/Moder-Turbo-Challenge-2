#!/usr/bin/env bash
# Lay out the runnable game directory (the Steam depot):
#   stage.sh BINARY CEF_DIR GAME_DIR OUT_DIR [--link]
# --link symlinks CEF and the game instead of copying (local testing only).
set -euo pipefail
bin=$1 cef=$2 game=$3 out=$4 mode=${5:-copy}
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
put() { # put SRC DEST
  if [[ $mode == --link ]]; then ln -sfn "$(realpath "$1")" "$2"; else cp -a "$1" "$2"; fi
}
[[ -f $game/index.html ]] || { echo "no built game in $game (npm run build)" >&2; exit 1; }
[[ -f $cef/libcef.so ]] || { echo "no CEF in $cef" >&2; exit 1; }
rm -rf "$out"
mkdir -p "$out/locales" "$out/licenses"
cp "$bin" "$out/modern-turbo-challenge"
for f in libcef.so libEGL.so libGLESv2.so libvk_swiftshader.so libvulkan.so.1 vk_swiftshader_icd.json \
  icudtl.dat v8_context_snapshot.bin chrome_100_percent.pak chrome_200_percent.pak resources.pak; do
  [[ -e $cef/$f ]] && put "$cef/$f" "$out/$f"
done
# Polish UI, English fallback: other Chromium locales are not needed.
for l in pl en-US; do put "$cef/locales/$l.pak" "$out/locales/$l.pak"; done
put "$game" "$out/game"
cp "$here/launch.sh" "$out/launch.sh"
cp "$here/icon.png" "$out/icon.png"
# Licence notices and the EULA. Every file is required: binary
# distribution of MIT, BSD, Apache-2.0 and LGPL code must carry them.
[[ -f $cef/CREDITS.html ]] || { echo "no Chromium CREDITS.html in $cef" >&2; exit 1; }
cef_licence=$cef/LICENSE.txt; [[ -f $cef_licence ]] || cef_licence=$root/legal/CEF-LICENSE.txt
for f in "$root/LICENSE" "$root/THREE-LICENSE.txt" "$root/src/turbo/crt-beans/LICENSE" "$cef_licence" "$root/legal/RUST-CRATES-LICENSES.txt" \
  "$root/legal/THIRD-PARTY-NOTICES.md" "$root/legal/EULA.md" "$root/legal/EULA.pl.md"; do
  [[ -f $f ]] || { echo "missing licence file $f" >&2; exit 1; }
done
cp "$root/LICENSE" "$out/licenses/LICENSE.txt"
cp "$root/THREE-LICENSE.txt" "$root/legal/RUST-CRATES-LICENSES.txt" "$root/legal/THIRD-PARTY-NOTICES.md" "$out/licenses/"
cp "$root/src/turbo/crt-beans/LICENSE" "$out/licenses/CRT-BEANS-LICENSE.txt"
cp "$cef_licence" "$out/licenses/CEF-LICENSE.txt"
cp "$cef/CREDITS.html" "$out/licenses/Chromium-CREDITS.html"
cp "$root/legal/EULA.md" "$out/EULA.txt"
cp "$root/legal/EULA.pl.md" "$out/EULA-pl.txt"
chmod +x "$out/modern-turbo-challenge" "$out/launch.sh"
# CEF ships libcef.so with symbols (~1.4 GB); stripped it is a fraction.
if [[ $mode != --link ]] && command -v strip >/dev/null; then
  strip --strip-unneeded "$out/libcef.so" "$out/modern-turbo-challenge"
fi
abs=$(realpath "$out")
echo "staged $out ($(du -shL "$out" | cut -f1))"
# The path may contain spaces: Steam's Target/Start In and shells need it quoted.
echo "launch:   \"$abs/launch.sh\""
echo "start in: \"$abs\""
