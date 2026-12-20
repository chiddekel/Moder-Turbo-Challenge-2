#!/usr/bin/env bash
# Steam store videos from the recorded takes:
#   tools/make-trailer.sh RAW_DIR OUT_DIR
# A take in RAW_DIR is either tools/record-obs.mjs's OBS recording, NAME.mkv
# (picture and game sound in step; NAME.start holds where the take begins)
# plus NAME/shot*.png, or tools/capture-media.mjs's frames, NAME/f%05d.jpg,
# whose sound comes from the separate real-time pass audio.wav.
# RAW_DIR/gfx/ holds tools/promo-graphics.sh's layers (made here if absent).
# OUT_DIR/
#   trailer-30s.mp4   hero spot: power-on, eight-stage montage, end card
#   stages-30s.mp4    the eight stages, one card each
#   duel-30s.mp4      solo hook, VS, split screen and LAN
#   rush-30s.mp4      turbo, gates, drifts, night and storm, cut tight
#   screenshots/*.jpg 1920x1080 store screenshots
# Each spot is at most 30 s, 1920x1080, 30 fps, H.264 + AAC, and sells with
# the sound off (the store autoplays muted): captions carry the pitch.
# Music (optional): MUSIC_DIR/1.mp3 … 4.mp3 score the four spots in that
# order (tools/fetch-music.mjs), the game sound mixed in under it; MUSIC_AT_N
# is where the spot's track starts (s), BEAT_N its beat (s), and cuts land on
# the beat. Use only tracks licensed for commercial use and credit them.
set -euo pipefail
raw=${1:?usage: make-trailer.sh RAW_DIR OUT_DIR}
out=${2:?usage: make-trailer.sh RAW_DIR OUT_DIR}
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mtc-trailer.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out/screenshots"
gfx=$raw/gfx
[[ -f $gfx/end-bg.png ]] || "$here/promo-graphics.sh" "$raw"

# Where each track starts and its beat, for the tracks tools/fetch-music.mjs
# picks today: each track's drop lands on the spot's first big cut.
# Override for other music.
MUSIC_AT_1=${MUSIC_AT_1:-76.08} BEAT_1=${BEAT_1:-0.4878}
MUSIC_AT_2=${MUSIC_AT_2:-53.16} BEAT_2=${BEAT_2:-0.4178}
MUSIC_AT_3=${MUSIC_AT_3:-121.59} BEAT_3=${BEAT_3:-0.3482}
MUSIC_AT_4=${MUSIC_AT_4:-26.42} BEAT_4=${BEAT_4:-0.5343}

ENC=(-c:v libx264 -preset slow -crf 16 -maxrate 16M -bufsize 32M -pix_fmt yuv420p -r 30 -movflags +faststart)
q() { ffmpeg -hide_banner -loglevel error -y "$@"; }
calc() { awk "BEGIN{printf \"%.4f\", $1}"; }
frames() { awk "BEGIN{printf \"%d\", $1*30}"; }
# Length of a clip's picture, in whole frames (the joins count on it).
dur() { calc "$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$1") / 30"; }
# A length rounded to whole frames.
whole() { calc "int($1 * 30 + 0.5) / 30"; }

# Intermediate clips: 1920x1080 30 fps, stereo PCM (silence when there is
# no sound), so every join below takes like with like.
INTER=(-c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p -r 30 -c:a pcm_s16le -ar 48000 -ac 2)
SILENCE=(-f lavfi -i anullsrc=r=48000:cl=stereo)
video() { local f; for f in "$raw/$1.mkv" "$raw/$1.mp4"; do [[ -f $f ]] && { echo "$f"; return; }; done; return 0; }
start() { if [[ -f $raw/$1.start ]]; then cat "$raw/$1.start"; else echo 0; fi; }
clip_sound=$([[ -n $(video forest) ]] && echo 1 || true)
[[ -n $clip_sound ]] ||
  q -i "$raw/audio.wav" -af "silenceremove=start_periods=1:start_threshold=-50dB" -ar 48000 -ac 2 "$tmp/sound.wav"
sounds=0

