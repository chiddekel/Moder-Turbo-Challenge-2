#!/usr/bin/env bash
# One-command release to Steam:
#   desktop/steam/release.sh 1.2.0 [beta]
# Sets the version, builds the depot (build.sh) and uploads it with
# steamcmd to the given branch (default: beta). Players get the update
# automatically; Steam only downloads files that changed. Promote the build
# to `default` in Steamworks after testing it on a Deck.
# Needs STEAM_APPID, STEAM_DEPOTID and STEAM_USER; steamcmd asks for the
# password and Steam Guard code the first time.
set -euo pipefail
version=${1:?usage: release.sh VERSION [BRANCH]}
branch=${2:-beta}
: "${STEAM_APPID:?set STEAM_APPID}" "${STEAM_DEPOTID:?set STEAM_DEPOTID}" "${STEAM_USER:?set STEAM_USER}"
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
out="$here/../out"

(cd "$root" && npm version "$version" --no-git-tag-version --allow-same-version >/dev/null)
"$here/build.sh"

mkdir -p "$out/steampipe"
fill() { sed -e "s#@APPID@#$STEAM_APPID#g; s#@DEPOTID@#$STEAM_DEPOTID#g; s#@VERSION@#$version#g" \
  -e "s#@BRANCH@#$branch#g; s#@DEPOT_DIR@#$(realpath "$out/depot")#g; s#@OUT@#$(realpath "$out/steampipe")#g" "$1"; }
fill "$here/app_build.vdf.in" > "$out/steampipe/app_build.vdf"
fill "$here/depot_build.vdf.in" > "$out/steampipe/depot_build_$STEAM_DEPOTID.vdf"
steamcmd +login "$STEAM_USER" +run_app_build "$(realpath "$out/steampipe/app_build.vdf")" +quit
echo "Uploaded $version to branch '$branch'. Commit the version bump: git commit -am 'Release $version'"
