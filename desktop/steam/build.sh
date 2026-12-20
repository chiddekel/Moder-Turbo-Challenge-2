#!/usr/bin/env bash
# Build the Steam depot for SteamOS / Linux in Steam Linux Runtime 3.0
# (sniper), so the binary runs on every Steam Linux system:
#   desktop/steam/build.sh            -> desktop/out/depot/, desktop/out/*.tar.zst
# Needs podman (or docker), Node 24 and ~6 GB free disk. CEF_PATH may point
# to an unpacked CEF build matching the `cef` crate (else it is downloaded).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
desktop=$(cd "$here/.." && pwd)
root=$(cd "$desktop/.." && pwd)
image=${SNIPER_IMAGE:-registry.gitlab.steamos.cloud/steamrt/sniper/sdk:latest}
engine=$(command -v podman || command -v docker)
# Podman's --pull=newer has no Docker equivalent; Docker gets "always".
pull=--pull=newer
[[ $(basename "$engine") == docker ]] && pull=--pull=always
version=$(node -p "require('$root/package.json').version")

# One version for everything: package.json -> Cargo, depot, archive name.
# Cargo.lock records the workspace members' version too (else --locked fails).
sed -i "0,/^version = \".*\"/s//version = \"$version\"/" "$desktop/Cargo.toml"
sed -i -E "/^name = \"(modern-turbo-challenge|turbo-lan|turbo-sim)\"\$/{n;s/^version = \".*\"/version = \"$version\"/}" "$desktop/Cargo.lock"
echo "== Modern Turbo Challenge $version"

echo "== game (Vite build)"
(cd "$root" && npm ci --no-audit --no-fund && npm test && npm run build)
# Licence texts of the linked Rust crates, refreshed from Cargo.lock.
(cd "$root" && python3 tools/rust-notices.py)
# The sim parity test replays traces of the JS simulation; the container
# holds only desktop/ (and no Node), so record them here.
mkdir -p "$desktop/out"
(cd "$root" && node tools/race-golden.mjs) > "$desktop/out/race-golden.json"

echo "== desktop app in $image"
mkdir -p "$desktop/out/cache/cargo" "$desktop/out/cache/rustup"
cef_mount=()
[[ -n ${CEF_PATH:-} ]] && cef_mount=(-v "$CEF_PATH:/cef:ro" -e CEF_PATH=/cef)
"$engine" run --rm "$pull" \
  -v "$desktop:/src" -w /src \
  -v "$desktop/out/cache/cargo:/root/.cargo" -v "$desktop/out/cache/rustup:/root/.rustup" \
  "${cef_mount[@]}" -e CARGO_TARGET_DIR=/src/out/target-sniper \
  -e MTC_RACE_GOLDEN=/src/out/race-golden.json \
  "$image" bash -euc '
    command -v cargo >/dev/null || curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
    . /root/.cargo/env
    cargo test --release --workspace --locked
    cargo build --release -p modern-turbo-challenge --locked
    # Where cef-dll-sys unpacked CEF when CEF_PATH was not given.
    dirname "$(find "${CEF_PATH:-/src/out/target-sniper/release/build}" -name libcef.so | head -1)" > /src/out/cef-dir
  '
cef_dir=$(sed "s#^/src#$desktop#; s#^/cef#${CEF_PATH:-/cef}#" "$desktop/out/cef-dir")

echo "== depot"
"$here/stage.sh" "$desktop/out/target-sniper/release/modern-turbo-challenge" "$cef_dir" "$root/dist" "$desktop/out/depot"
archive="$desktop/out/ModernTurboChallenge-$version-linux-x86_64.tar.zst"
tar -C "$desktop/out" --transform "s#^depot#ModernTurboChallenge-$version#" -I 'zstd -19 -T0' -cf "$archive" depot
echo "== done: \"$desktop/out/depot\"  ($(du -sh "$desktop/out/depot" | cut -f1)),  \"$archive\""