# One take's stretch: SRC START_S DURATION_S NAME
seg() {
  local v
  set -- "$1" "$2" "$(whole "$3")" "$4"
  v=$(video "$1")
  if [[ -n $v ]]; then
    q -ss "$(calc "$(start "$1") + $2")" -t "$3" -i "$v" -map 0:v:0 -map 0:a:0 \
      -vf "fps=30,scale=1920:1080:flags=lanczos,setsar=1" \
      -af "aresample=48000,afade=in:d=0.03,afade=out:st=$(calc "$3 - 0.03"):d=0.03" \
      "${INTER[@]}" -t "$3" "$tmp/$4.mkv"
  else
    # Frame takes: the real-time sound pass under them, a new stretch each.
    sounds=$((sounds + 7))
    q -framerate 30 -start_number "$(frames "$2")" -i "$raw/$1/f%05d.jpg" \
      -stream_loop -1 -ss "$sounds" -i "$tmp/sound.wav" \
      -map 0:v -map 1:a -frames:v "$(frames "$3")" -t "$3" "${INTER[@]}" "$tmp/$4.mkv"
  fi
}
# A still as a clip: IMAGE DURATION_S NAME
still() {
  set -- "$1" "$(whole "$2")" "$3"
  q -loop 1 -framerate 30 -i "$1" "${SILENCE[@]}" -map 0:v -map 1:a -t "$2" \
    -vf "scale=1920:1080,setsar=1" "${INTER[@]}" "$tmp/$3.mkv"
}

# Graphics over a clip: IN OUT SPEC...
#   NAME T0 T1 POS   layer gfx/NAME.png from T0 to T1 (clip time), POS:
#                    low   lower third, slides in from the left
#                    top   top left (stage cards), slides in from the left
#                    hit   centre, drops in (labels on the action)
#                    logo  left, drops in (end card)
#                    cta|feat|plat   end card rows, slide or fade in
#   punch T0         0.45 s zoom kick
#   flash T0         white flash
#   poweron          CRT power-on: a line opening to the picture
deco() {
  local in=$1 outn=$2
  shift 2
  local d n=1 pre="" chain="" inputs=() last="[b]"
  d=$(dur "$tmp/$in.mkv")
  local punches=""
  for s in "$@"; do
    set -- $s
    case $1 in
      punch) punches+="+0.14*between(in/30,$2,$2+0.45)*(1-(in/30-$2)/0.45)" ;;
      flash) pre+=",eq=brightness='0.85*gte(t,$2)*max(0,1-(t-$2)/0.2)':eval=frame" ;;
      poweron)
        # Two black halves part from a bright line; the picture flares up.
        local open="(1-max(0,1-pow(t/0.32,2)))"
        pre+=",eq=brightness='0.6*max(0,1-t/0.5)':eval=frame"
        inputs+=(-f lavfi -t "$d" -i "color=black:s=1920x540:r=30" -f lavfi -t "$d" -i "color=black:s=1920x540:r=30")
        chain+=";${last}[$n:v]overlay=x=0:y='-540*$open':enable='lt(t,0.4)'[p$n]"
        chain+=";[p$n][$((n + 1)):v]overlay=x=0:y='540+540*$open':enable='lt(t,0.4)',drawbox=x=0:y=537:w=iw:h=6:color=white:t=fill:enable='lt(t,0.12)'[l$n]"
        last="[l$n]"
        n=$((n + 2)) ;;
      *)
        local name=$1 t0=$2 t1=$3 pos=$4 x y
        inputs+=(-loop 1 -framerate 30 -t "$d" -i "$gfx/$name.png")
        local ease="pow(max(0,1-(t-$t0)/0.32),3)"
        case $pos in
          low) x="110-(110+w+60)*$ease" y="H-h-120" ;;
          top) x="80-(80+w+60)*$ease" y="80" ;;
          hit) x="(W-w)/2" y="H*0.30-260*pow(max(0,1-(t-$t0)/0.2),3)" ;;
          logo) x="120" y="(H-h)/2-140-300*pow(max(0,1-(t-$t0)/0.22),3)" ;;
          cta) x="130-(130+w+60)*$ease" y="(H-h)/2+150" ;;
          feat) x="130" y="H-h-120" ;;
          plat) x="W-w-60" y="H-h-44" ;;
        esac
        chain+=";[$n:v]format=rgba,fade=in:st=$t0:d=0.12:alpha=1,fade=out:st=$(calc "$t1 - 0.18"):d=0.18:alpha=1[o$n]"
        chain+=";${last}[o$n]overlay=x='$x':y='$y':enable='between(t,$t0,$t1)':eof_action=pass[l$n]"
        last="[l$n]"
        n=$((n + 1)) ;;
    esac
  done
  local zoom="null"
  [[ -n $punches ]] && zoom="zoompan=z='1$punches':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1920x1080:fps=30"
  q -i "$tmp/$in.mkv" "${inputs[@]}" \
    -filter_complex "[0:v]$zoom$pre[b]$chain;${last}null[v]" \
    -map "[v]" -map 0:a -t "$d" "${INTER[@]}" "$tmp/$outn.mkv"
}

