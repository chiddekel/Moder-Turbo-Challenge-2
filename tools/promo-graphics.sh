#!/usr/bin/env bash
# Motion-graphics layers for the store videos (tools/make-trailer.sh):
#   tools/promo-graphics.sh RAW_DIR
# Writes RAW_DIR/gfx/*.png, transparent unless noted, in one look: skewed
# racing plates with an accent edge, the title lockup, stage cards, the VS
# card and the end card layers. RAW_DIR/keyart/art0.png is the end card's
# picture. All text is drawn here, so ffmpeg needs no drawtext.
set -euo pipefail
raw=${1:?usage: promo-graphics.sh RAW_DIR}
here=$(cd "$(dirname "$0")" && pwd)
. "$here/promo-lib.sh"
g=$raw/gfx
mkdir -p "$g"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mtc-gfx.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

size() { magick identify -format '%w %h\n' "$1"; }

# A skewed plate around TEXT: dark with an accent edge, or accent with ink.
plate() { # TEXT OUT [POINTS] [dark|accent]
  local points=${3:-64} style=${4:-dark} fg bg edge
  if [[ $style == accent ]]; then fg=$INK bg=$ACCENT edge=$INK; else fg=white bg="${INK}e6" edge=$ACCENT; fi
  magick -background none -font "$NARROW" -pointsize "$points" -fill "$fg" label:"$1" -trim +repage "$tmp/t.png"
  local tw th
  read -r tw th < <(size "$tmp/t.png")
  local px=$((points * 5 / 10)) py=$((points * 3 / 10)) bar=$((points / 5 + 4))
  local h=$((th + 2 * py)) k=$(((th + 2 * py) * 3 / 10))
  local w=$((tw + 2 * px + 2 * k + bar))
  magick -size "${w}x${h}" xc:none \
    -fill "$bg" -draw "polygon $((bar + k)),0 $w,0 $((w - k)),$h $bar,$h" \
    -fill "$edge" -draw "polygon $k,0 $((k + bar - 4)),0 $((bar - 4)),$h 0,$h" \
    "$tmp/t.png" -gravity center -geometry "+$((bar / 2))+0" -composite \
    \( +clone -background black -shadow 60x10+0+8 \) +swap -background none -layers merge +repage "$2"
}

# Stage card: big number, name and a tag on a dark skewed block.
stagecard() { # NUMBER NAME TAG OUT
  magick -background none -font "$NARROW" -fill "$ACCENT" -pointsize 230 label:"$1" -trim +repage "$tmp/n.png"
  magick -background none -font "$NARROW" -fill white -pointsize 120 label:"$2" -trim +repage "$tmp/name.png"
  magick -background none -font "$MONO" -fill "$ACCENT" -pointsize 40 label:"$3" -trim +repage "$tmp/tag.png"
  magick -background none "$tmp/name.png" -size 1x22 xc:none "$tmp/tag.png" -gravity west -append "$tmp/w.png"
  magick "$tmp/n.png" \( -size 40x1 xc:none \) "$tmp/w.png" -background none -gravity center +append "$tmp/c.png"
  local cw ch
  read -r cw ch < <(size "$tmp/c.png")
  local w=$((cw + 180)) h=$((ch + 80)) k=$(((ch + 80) * 3 / 10))
  magick -size "${w}x${h}" xc:none \
    -fill "${INK}d9" -draw "polygon $((k + 18)),0 $w,0 $((w - k)),$h 18,$h" \
    -fill "$ACCENT" -draw "polygon $k,0 $((k + 14)),0 14,$h 0,$h" \
    "$tmp/c.png" -gravity center -composite \
    \( +clone -background black -shadow 60x14+0+10 \) +swap -background none -layers merge +repage "$4"
}

echo "== gfx"
logo 1100 "$g/logo-big.png"
logo 760 "$g/logo-mid.png"

