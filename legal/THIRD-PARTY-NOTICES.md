# Modern Turbo Challenge — Third-Party Notices

Draft, version 0.2 (2026-12-20). Updated for the Steam desktop edition only: the web and offline editions, the QR Code Generator and the in-game MP3 music were removed; the licence files listed here are shipped in `licenses/` (Rust crates: `RUST-CRATES-LICENSES.txt`, CEF: `CEF-LICENSE.txt`). **Not reviewed by a lawyer.** Items marked `[TO FILL: ...]` must be completed before publication. See `legal/OPEN-QUESTIONS.md`.

This file lists the components that ship with Modern Turbo Challenge (the "Game") in its three editions:

- **Web edition**: the Vite build in `dist/`, served from a website.
- **Offline edition**: one HTML file, `play/ModernTurboChallenge.html`, built by `tools/portable.mjs`.
- **Desktop edition (Steam, Linux/SteamOS)**: the Rust program `modern-turbo-challenge` with the Chromium Embedded Framework (CEF) and the web build in `game/`, packaged by `desktop/steam/stage.sh`.

Each component stays under its own licence. Nothing in the Game's EULA limits the rights these licences give you.

**Source code and attribution.** The complete corresponding source code of each edition, including the source of LGPL components inside CEF/Chromium, is available on request under the written offer in section 17 of the EULA. Every copyright notice and author credit listed here must be kept when the Game or a part of it is copied, modified or redistributed, including in mods.

---

## 1. The Game itself

| Item | Licence | Copyright notice (as written) | Licence file |
|---|---|---|---|
| Game source code (JavaScript, GLSL, CSS, HTML), Rust crates `modern-turbo-challenge`, `turbo-lan`, `turbo-sim` (v1.0.0), procedural generators and Blender scripts in `art/` and `tools/` | MIT | `Copyright (c) 2026 Leonxlnx and Strada contributors` | `LICENSE` (shipped as `licenses/LICENSE.txt` in the desktop edition) |
| Original game assets: 3D models, surfaces, in-game music, gallery photographs, wordmark (see sections 5–7) | MIT, according to `README.md` ("The game code, original assets, procedural generators and Blender scenes are released under the MIT license") | same as above | `LICENSE` |

Sources: `LICENSE`, `README.md` (section "License"), `desktop/Cargo.toml` (`license = "MIT"`).

---

## 2. JavaScript libraries bundled in the game

These are the `dependencies` in `package.json`. They are bundled into `dist/assets/*.js`, into `play/ModernTurboChallenge.html` and into `game/` in the desktop edition. Development tools (`devDependencies`: vite, playwright, prettier, linkedom, ws) are not shipped.

| Component | Version | Licence | Copyright notice | Source / licence file |
|---|---|---|---|---|
| three.js | 0.180.0 | MIT | `Copyright © 2010-2025 three.js authors` | https://threejs.org/ · `node_modules/three/LICENSE` · shipped as `THREE-LICENSE.txt` |
| crt-beans (CRT2 screen: shaders and presets, unmodified) | commit 46fb2eb | MIT | `Copyright (c) 2024 Andrew Duffey` | https://github.com/aduffey/crt-beans · `src/turbo/crt-beans/LICENSE` · shipped as `CRT-BEANS-LICENSE.txt` |
| Blue noise texture (in crt-beans) | — | CC0 1.0 | none required | https://github.com/Calinou/free-blue-noise-textures |

Only the core `three` package is imported (`src/**`: 83 imports of `'three'`, no `three/addons` or `three/examples`).

Where the notices appear: the offline edition embeds both licence texts in an HTML comment (`tools/portable.mjs`, line 15 and 36). The desktop edition copies them to `licenses/`. The web build in `dist/` does not currently contain them (see `OPEN-QUESTIONS.md`).

---

## 3. Rust crates in the desktop program

The list comes from `desktop/Cargo.lock` and the crates' own `Cargo.toml` files in `~/.cargo/registry/src/`, read with `cargo tree --offline -e normal` and `cargo metadata --offline` (no network). It includes every crate on a normal (non-build, non-dev) dependency path of the desktop binary on Linux x86-64.

