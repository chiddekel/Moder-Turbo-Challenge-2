#!/usr/bin/env bash
# Steam store media from tools/capture-media.mjs output:
#   tools/make-trailer.sh RAW_DIR OUT_DIR
# OUT_DIR/
#   trailer-30s.mp4            the main 30 s spot (1920x1080, 30 fps, H.264 + AAC)
#   stages-30s.mp4             six stages, labelled, end card
#   duel-30s.mp4               solo run, then two players split screen, end card
#   screenshots/*.jpg          1920x1080 store screenshots
# Music (optional): MUSIC_DIR/1.mp3, 2.mp3, 3.mp3 score the three spots in
# that order, the game's engine sound mixed in under it. MUSIC_AT_1..3 set
# where in each track to start (s). Use only tracks licensed for commercial
# use (e.g. CC BY) and credit them.
# Captions are plain variables below: change them for a release (e.g. from
# WISHLIST to BUY once the game is out). No Steam logos: text only.
set -euo pipefail
raw=${1:?usage: make-trailer.sh RAW_DIR OUT_DIR}
out=${2:?usage: make-trailer.sh RAW_DIR OUT_DIR}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mtc-trailer.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out/screenshots"

SANS=/usr/share/fonts/liberation-sans/LiberationSans-BoldItalic.ttf
MONO=/usr/share/fonts/liberation-mono/LiberationMono-Bold.ttf
ACCENT=0xdfff53
CALL_TO_ACTION=${CALL_TO_ACTION:-WISHLIST NOW ON STEAM}
ENC=(-c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -r 30 -movflags +faststart)
# An ffmpeg with drawtext (libfreetype); some builds (e.g. Homebrew's) lack it.
FFMPEG=${FFMPEG:-$(for f in ffmpeg /usr/bin/ffmpeg; do "$f" -hide_banner -filters 2>/dev/null | grep drawtext >/dev/null && command -v "$f" && break; done)}
[[ -n $FFMPEG ]] || { echo "need an ffmpeg with the drawtext filter (FFMPEG=...)" >&2; exit 1; }
q() { "$FFMPEG" -hide_banner -loglevel error -y "$@"; }
frames() { awk "BEGIN{printf \"%d\", $1*30}"; }

# One take's stretch as an intermediate clip: SRC START_S DURATION_S NAME
seg() {
  q -framerate 30 -start_number "$(frames "$2")" -i "$raw/$1/f%05d.jpg" -frames:v "$(frames "$3")" \
    -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p -r 30 "$tmp/$4.mp4"
}
# Caption over a time span: TEXT START END [Y] [SIZE] [FONT] [COLOUR]
caption() {
  local file="$tmp/cap$RANDOM.txt"
  printf '%s' "$1" > "$file"
  local a=$2 b=$3 y=${4:-h-190} size=${5:-58} font=${6:-$MONO} colour=${7:-$ACCENT}
  printf "drawtext=fontfile=%s:textfile=%s:fontsize=%s:fontcolor=%s:x=(w-text_w)/2:y=%s:box=1:boxcolor=0x05141fcc:boxborderw=22:enable='between(t,%s,%s)':alpha='min(1,min((t-%s)/0.25,(%s-t)/0.25))'" \
    "$font" "$file" "$size" "$colour" "$y" "$a" "$b" "$a" "$b"
}
# Game sound: the real-time pass, its leading silence (loading) cut.
q -i "$raw/audio.wav" -af "silenceremove=start_periods=1:start_threshold=-50dB" -ar 48000 -ac 2 "$tmp/sound.wav"
sound() { # START_S DURATION_S
  echo "-stream_loop -1 -ss $1 -t $2 -i $tmp/sound.wav"
}

# Sound for spot N over 30 s, game sound from GAME_S: the inputs, then the
# filter that makes [a] of input 1 (game) and, when there is a track, 2.
music() { [[ -n ${MUSIC_DIR:-} && -f $MUSIC_DIR/$1.mp3 ]]; }
inputs() { # N GAME_S
  sound "$2" 30
  if music "$1"; then
    local at="MUSIC_AT_$1"
    echo "-ss ${!at:-0} -t 30 -i $MUSIC_DIR/$1.mp3"
  fi
}
mix() { # N
  local end='afade=out:st=27.5:d=2.5'
  if music "$1"; then
    echo "[1:a]volume=0.3,afade=in:d=0.6[g];[2:a]aresample=48000,afade=in:d=0.2,$end[m];[g][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5[a]"
  else
    echo "[1:a]afade=in:d=0.6,$end,loudnorm=I=-16:TP=-1.5[a]"
  fi
}

echo "== screenshots"
n=0
for take in title forest night fog snow desert motorway storm split; do
  for png in "$raw/$take"/shot*.png; do
    [[ -f $png ]] || continue
    n=$((n + 1))
    q -i "$png" -q:v 2 "$out/screenshots/$(printf %02d $n)-$take.jpg"
  done