# Captions (EN): the pitch must work with the sound off.
caps=(
  "cap-timeattack:TIME-ATTACK RACING"
  "cap-crt:THROUGH A REAL CRT TUBE"
  "cap-8stages:8 STAGES · 4 WEATHERS"
  "cap-2players:2 PLAYERS · SPLIT SCREEN · LAN"
  "cap-gates:CLEAR THE GATES · STEAL SECONDS"
  "cap-clock:BEAT THE CLOCK"
  "cap-onecar:ONE CAR. ONE CLOCK. NO MERCY."
  "cap-friend:BRING A FRIEND"
  "cap-sofa:ONE SCREEN. ONE SOFA."
  "cap-lan:OR TWO PCS OVER LAN"
  "cap-loser:LOSER PICKS THE NEXT STAGE"
  "cap-traffic:DODGE THE TRAFFIC"
  "cap-jumps:TAKE THE JUMPS FLAT OUT"
  "cap-night:RACE THE NIGHT"
  "cap-storm:SURVIVE THE STORM"
  "cap-everystage:EIGHT STAGES. EVERY ONE A FIGHT."
  "cap-passwords:EVERY STAGE CLEARED = A NEW PASSWORD"
)
for c in "${caps[@]}"; do plate "${c#*:}" "$g/${c%%:*}.png" 66; done
for c in "JUMP" "TURBO" "NEAR MISS" "+TIME" "DRIFT"; do
  f=$(tr -cd 'A-Z' <<< "$c" | tr 'A-Z' 'a-z')
  plate "$c" "$tmp/s.png" 118 accent
  magick "$tmp/s.png" -background none -rotate -5 "$g/hit-$f.png"
done
plate "WISHLIST NOW ON STEAM" "$g/cta.png" 78 accent
plate "STEAM DECK READY" "$g/deck.png" 52

stages=("FOREST:MISTY WOODLAND" "NIGHT:MIDNIGHT RUN" "FOG:ZERO VISIBILITY" "SNOW:ICE UNDER THE TYRES"
  "DESERT:SAND AND HEAT" "MOTORWAY:TRUCKS ONCOMING" "MARSH:WATER AND MUD" "STORM:THUNDER AND TURBO")
for i in "${!stages[@]}"; do
  s=${stages[$i]}
  stagecard "0$((i + 1))" "${s%%:*}" "${s#*:}" "$g/stage$((i + 1)).png"
done

# VS card (opaque): accent and ink halves split by a white slash.
magick -size 1920x1080 xc:"$INK" \
  -fill "$ACCENT" -draw "polygon 0,0 1060,0 860,1080 0,1080" \
  -fill white -draw "polygon 1046,0 1086,0 886,1080 846,1080" \
  -font "$NARROW" -pointsize 260 -fill "$INK" -annotate +250+620 'P1' \
  -fill "$ACCENT" -annotate +1250+620 'P2' \
  "$tmp/vs.png"
magick -background none -font "$NARROW" -fill white -stroke "$INK" -strokewidth 10 -pointsize 330 label:'VS' -trim +repage \
  \( +clone -background black -shadow 80x18+0+12 \) +swap -background none -layers merge +repage "$tmp/vsl.png"
magick "$tmp/vs.png" "$tmp/vsl.png" -gravity center -composite "$g/vs.png"

# End card: key art darkened towards the logo side (opaque), plus the
# feature line and the platform line as layers.
magick "$raw/keyart/art0.png" -resize 1920x1080^ -gravity center -extent 1920x1080 -modulate 70 \
  \( -size 1080x1920 gradient:'#000000f0-#00000040' -rotate -90 \) -compose over -composite \
  \( -size 1920x360 gradient:'#00000000-#000000c0' \) -gravity south -compose over -composite \
  "$g/end-bg.png"
feats=("8 STAGES" "REAL CRT TUBE" "SPLIT SCREEN · LAN" "GAMEPAD")
args=()
for i in "${!feats[@]}"; do
  plate "${feats[$i]}" "$tmp/f$i.png" 38
  args+=("$tmp/f$i.png" \( -size 14x1 xc:none \))
done
magick -background none "${args[@]}" -gravity center +append -trim +repage "$g/features.png"
magick -background none -font "$MONO" -fill white -pointsize 30 label:'LINUX  ·  STEAMOS  ·  STEAM DECK' -trim +repage "$g/platforms.png"

ls "$g" | wc -l