# Clips joined by transitions: OUT CLIP [TRANSITION CLIP]...
#   TRANSITION: cut (spliced), or an xfade name and length, e.g. wipeleft:0.25
join() {
  local outn=$1
  shift
  # Runs of hard cuts are spliced end to end first (xfade drops clips when
  # its fade is a single frame); the transitions then join the runs.
  local runs=() run=("$1") r=0
  shift
  splice() {
    if ((${#run[@]} == 1)); then runs+=("${run[0]}"); return; fi
    local list=$tmp/$outn-run$r.txt name=$outn-run$r
    : > "$list"
    for c in "${run[@]}"; do echo "file '$tmp/$c.mkv'" >> "$list"; done
    q -f concat -safe 0 -i "$list" -c copy "$tmp/$name.mkv"
    runs+=("$name")
    r=$((r + 1))
  }
  local rest=()
  while (($#)); do
    if [[ $1 == cut ]]; then run+=("$2"); else splice; rest+=("$1"); run=("$2"); fi
    shift 2
  done
  splice
  if ((${#runs[@]} == 1)); then cp "$tmp/${runs[0]}.mkv" "$tmp/$outn.mkv"; return; fi
  set -- "${runs[0]}"
  for k in "${!rest[@]}"; do set -- "$@" "${rest[$k]}" "${runs[$((k + 1))]}"; done
  local inputs=() v="" a="" prev_v="[0:v]" prev_a="[0:a]" off=0 i=0 total
  inputs+=(-i "$tmp/$1.mkv")
  total=$(dur "$tmp/$1.mkv")
  shift
  while (($#)); do
    local tr=$1 c=$2 kind len
    shift 2
    i=$((i + 1))
    inputs+=(-i "$tmp/$c.mkv")
    kind=${tr%%:*} len=${tr#*:}
    off=$(calc "$total - $len")
    v+="${prev_v}[$i:v]xfade=transition=$kind:duration=$len:offset=$off[v$i];"
    a+="${prev_a}[$i:a]acrossfade=d=$len:c1=tri:c2=tri[a$i];"
    prev_v="[v$i]" prev_a="[a$i]"
    total=$(calc "$off + $(dur "$tmp/$c.mkv")")
  done
  q "${inputs[@]}" -filter_complex "${v}${a}${prev_v}null[v];${prev_a}anull[a]" \
    -map "[v]" -map "[a]" "${INTER[@]}" "$tmp/$outn.mkv"
}

# The end card: key art, the logo slams in, the call to action and the
# feature row follow. DURATION_S NAME
endcard() {
  still "$gfx/end-bg.png" "$1" "$2-bg"
  deco "$2-bg" "$2" "flash 0.22" "punch 0.22" "logo-big 0.0 $1 logo" "cta 0.55 $1 cta" \
    "features 1.0 $1 feat" "platforms 1.3 $1 plat"
}

# Spot N: the joined cut, the music from MUSIC_AT_N, game sound under it.
spot() { # N CUT NAME
  local n=$1 d fadeat music_in=() mix
  d=$(calc "($(dur "$tmp/$2.mkv") < 30) ? $(dur "$tmp/$2.mkv") : 30")
  fadeat=$(calc "$d - 0.4")
  if [[ -n ${MUSIC_DIR:-} && -f $MUSIC_DIR/$n.mp3 ]]; then
    local at="MUSIC_AT_$n"
    music_in=(-ss "${!at}" -t "$d" -i "$MUSIC_DIR/$n.mp3")
    mix="[0:a]volume=0.35[g];[1:a]aresample=48000,afade=in:d=0.05,afade=out:st=$(calc "$d - 2"):d=2[m];[g][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5[a]"
  else
    mix="[0:a]afade=out:st=$(calc "$d - 2"):d=2,loudnorm=I=-16:TP=-1.5[a]"
  fi
  q -i "$tmp/$2.mkv" "${music_in[@]}" \
    -filter_complex "[0:v]fade=out:st=$fadeat:d=0.4[v];$mix" \
    -map "[v]" -map "[a]" -t "$d" "${ENC[@]}" -c:a aac -b:a 192k "$out/$3.mp4"
  echo "$3: $d s"
}

echo "== screenshots"
rm -f "$out/screenshots/"*.jpg
n=0
for take in title forest night fog snow desert motorway marsh storm split; do
  for png in "$raw/$take"/shot*.png; do
    [[ -f $png ]] || continue
    n=$((n + 1))
    q -i "$png" -q:v 2 "$out/screenshots/$(printf %02d $n)-$take.jpg"
  done
done

# Beats to seconds for the spot being built.
B=1
b() { calc "$1 * $B"; }

echo "== trailer-30s"
B=$BEAT_1
seg forest 1 "$(b 8)" h0
deco h0 h0d poweron "cap-timeattack 0.6 $(b 8) low"
i=1
for s in "night 4" "fog 4" "snow 4" "desert 3" "motorway 4" "marsh 4" "storm 11.6" "forest 13.2"; do
  set -- $s
  seg "$1" "$2" "$(b 2)" "hm$i"
  i=$((i + 1))
done
join hm hm1 cut hm2 cut hm3 cut hm4 cut hm5 cut hm6 cut hm7 cut hm8
deco hm hmd "flash 0" "cap-8stages 0.15 $(b 15.6) low"
seg motorway 8 "$(b 6)" h2
deco h2 h2d "cap-gates 0.2 $(b 6) low" "hit-time $(calc "1.62 - 0.1") $(calc "1.62 + 1.0") hit" "punch 1.62"
seg storm 10.6 "$(b 6)" h3
deco h3 h3d "cap-crt 0.2 $(b 6) low" "hit-turbo 1.47 2.6 hit" "punch 1.47"
seg split 3 "$(b 12)" h4
deco h4 h4d "cap-2players 0.2 $(b 6) low" "cap-lan $(b 6.2) $(b 12) low"
endcard 6.4 hend
join hero h0d cut hmd cut h2d cut h3d cut h4d pixelize:0.4 hend
spot 1 hero trailer-30s

echo "== stages-30s"
B=$BEAT_2
seg forest 2 "$(b 5)" s0
deco s0 s0d poweron "cap-everystage 0.5 $(b 5) low"
clips=(s0d)
i=1
for s in "forest 18" "night 5" "fog 4" "snow 4" "desert 3" "motorway 4" "marsh 4" "storm 11"; do
  set -- $s
  seg "$1" "$2" "$(b 7)" "st$i"
  deco "st$i" "st${i}d" "stage$i 0.25 $(b 6.6) top"
  clips+=(wipeleft:0.25 "st${i}d")
  i=$((i + 1))
done
endcard 5.4 send
clips+=(pixelize:0.4 send)
join stages "${clips[@]}"
spot 2 stages stages-30s

echo "== duel-30s"
B=$BEAT_3
seg forest 9 "$(b 12)" d0
deco d0 d0d poweron "cap-onecar 0.4 $(b 12) low"
still "$gfx/vs.png" "$(b 4)" d1
deco d1 d1d "punch 0.05" "flash 0"
seg split 2 "$(b 20)" d2
deco d2 d2d "cap-friend 0.2 $(b 9.5) low" "cap-sofa $(b 10) $(b 20) low"
seg split 14.5 "$(b 18)" d3
deco d3 d3d "cap-lan 0.2 $(b 9) low" "cap-loser $(b 9.5) $(b 18) low" "hit-time 5.53 6.2 hit" "punch 5.63"
endcard 6 dend
join duel d0d cut d1d fadewhite:0.15 d2d slideleft:0.3 d3d pixelize:0.4 dend
spot 3 duel duel-30s

echo "== rush-30s"
B=$BEAT_4
seg storm 2 "$(b 6)" r0
deco r0 r0d poweron "cap-storm 0.4 $(b 6) low"
seg storm 11.0 "$(b 4)" r1
deco r1 r1d "hit-turbo 0.97 2.1 hit" "punch 1.07" "flash 1.07"
seg forest 12.6 "$(b 4)" r2
deco r2 r2d "hit-drift 0.9 2.1 hit" "punch 1.0"
seg motorway 1.5 "$(b 6)" r3
deco r3 r3d "cap-traffic 0.2 $(b 6) low"
seg marsh 11.1 "$(b 4)" r4
deco r4 r4d "hit-time 1.02 2.1 hit" "punch 1.12"
seg night 6 "$(b 6)" r5
deco r5 r5d "cap-night 0.2 $(b 6) low"
seg storm 14.3 "$(b 4)" r6
deco r6 r6d "hit-turbo 1.0 2.1 hit" "punch 1.1" "flash 1.1"
seg storm 16.0 "$(b 4)" r7
deco r7 r7d "cap-clock 0.2 $(b 4) low" "hit-time 0.83 2.0 hit" "punch 0.93"
endcard 6 rend
join rush r0d cut r1d cut r2d cut r3d cut r4d cut r5d cut r6d cut r7d pixelize:0.4 rend
spot 4 rush rush-30s

ls -la "$out"