- "linked" = compiled into the `modern-turbo-challenge` binary.
- "compile-time only" = procedural macro; it runs during compilation and is not in the binary. It is listed for completeness.
- Where a crate offers a choice ("MIT OR Apache-2.0"), the Game uses it under **the MIT licence** unless noted. `[TO FILL: confirm this election with counsel]`
- Copyright notices: most crates do not state a copyright line. The "Authors" column repeats the `authors` field of each crate's `Cargo.toml` (email addresses removed). Where there is no such field, the copyright holders are the contributors named in the repository.

**No GPL, LGPL or MPL crate is linked into the binary.** The full `Cargo.lock` (199 packages, including build-time and other-platform crates) contains one crate with an LGPL option, `r-efi` 7.2.0 (`MIT OR Apache-2.0 OR LGPL-2.1-or-later`). It is a UEFI-target crate, it is not on the Linux binary's dependency path, and it is in any case available under MIT. Other crates in `Cargo.lock` that do not appear below (for example `ring`, `bzip2`, TLS and HTTP client crates) are used only by the `cef` build helper to fetch CEF during the build. They are not shipped.

### Licence texts that apply to the crates

- MIT licence: https://opensource.org/license/mit
- Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0 (with the LLVM exception where stated: https://spdx.org/licenses/LLVM-exception.html)
- Unicode License v3 (`Unicode-3.0`): https://www.unicode.org/license.txt
- The Unlicense: https://unlicense.org/

`[TO FILL: ship the full text of each licence and each crate's copyright notices in licenses/ of the desktop edition, e.g. generated with cargo-about; stage.sh does not do this yet.]`

### Crate list (103 crates)

| Crate | Version | Licence (SPDX) | Authors (from Cargo.toml) | Repository | Status |
|---|---|---|---|---|---|
| anstream | 1.0.1 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-cli/anstyle.git | linked |
| anstyle | 1.0.15 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-cli/anstyle.git | linked |
| anstyle-parse | 1.0.1 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-cli/anstyle.git | linked |
| anstyle-query | 1.1.6 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-cli/anstyle.git | linked |
| anyhow | 1.0.105 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/anyhow | linked |
| ascii | 1.1.0 | `Apache-2.0 OR MIT` | Thomas Bahn ; Torbjørn Birch Moltu ; Simon Sapin | https://github.com/tomprogrammer/rust-ascii | linked |
| bitflags | 2.13.2 | `MIT OR Apache-2.0` | The Rust Project Developers | https://github.com/bitflags/bitflags | linked |
| block-buffer | 0.12.2 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/utils | linked |
| bytes | 1.12.2 | `MIT` | Carl Lerche ; Sean McArthur | https://github.com/tokio-rs/bytes | linked |
| camino | 1.2.6 | `MIT OR Apache-2.0` | Without Boats ; Ashley Williams ; Steve Klabnik ; Rain | https://github.com/camino-rs/camino | linked |
| cargo_metadata | 0.23.1 | `MIT` | Oliver Schneider | https://github.com/oli-obk/cargo_metadata | linked |
| cargo-platform | 0.3.3 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/cargo | linked |
| cef | 151.1.0+151.3.12 | `Apache-2.0 OR MIT` | Wu Yu Wei ; Bill Avery ; csmoe | https://github.com/tauri-apps/cef-rs | linked |
| cef-dll-sys | 151.1.0+151.3.12 | `Apache-2.0 OR MIT` | Wu Yu Wei ; Bill Avery ; csmoe | https://github.com/tauri-apps/cef-rs | linked |
| cfg-if | 1.0.5 | `MIT OR Apache-2.0` | Alex Crichton | https://github.com/rust-lang/cfg-if | linked |
| chacha20 | 0.10.2 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/stream-ciphers | linked |
| chunked_transfer | 1.5.0 | `MIT OR Apache-2.0` | Corey Farwell | https://github.com/frewsxcv/rust-chunked-transfer | linked |
| clap | 4.6.10 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/clap-rs/clap | linked |
| clap_builder | 4.6.10 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/clap-rs/clap | linked |
| clap_derive | 4.6.9 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/clap-rs/clap | compile-time only (proc-macro) |
| clap_lex | 1.1.2 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/clap-rs/clap | linked |
| colorchoice | 1.0.6 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-cli/anstyle.git | linked |
| const-oid | 0.10.3 | `Apache-2.0 OR MIT` | RustCrypto Developers | https://github.com/RustCrypto/formats | linked |
| cpufeatures | 0.3.2 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/utils | linked |
| crypto-common | 0.2.2 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/traits | linked |
| data-encoding | 2.11.1 | `MIT` | (no authors field; see repository) | https://github.com/ia0/data-encoding | linked |
| digest | 0.11.3 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/traits | linked |
| displaydoc | 0.2.7 | `MIT OR Apache-2.0` | Jane Lusby | https://github.com/yaahc/displaydoc | compile-time only (proc-macro) |
| form_urlencoded | 1.2.3 | `MIT OR Apache-2.0` | The rust-url developers | https://github.com/servo/rust-url | linked |
| futures-core | 0.3.34 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/futures-rs | linked |
| futures-sink | 0.3.34 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/futures-rs | linked |
| futures-task | 0.3.34 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/futures-rs | linked |
| futures-util | 0.3.34 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/futures-rs | linked |
| gethostname | 1.1.0 | `Apache-2.0` | Sebastian Wiesner | https://codeberg.org/swsnr/gethostname.rs.git | linked |
| getrandom | 0.4.4 | `MIT OR Apache-2.0` | The Rand Project Developers | https://github.com/rust-random/getrandom | linked |
| heck | 0.5.0 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/withoutboats/heck | linked |
| http | 1.6.0 | `MIT OR Apache-2.0` | Alex Crichton ; Carl Lerche ; Sean McArthur | https://github.com/hyperium/http | linked |
| httparse | 1.10.1 | `MIT OR Apache-2.0` | Sean McArthur | https://github.com/seanmonstar/httparse | linked |
| httpdate | 1.0.4 | `MIT OR Apache-2.0` | Pyfisch | https://github.com/pyfisch/httpdate | linked |
| hybrid-array | 0.4.16 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/hybrid-array | linked |
| icu_collections | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_locale_core | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_normalizer | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_normalizer_data | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_properties | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_properties_data | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| icu_provider | 2.4.0 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| idna | 1.1.0 | `MIT OR Apache-2.0` | The rust-url developers | https://github.com/servo/rust-url/ | linked |
| idna_adapter | 1.2.2 | `Apache-2.0 OR MIT` | The rust-url developers | https://github.com/hsivonen/idna_adapter | linked |
| is_terminal_polyfill | 1.70.2 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/polyfill-rs/is_terminal_polyfill | linked |
| itoa | 1.0.19 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/itoa | linked |
| libc | 0.2.191 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/rust-lang/libc | linked |
| linux-raw-sys | 0.12.1 | `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` | Dan Gohman | https://github.com/sunfishcode/linux-raw-sys | linked |
| litemap | 0.8.3 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| log | 0.4.35 | `MIT OR Apache-2.0` | The Rust Project Developers | https://github.com/rust-lang/log | linked |
| memchr | 2.8.4 | `Unlicense OR MIT` | Andrew Gallant ; bluss | https://github.com/BurntSushi/memchr | linked |
| mio | 1.2.6 | `MIT` | Carl Lerche ; Thomas de Zeeuw ; Tokio Contributors | https://github.com/tokio-rs/mio | linked |
| percent-encoding | 2.3.2 | `MIT OR Apache-2.0` | The rust-url developers | https://github.com/servo/rust-url/ | linked |
| pin-project-lite | 0.2.19 | `Apache-2.0 OR MIT` | (no authors field; see repository) | https://github.com/taiki-e/pin-project-lite | linked |
| potential_utf | 0.1.6 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| proc-macro2 | 1.0.107 | `MIT OR Apache-2.0` | David Tolnay ; Alex Crichton | https://github.com/dtolnay/proc-macro2 | linked |
| quote | 1.0.47 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/quote | linked |
| rand | 0.10.5 | `MIT OR Apache-2.0` | The Rand Project Developers; The Rust Project Developers | https://github.com/rust-random/rand | linked |
| rand_core | 0.10.1 | `MIT OR Apache-2.0` | The Rand Project Developers | https://github.com/rust-random/rand_core | linked |
| rustix | 1.1.6 | `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` | Dan Gohman ; Jakub Konka | https://github.com/bytecodealliance/rustix | linked |
| semver | 1.0.28 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/semver | linked |
| serde | 1.0.230 | `MIT OR Apache-2.0` | Erick Tryzelaar ; David Tolnay | https://github.com/serde-rs/serde | linked |
| serde_core | 1.0.230 | `MIT OR Apache-2.0` | Erick Tryzelaar ; David Tolnay | https://github.com/serde-rs/serde | linked |
| serde_derive | 1.0.230 | `MIT OR Apache-2.0` | Erick Tryzelaar ; David Tolnay | https://github.com/serde-rs/serde | compile-time only (proc-macro) |
| serde_json | 1.0.157 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/serde-rs/json | linked |
| sha1 | 0.11.0 | `MIT OR Apache-2.0` | RustCrypto Developers | https://github.com/RustCrypto/hashes | linked |
| slab | 0.4.12 | `MIT` | Carl Lerche | https://github.com/tokio-rs/slab | linked |
| smallvec | 1.16.6 | `MIT OR Apache-2.0` | The Servo Project Developers | https://github.com/smallvec/smallvec | linked |
| socket2 | 0.6.7 | `MIT OR Apache-2.0` | Alex Crichton ; Thomas de Zeeuw | https://github.com/rust-lang/socket2 | linked |
| stable_deref_trait | 1.2.1 | `MIT OR Apache-2.0` | Robert Grosse | https://github.com/storyyeller/stable_deref_trait | linked |
| strsim | 0.11.1 | `MIT` | Danny Guo ; maxbachmann | https://github.com/rapidfuzz/strsim-rs | linked |
| syn | 3.0.10 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/syn | linked |
| synstructure | 0.14.0 | `MIT` | Nika Layzell | https://github.com/mystor/synstructure | linked |
| thiserror | 2.0.21 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/thiserror | linked |
| thiserror-impl | 2.0.21 | `MIT OR Apache-2.0` | David Tolnay | https://github.com/dtolnay/thiserror | compile-time only (proc-macro) |
| tiny_http | 0.12.0 | `MIT OR Apache-2.0` | pierre.krieger1708@gmail.com; Corey Farwell | https://github.com/tiny-http/tiny-http | linked |
| tinystr | 0.8.5 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| tokio | 1.54.2 | `MIT` | Tokio Contributors | https://github.com/tokio-rs/tokio | linked |
| tokio-macros | 2.7.2 | `MIT` | Tokio Contributors | https://github.com/tokio-rs/tokio | compile-time only (proc-macro) |
| tokio-tungstenite | 0.30.0 | `MIT` | Daniel Abramov ; Alexey Galakhov | https://github.com/snapview/tokio-tungstenite | linked |
| tungstenite | 0.30.0 | `MIT OR Apache-2.0` | Alexey Galakhov; Daniel Abramov | https://github.com/snapview/tungstenite-rs | linked |
| typenum | 1.20.1 | `MIT OR Apache-2.0` | (no authors field; see repository) | https://github.com/paholg/typenum | linked |
| unicode-ident | 1.0.27 | `(MIT OR Apache-2.0) AND Unicode-3.0` | David Tolnay | https://github.com/dtolnay/unicode-ident | linked |
| url | 2.5.9 | `MIT OR Apache-2.0` | The rust-url developers | https://github.com/servo/rust-url | linked |
| utf_types | 1.0.0 | `Apache-2.0 OR MIT` | Henri Sivonen | https://github.com/hsivonen/utf_types | linked |
| utf8_iter | 1.1.0 | `Apache-2.0 OR MIT` | Henri Sivonen | https://github.com/hsivonen/utf8_iter | linked |
| utf8parse | 0.2.2 | `Apache-2.0 OR MIT` | Joe Wilm ; Christian Duerr | https://github.com/alacritty/vte | linked |
| writeable | 0.6.4 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| x11rb | 0.14.0 | `MIT OR Apache-2.0` | Uli Schlachter ; Eduardo Sánchez Muñoz ; notgull | https://github.com/psychon/x11rb | linked |
| x11rb-protocol | 0.14.0 | `MIT OR Apache-2.0` | Uli Schlachter ; Eduardo Sánchez Muñoz ; notgull | https://github.com/psychon/x11rb | linked |
| yoke | 0.8.4 | `Unicode-3.0` | Manish Goregaokar | https://github.com/unicode-org/icu4x | linked |
| yoke-derive | 0.8.4 | `Unicode-3.0` | Manish Goregaokar | https://github.com/unicode-org/icu4x | compile-time only (proc-macro) |
| zerofrom | 0.1.8 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| zerofrom-derive | 0.1.8 | `Unicode-3.0` | Manish Goregaokar | https://github.com/unicode-org/icu4x | compile-time only (proc-macro) |
| zerotrie | 0.2.5 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| zerovec | 0.11.9 | `Unicode-3.0` | The ICU4X Project Developers | https://github.com/unicode-org/icu4x | linked |
| zerovec-derive | 0.11.7 | `Unicode-3.0` | Manish Goregaokar | https://github.com/unicode-org/icu4x | compile-time only (proc-macro) |
| zmij | 1.0.23 | `MIT` | David Tolnay | https://github.com/dtolnay/zmij | linked |

Count by licence expression: `MIT OR Apache-2.0` / `Apache-2.0 OR MIT` 69 · `MIT` 11 · `Unicode-3.0` 18 · `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` 2 · `(MIT OR Apache-2.0) AND Unicode-3.0` 1 · `Unlicense OR MIT` 1 · `Apache-2.0` only 1 (`gethostname` 1.1.0).

---

## 4. Chromium Embedded Framework and Chromium (desktop edition only)

| Component | Version | Licence | Copyright notice | Licence file |
|---|---|---|---|---|
| Chromium Embedded Framework (CEF), binary distribution `cef_binary_151.3.12+gd9cea67+chromium-151.0.7922.47_linux64_minimal` | 151.3.12 | BSD 3-Clause | `Copyright (c) 2026 Marshall A. Greenblatt. All rights reserved.` (from `include/cef_version.h`) | Should ship as `licenses/CEF-LICENSE.txt` — **currently missing**, see below |
| Chromium and its third-party components (V8, Skia, ANGLE, SwiftShader, Vulkan loader, ICU, FreeType, HarfBuzz, fontconfig, FFmpeg, dav1d and others) | 151.0.7922.47 | Many licences: mostly BSD-style, MIT, Apache-2.0; also LGPL-2.1 (FFmpeg as built by Chromium), MPL and other licences | Various — see the credits file | `licenses/Chromium-CREDITS.html` (copied from CEF's `CREDITS.html`, about 764 entries) |
| `cef` / `cef-dll-sys` Rust bindings (tauri-apps/cef-rs) | 151.1.0+151.3.12 | Apache-2.0 OR MIT | Authors: Wu Yu Wei, Bill Avery, csmoe | https://github.com/tauri-apps/cef-rs |

Files from the CEF distribution shipped by `desktop/steam/stage.sh`: `libcef.so`, `libEGL.so` and `libGLESv2.so` (ANGLE), `libvk_swiftshader.so` and `vk_swiftshader_icd.json` (SwiftShader), `libvulkan.so.1` (Vulkan loader), `icudtl.dat` (ICU data), `v8_context_snapshot.bin`, `chrome_100_percent.pak`, `chrome_200_percent.pak`, `resources.pak`, `locales/pl.pak`, `locales/en-US.pak`. All of them are covered by `Chromium-CREDITS.html`.

CEF BSD 3-Clause licence text (as in the CEF headers):

```text
Copyright (c) 2026 Marshall A. Greenblatt. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google Inc. nor the name Chromium Embedded
Framework nor the names of its contributors may be used to endorse
or promote products derived from this software without specific prior
written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

Notes:

- **Missing CEF licence file.** `stage.sh` copies `$CEF_DIR/LICENSE.txt` only if it exists. The local CEF directory (`~/.local/share/cef`, "minimal" archive) has no `LICENSE.txt`, and the staged builds in `desktop/out/dev/licenses/` and `desktop/out/qa/licenses/` contain no `CEF-LICENSE.txt`. Until this is fixed, the text above is the CEF licence notice.
- **LGPL components inside `libcef.so`.** Chromium's credits list FFmpeg and other components under the GNU Lesser General Public License 2.1. LGPL-licensed code may be studied, modified for your own use and reverse-engineered for debugging such modifications; the EULA preserves these rights. The corresponding source code is available from the Chromium project (https://chromium.googlesource.com/chromium/src/+/refs/tags/151.0.7922.47) and the CEF project (https://github.com/chromiumembedded/cef). `[TO FILL: confirm LGPL obligations with counsel; decide whether a written source offer is needed]`
- **Codecs and DRM.** The Game makes no claim about proprietary media codecs (e.g. H.264, AAC) or Widevine DRM. No Widevine module is shipped (no `libwidevinecdm.so` in the CEF directory). `[TO FILL: confirm whether the CEF build includes proprietary codecs]`
- "Chromium" and "Google" are trademarks of Google LLC. The Game is not endorsed by Google or the CEF project.

---

## 5. Music and sound

### 5.1 Music and sound inside the Game

The Game ships exactly two audio files, in all three editions:

| File | Title / artist (MP3 tags) | Length | Origin |
|---|---|---|---|
| `public/sound/Afterglow.mp3` (→ `dist/sound/`, `game/sound/`, embedded in `play/`) | "Afterglow" / "Strada" | 2:51 | Original. Synthesised by the project's own script `art/score.py` ("STRADA original music: render the two in-car instrumental cues"), using NumPy/SciPy oscillators, noise and filters. No external samples are loaded. |
| `public/sound/Highline.mp3` (same paths) | "Highline" / "Strada" | 2:52 | Same as above. |

Licence: MIT, as part of the Game's original assets (`README.md`: "The game already includes its own two playable tracks"; "The two separately licensed film tracks are not bundled").

All other in-game sound (engine, road, tyres, weather, ambience, traffic, impacts, interface cues) is generated in real time by the Game's own code (`src/sonic-*.js`, `src/engine.js`, `src/audio.js`) with the Web Audio API. No third-party sound samples were found in the repository.

**No Creative Commons music is shipped inside the Game.** No other audio file exists in `public/`, `dist/` or `src/` (search for `*.mp3, *.ogg, *.wav, *.flac, *.m4a, *.opus`).

### 5.2 Music used only in trailers and marketing videos (not in the Game)

Trailers and promotional videos use music by third parties. This music is **not** part of the Game download. It must be credited wherever a video that uses it is published (Steam store page, video descriptions, press kit). The required credit under Creative Commons Attribution licences is: title, author, licence name with a link, a link to the source, and an indication that the music was changed (excerpted, edited, faded, mixed).

**Share-alike (BY-SA).** For tracks under CC BY-SA, an adapted version of the music (e.g. an edited and remixed excerpt) must be released under the same or a compatible licence. Under the usual reading, a video in which music is merely synchronised with pictures is treated by Creative Commons as an adaptation, so the share-alike term may extend to the video. `[TO FILL: legal review before publishing BY-SA music in commercial trailers; consider replacing tracks 3 and 4 with CC BY or licensed music.]`

#### a) Films described in `FILMS.md` (Strada films)

| Film | Track | Author | Licence | Links | Changes |
|---|---|---|---|---|---|
| "Tre motori", 40 s | "A Dangerous Gravity" | Nihilore | CC BY 4.0 | https://www.nihilore.com/synthwave · https://www.nihilore.com/license · https://creativecommons.org/licenses/by/4.0/ | 40-second excerpt, edited, filtered, faded and mixed with driving and impact sounds |
| "Verona Falco R", 30 s | "Race The Sun" | Scott Buckley | CC BY 4.0 | https://www.scottbuckley.com.au/library/race-the-sun/ · https://creativecommons.org/licenses/by/4.0/ | 30-second excerpt, edited, faded and mixed with the engine and road sounds from Strada |

Credit lines to copy (from `FILMS.md`):

```text
“A Dangerous Gravity” by Nihilore – CC BY 4.0
https://www.nihilore.com/synthwave
https://creativecommons.org/licenses/by/4.0/
A 40-second excerpt was edited, filtered, faded and mixed with driving and impact sounds.

'Race The Sun' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au
https://www.scottbuckley.com.au/library/race-the-sun/
https://creativecommons.org/licenses/by/4.0/
A 30-second excerpt was edited, faded and mixed with the engine and road sounds from Strada.
```

#### b) Steam trailers made with `tools/make-trailer.sh`

Tracks downloaded from Jamendo by `tools/fetch-music.mjs`. The entries below are copied from the local file `../promo/music/CREDITS.txt` (written by that script on 2026-12-19). If the music is downloaded again, the tracks may differ: always use the `CREDITS.txt` (or `MUSIC-CREDITS.txt` in the media kit) that belongs to the published video.

| Spot | Track | Author | Licence | Source |
|---|---|---|---|---|
| 1. trailer | "The Synthwave Electronic" | Sevennotes | CC BY 3.0 — http://creativecommons.org/licenses/by/3.0/ | https://www.jamendo.com/track/2138139 |
| 2. stages | "potatofries - my first release" | potatofries | CC BY 3.0 — http://creativecommons.org/licenses/by/3.0/ | https://www.jamendo.com/track/1658620 |
| 3. duel | "Now" | Outsider | **CC BY-SA 3.0** — http://creativecommons.org/licenses/by-sa/3.0/ | https://www.jamendo.com/track/125674 |
| 4. rush | "Triskelion" | Vulturius | **CC BY-SA 3.0** — http://creativecommons.org/licenses/by-sa/3.0/ | https://www.jamendo.com/track/513475 |

Suggested credit line for each video (fill in per published spot):

```text
Music: "[TITLE]" by [ARTIST] – licensed under [CC BY 3.0 | CC BY-SA 3.0]
[LICENCE URL]
[JAMENDO TRACK URL]
Excerpt edited, faded and mixed with sound from Modern Turbo Challenge.
[For BY-SA: the edited music is released under CC BY-SA 3.0.]
```

`[TO FILL: which spots are actually published, and where; verify each track's licence on its Jamendo page at the time of download and keep a dated record.]`

---

## 6. Fonts

### 6.1 In the Game

The Game ships **no font files** (no `*.woff`, `*.woff2`, `*.ttf`, `*.otf` in `public/`, `src/`, `dist/`; no `@font-face` rule). The interface asks for fonts installed on the player's system: `Bahnschrift, "Arial Narrow", "Segoe UI", Arial, sans-serif` (`src/style.css`), and `Arial` in the favicon (`index.html`). These fonts are supplied by the operating system, not by the Game. In the desktop edition, Chromium renders text with system fonts found by fontconfig.

The digits and lettering on the in-game instruments and signs are original vector drawings in the source code (`src/instrument-type.js`: "Original centreline drawings for the etched legends"; `src/sign-type.js`), covered by the Game's MIT licence.

### 6.2 In marketing media only (not shipped)

The promotional graphics scripts (`tools/promo-lib.sh`, `tools/promo-graphics.sh`, `tools/make-media-kit.sh`) render text into images and videos with these system fonts:

| Font | File | Package (this system) | Licence | Copyright |
|---|---|---|---|---|
| Liberation Sans Bold Italic | `/usr/share/fonts/liberation-sans/LiberationSans-BoldItalic.ttf` | liberation-sans-fonts 2.1.5 | SIL Open Font License 1.1 (with Reserved Font Names) | `Digitized data copyright (c) 2010 Google Corporation with Reserved Font Arimo, Tinos and Cousine. Copyright (c) 2012 Red Hat, Inc. with Reserved Font Name Liberation.` |
| Liberation Mono Bold | `/usr/share/fonts/liberation-mono/LiberationMono-Bold.ttf` | liberation-mono-fonts 2.1.5 | SIL OFL 1.1 | same as above |
| URW Nimbus Sans Narrow Bold Oblique | `/usr/share/fonts/urw-base35/NimbusSansNarrow-BoldOblique.otf` | urw-base35-nimbus-sans-fonts 20200910 | AGPL-3.0 with a font exception for embedding in PostScript/PDF documents (`/usr/share/licenses/urw-base35-fonts/LICENSE`); RPM metadata also lists GPL-2.0-or-later | `(c) URW++ / Artifex` `[TO FILL: exact copyright line from the font file's name table]` |

The font files themselves are not distributed with the Game or the media. Text rendered to pixels in images and videos is generally not considered a copy of the font program, but see `OPEN-QUESTIONS.md` regarding the URW font.

---

## 7. 3D models, textures, images and brand

According to `README.md`, the Game's assets are original and created by the project's own scripts. The table records what the repository shows.

| Asset | Shipped files | Origin found in the repository | Provenance status |
|---|---|---|---|
| Player cars and traffic cars ("Verona" models) | `public/models/0.car` … `5-lite.car` | Built in Blender 5.2 by `art/coachwork.py` ("Build the three Verona sports cars and their traffic variants"); editable scene `art/Verona.blend` | Original, procedural. Design resemblance to real vehicles not assessed `[TO FILL]` |
| Cockpits / interiors | `public/models/cockpit.bin` | `art/cockpit*.py`, `art/Cockpits.blend` | Original, procedural |
| Scenery, buildings, bridges, vegetation, landmarks | `public/models/*.bin` (ali, argine, bridges, cascata, contact, crinale, cronometro, falesia, forte, funivia, ivy, lago, lampglass, osservatorio, pace, pass, pietra, porto, promontorio, rami, riva, sottobosco, stella, tunnels, villages) | A generator exists for each file in `art/*.py` or `tools/*.mjs` (e.g. `art/forte.py`, `tools/crinale.mjs`, `tools/riva.mjs`, `tools/pace.mjs`) | Original, procedural |
| Surface textures and sky | `public/surface/*.png`, `*.webp`, `*.bin` (21 files) | A generator exists for each file in `art/*.py` or `tools/relief.mjs` (`art/surfaces.py`, `art/atmosphere.py`, `art/treeline.py`, `art/slate.py`, …) | Original, procedural. No external image, HDRI or scan is loaded by these scripts (search of `art/*.py`) |
| Photo-mode / loading gallery pictures | `public/plates/1.webp` … `9.webp` | `README.md`: "`public/plates/` contains the owner's nine Photo mode pictures"; README also calls them "nine in-game photographs" | **Unclear**: "owner's pictures" may mean photographs taken by the owner or in-game screenshots. `[TO FILL: confirm author, and that no identifiable people, private property or third-party works are shown]` |
| Wordmark, mark, favicon | `brand/wordmark.svg`, `brand/mark.svg`, `brand/favicon.svg`; inline SVG favicon in `index.html` | `FILMS.md`: logo lettering comes from `brand/wordmark.svg` and `src/instrument-type.js` | Presumed original; no provenance note `[TO FILL: confirm author]` |
| Store and press images | `media/Strada.png`, trailers, key art | Captured from the Game (`tools/capture-media.mjs`, `tools/media-shots.mjs`, `FILMS.md`: "No stock footage is used") | Original captures; music see section 5.2 |
| Desktop icon | `desktop/steam/icon.svg`, `icon.png` | No provenance note | `[TO FILL: confirm author]` |

---

## 8. Online services (not components, listed for information)

- **Private drive relay** (web edition only): a Cloudflare Worker (`server/index.js`) with a Cloudflare D1 database, operated by the publisher. Cloudflare's own terms apply to the infrastructure.
- **STUN server** `stun.cloudflare.com:3478`, used by WebRTC in the private drive (`src/private-link.js`), provided by Cloudflare.
- **Steam**, operated by Valve Corporation, delivers the desktop edition. The Steam Subscriber Agreement applies.

---

*Trademarks: three.js, Chromium, Steam, SteamOS, Linux, Cloudflare and other names belong to their owners. Their mention does not imply endorsement.*