done

echo "== trailer"
# Title: the CRT title screen, slowly pushing in.
q -loop 1 -i "$raw/title/shot0.png" -t 3 \
  -vf "scale=3840:-1,zoompan=z='1+0.0006*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=90:s=1920x1080:fps=30" \
  -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p -r 30 "$tmp/t00.mp4"
seg forest 1 3.5 t01
seg night 2 2.5 t02
seg fog 3 2 t03
seg snow 3 2.5 t04
seg desert 3 2.5 t05
seg motorway 2 2 t06
seg storm 4 2.5 t07
seg split 6 4.5 t08
# End card: the title screen blurred, the call to action on top.
q -loop 1 -i "$raw/title/shot0.png" -t 5.5 \
  -vf "boxblur=18:2,eq=brightness=-0.25,$(caption 'MODERN TURBO CHALLENGE' 0 5.6 'h/2-150' 110 "$SANS" white),$(caption "$CALL_TO_ACTION" 0.5 5.6 'h/2+10' 64),$(caption 'CRT TUBE EMULATION · GAMEPAD · STEAM DECK · 2 PLAYERS' 1 5.6 'h/2+140' 34 "$MONO" white),fade=in:0:8" \
  -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p -r 30 "$tmp/t09.mp4"
for i in 00 01 02 03 04 05 06 07 08 09; do echo "file '$tmp/t$i.mp4'"; done > "$tmp/list.txt"
q -f concat -safe 0 -i "$tmp/list.txt" -c copy "$tmp/cut.mp4"
# Timeline: title 0-3, forest 3-6.5, night 6.5-9, fog 9-11, snow 11-13.5,
# desert 13.5-16, motorway 16-18, storm 18-20.5, split 20.5-25, end 25-30.5.
captions="$(caption 'A TIME-ATTACK RACER WITH A REAL CRT SOUL' 3.2 6.4),$(caption '8 STAGES · NIGHT · FOG · SNOW · DESERT · STORM' 6.6 15.9),$(caption 'BEAT THE CLOCK · CLEAR THE GATES' 16.1 20.4),$(caption '2 PLAYERS · SPLIT SCREEN · LAN' 20.6 24.9)"
q -i "$tmp/cut.mp4" $(inputs 1 4) \
  -filter_complex "[0:v]$captions,fade=in:0:10,fade=out:st=29.6:d=0.4[v];$(mix 1)" \
  -map "[v]" -map "[a]" -t 30 "${ENC[@]}" -c:a aac -b:a 192k "$out/trailer-30s.mp4"

# The other two spots, 30 s each, end on the same card (5.5 s).
promo() { # N NAME CAPTIONED_CLIPS... ; the clips run 24.5 s together
  local n=$1 name=$2
  shift 2
  : > "$tmp/$name.txt"
  for c in "$@" t09; do echo "file '$tmp/$c.mp4'" >> "$tmp/$name.txt"; done
  q -f concat -safe 0 -i "$tmp/$name.txt" -c copy "$tmp/$name-cut.mp4"
  q -i "$tmp/$name-cut.mp4" $(inputs "$n" "$SOUND_AT") \
    -filter_complex "[0:v]fade=in:0:10,fade=out:st=29.6:d=0.4[v];$(mix "$n")" \
    -map "[v]" -map "[a]" -t 30 "${ENC[@]}" -c:a aac -b:a 192k "$out/$name.mp4"
}
# Re-encode a clip with captions: IN OUT FILTER
captioned() {
  q -i "$tmp/$1.mp4" -vf "$3" -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p -r 30 "$tmp/$2.mp4"
}

echo "== stages-30s"
i=0
clips=()
for spec in "night 02 NIGHT" "fog 03 FOG" "snow 04 SNOW" "desert 05 DESERT" "motorway 06 MOTORWAY" "storm 08 STORM"; do
  set -- $spec
  # 4 frames short of 4.1 s keeps the six at 24.5 s with the card at 30.
  seg "$1" 1 4.0833 "st$i"
  captioned "st$i" "stc$i" "$(caption "STAGE $2 · $3" 0.2 3.9 90 52)"
  clips+=("stc$i")
  i=$((i + 1))
done
SOUND_AT=10 promo 2 stages-30s "${clips[@]}"

echo "== duel-30s"
seg forest 10 11 d0
captioned d0 d0c "$(caption 'ONE CAR · ONE CLOCK · NO MERCY' 0.4 4.5),$(caption 'TURBO · JUMPS · TRAFFIC · SKIDS' 5.5 10.6)"
seg split 4 13.5 d1
captioned d1 d1c "$(caption '2 PLAYERS · SPLIT SCREEN' 0.4 6),$(caption 'OR TWO PCS OVER LAN' 6.5 13.1)"
SOUND_AT=20 promo 3 duel-30s d0c d1c

ls -la "$out" "$out/screenshots"
