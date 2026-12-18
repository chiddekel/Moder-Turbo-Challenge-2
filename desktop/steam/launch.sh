#!/usr/bin/env bash
# Steam launch entry (Launch Options: launch.sh). Extra arguments, e.g.
# --windowed or --no-lan, are passed to the game.
here=$(cd "$(dirname "$(readlink -f "$0")")" && pwd)
export LD_LIBRARY_PATH="$here${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec "$here/modern-turbo-challenge" "$@"
