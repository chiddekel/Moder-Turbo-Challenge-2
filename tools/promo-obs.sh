#!/usr/bin/env bash
# The Steam store media in one go, recorded with OBS:
#   tools/promo-obs.sh [take…]
# 1. switches on OBS's WebSocket server and starts OBS when it is not running,
# 2. starts the desktop game with a CDP port when it is not running,
# 3. waits while you point an OBS capture source at the game window,
# 4. records the takes (tools/record-obs.mjs; all of them, or the ones named),
# 5. adds the title and key art stills kept from an earlier capture,
# 6. draws the motion graphics (tools/promo-graphics.sh) and cuts the four
#    spots and screenshots (tools/make-trailer.sh),
# 7. makes the store art, press kit and zip (tools/make-media-kit.sh).
# Environment (all optional):
#   RAW      takes and stills            (default /tmp/mtc-obs)
#   KIT      finished media; KIT.zip too (default ../promo/<today>/kit)
#   STILLS   folder with title/, keyart/, keyart_night/
#            (default ../promo/2026-12-18/raw)
#   OBS_PASSWORD  read from OBS's WebSocket config when unset
#   MUSIC_DIR     1.mp3 … 4.mp3 + CREDITS.txt (tools/fetch-music.mjs)
#   SKIP_RECORD=1 rebuild the media from the takes already in RAW
#   YES=1         do not wait for Enter before recording
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
promo=$(cd "$here/.." && pwd)/promo
RAW=${RAW:-/tmp/mtc-obs}
KIT=${KIT:-$promo/$(date +%F)/kit}
STILLS=${STILLS:-$promo/2026-12-18/raw}
CDP_PORT=${CDP_PORT:-9335}
OBS_PORT=${OBS_PORT:-4455}
GAME=$here/desktop/out/dev/launch.sh

say() { printf '\n== %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
up() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
wait_up() { # PORT SECONDS WHAT
  local i
  for ((i = 0; i < $2; i++)); do up "$1" && return 0; sleep 1; done
  die "$3 did not open port $1 within $2 s"
}

TAKES=(forest night fog snow desert motorway marsh storm split)
for arg in "$@"; do
  case $arg in
    -h | --help) sed -n '2,/^set -euo/{/^set/d;s/^# \{0,1\}//;p}' "$0"; exit 0 ;;
  esac
  [[ " ${TAKES[*]} " == *" $arg "* ]] || die "unknown take '$arg' (takes: ${TAKES[*]})"
done

for tool in node ffmpeg ffprobe magick zip; do
  command -v "$tool" >/dev/null || die "$tool is not installed"
done
[[ -d $here/node_modules/playwright ]] || die "run npm ci first (playwright is missing)"
mkdir -p "$RAW" "$KIT"

game_pid=
cleanup() { [[ -n $game_pid ]] && kill "$game_pid" 2>/dev/null || true; }
trap cleanup EXIT

if [[ -z ${SKIP_RECORD:-} ]]; then
  free=$(df -Pk "$RAW" | awk 'NR==2{print int($4/1048576)}')
  ((free >= 3)) || echo "warning: only ${free} GB free in $RAW; the takes need about 1-2 GB"

  say "OBS"
  if command -v obs >/dev/null; then
    obs_cmd=(obs)
    obs_conf=$HOME/.config/obs-studio
  elif flatpak info com.obsproject.Studio >/dev/null 2>&1; then
    obs_cmd=(flatpak run com.obsproject.Studio)
    obs_conf=$HOME/.var/app/com.obsproject.Studio/config/obs-studio
  else
    die "OBS Studio is not installed"
  fi
  ws_conf=$obs_conf/plugin_config/obs-websocket/config.json
  if ! up "$OBS_PORT"; then
    if pgrep -x obs >/dev/null; then
      die "OBS runs without its WebSocket server: Tools → WebSocket Server Settings → Enable, port $OBS_PORT"
    fi
    # OBS reads this at start (and writes it back on exit), so switch the
    # server on while OBS is closed.
    if [[ -f $ws_conf ]]; then
      node -e '
        const fs = require("fs"), f = process.argv[1], c = JSON.parse(fs.readFileSync(f, "utf8"))
        if (!c.server_enabled) { c.server_enabled = true; fs.writeFileSync(f, JSON.stringify(c, null, 4)); console.log("WebSocket server switched on") }
      ' "$ws_conf"
    fi
    echo "starting OBS"
    nohup "${obs_cmd[@]}" >"$RAW/obs.log" 2>&1 &
    disown
    wait_up "$OBS_PORT" 60 "OBS (WebSocket server: Tools → WebSocket Server Settings → Enable)"
  fi
  if [[ -z ${OBS_PASSWORD:-} && -f $ws_conf ]]; then
    OBS_PASSWORD=$(node -e '
      const c = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))
      if (c.auth_required) process.stdout.write(c.server_password || "")
    ' "$ws_conf")
    export OBS_PASSWORD
  fi

  say "game"
  if ! up "$CDP_PORT"; then
    [[ -x $GAME ]] || die "no desktop build at $GAME (see desktop/README.md)"
    "$GAME" --no-lan --remote-debugging-port="$CDP_PORT" >"$RAW/game.log" 2>&1 &
    game_pid=$!
    wait_up "$CDP_PORT" 60 "the game"
    sleep 3
  fi

  if [[ -z ${YES:-} ]]; then
    cat <<EOF

Before recording, in OBS:
  - Sources: a "Screen Capture (PipeWire)" or window capture on the game
    window, filling the 1920x1080 canvas (right-click → Transform → Fit).
  - Audio: Desktop Audio on, Mic/Aux muted, so only the game is heard.
  - Keep the game window in front and do not touch it while recording.
Video size, frame rate and MKV are set by the recording script.
EOF
    read -rp "Press Enter to record (Ctrl+C to stop) " _
  fi

  say "recording"
  CDP=http://127.0.0.1:$CDP_PORT OBS_URL=ws://127.0.0.1:$OBS_PORT OUT=$RAW node "$here/tools/record-obs.mjs" "$@"
  cleanup
  game_pid=
fi

say "stills"
for d in title keyart keyart_night; do
  if [[ ! -d $RAW/$d ]]; then
    [[ -d $STILLS/$d ]] || die "missing $d/: set STILLS to a folder holding title/, keyart/, keyart_night/"
    cp -a "$STILLS/$d" "$RAW/"
  fi
done
for t in "${TAKES[@]}"; do
  [[ -f $RAW/$t.mkv || -f $RAW/$t.mp4 ]] || die "take $t is missing in $RAW: record it (tools/promo-obs.sh $t)"
done

say "graphics"
"$here/tools/promo-graphics.sh" "$RAW"
say "videos"
"$here/tools/make-trailer.sh" "$RAW" "$KIT"
say "store art and press kit"
"$here/tools/make-media-kit.sh" "$RAW" "$KIT"

say "done"
for f in "$KIT"/*.mp4; do
  printf '%-18s %s s\n' "$(basename "$f")" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"
done
echo "$KIT"
echo "$KIT.zip"
