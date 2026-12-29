# Modern Turbo Challenge — aplikacja desktopowa (SteamOS / Linux)

Natywna aplikacja Rust, która pokazuje grę z `dist/` we wbudowanym Chromium (CEF) i ma własny host LAN. Nie potrzebuje przeglądarki ani Node.

```
desktop/
  sim/    turbo-sim   port src/turbo/race.js (bitowo zgodny z JS, test parytetu)
  lan/    turbo-lan   port server/turbo.mjs (WebSocket, port 8787) + binarka testowa
  app/    modern-turbo-challenge
    core/      logika powłoki i porty (traity) — bez CEF i bez API systemu
    platform/  Linux: XDG + XRandR; macOS/Windows: ścieżki, przygotowane pod port
    browser/   CEF: okno, handlery, adapter UiThread (GameWindow + Scheduler)
    server.rs  pliki gry na 127.0.0.1 + /__app/ (przez trait Control)
    lan.rs     host LAN w tle
    main.rs    tylko składanie zależności (composition root)
  steam/  build.sh, release.sh, stage.sh, launch.sh, szablony SteamPipe, ikona
```

## Architektura (SOLID)

- **Jedna odpowiedzialność**: każdy moduł robi jedno (serwer plików, host LAN, ustawienia, rozdzielczość, okno).
- **Otwarte/zamknięte**: nowy system dodaje implementację w `platform/`, bez zmian w `core`.
- **Podstawienie Liskov**: `FixedDisplay` (brak zmiany rozdzielczości) zastępuje `Xrandr` bez zmiany zachowania powłoki.
- **Segregacja interfejsów**: osobne, małe traity `DisplayModes`, `GameWindow`, `Scheduler`, `SettingsStore`, `Control`.
- **Odwrócenie zależności**: `core::shell::Shell` zna tylko traity. CEF i X11 wstrzykuje `main.rs`. Logikę testują atrapy (`cargo test`).

Port na macOS / Windows: zaimplementuj `DisplayModes` w `platform/` (CGDisplaySetDisplayMode / ChangeDisplaySettingsExW) i dostosuj pakowanie CEF (bundle `.app` przez `bundle-cef-app`, `.exe` z zasobami). Typ zdarzenia klawiatury dla każdego systemu jest już w `browser/client.rs`.

## Opcje i funkcje

| Opcja | Znaczenie |
|---|---|
| `--windowed` | okno tylko w tym uruchomieniu |
| `--no-lan` | bez hosta LAN (np. druga kopia na tym samym komputerze) |
| `--devtools` | menu kontekstowe i F12 |
| `--game-dir=…` / `--url=…` | inne pliki gry / serwer Vite |
| dowolny przełącznik Chromium | np. `--remote-debugging-port=9333` |

- **Pełny ekran** jest domyślny. Przełącza go **F11** albo opcja w menu tytułowym. Wybór jest zapamiętywany w `$XDG_DATA_HOME/ModernTurboChallenge/settings.json`.
- **Pro: rozdzielczość monitora w pełnym ekranie**: po wejściu w pełny ekran monitor tymczasowo przechodzi na wybraną rozdzielczość (XRandR). Wyjście z pełnego ekranu albo z gry ją przywraca. Po awarii przywrócenie następuje przy następnym starcie (`display-mode-restore.json`). Na pulpicie Wayland zmianę emuluje Xwayland tylko dla okna gry. W Steam Gaming Mode (gamescope) opcja jest ukryta, bo rozdzielczość gry ustawia się w Steam (Właściwości → Rozdzielczość gry).
- **LAN**: każda kopia gry jest hostem na porcie 8787. Na drugim komputerze wpisz w menu **IP hosta LAN** i tę samą nazwę pokoju.
- **Zapis**: profil Chromium (localStorage, rekordy, pokrętła CRT) leży w `$XDG_DATA_HOME/ModernTurboChallenge/profile`.

## Budowanie

Lokalnie (szybko, do testów):

```sh
npm run build
cd desktop
export CEF_PATH=$HOME/.local/share/cef      # CEF zgodny z crate `cef` (Cargo.toml)
cargo test --release --workspace
cargo build --release -p modern-turbo-challenge
steam/stage.sh target/release/modern-turbo-challenge "$CEF_PATH" ../dist out/dev --link
"$PWD/out/dev/launch.sh" --windowed
```

Ścieżka repozytorium zawiera spacje, więc każdą ścieżkę do `launch.sh` podawaj w cudzysłowach. `stage.sh` wypisuje gotowe linie `launch:` i `start in:`. Test jako gra spoza Steam: **Dodaj grę spoza Steam** → Właściwości → **Cel** `"…/out/dev/launch.sh"`, **Rozpocznij w** `"…/out/dev"` (oba w cudzysłowach), opcje uruchamiania np. `--windowed`.

Wydanie na Steam (kontener Steam Linux Runtime 3.0 „sniper”, potrzebny podman i ok. 6 GB wolnego miejsca):

```sh
desktop/steam/build.sh                        # -> desktop/out/depot/ i .tar.zst
STEAM_APPID=… STEAM_DEPOTID=… STEAM_USER=… desktop/steam/release.sh 1.1.0   # gałąź beta
```

Ustawienia aplikacji w Steamworks: system **Linux**, Launch Option **`launch.sh`**, narzędzie zgodności **Steam Linux Runtime 3.0 (sniper)**, szablon Steam Input **Gamepad** (pad działa przez Gamepad API Chromium).

## Aktualizacje

- **Gracze**: Steam pobiera nowe buildy automatycznie i tylko zmienione pliki. Gra (`game/`) i Chromium to osobne pliki, więc poprawka gry nie pobiera ponownie CEF.
- **Wersja**: jedno źródło, `package.json`. `build.sh` przenosi ją do Cargo, a gra pokazuje ją w menu („Wersja x.y.z”).
- **Wydanie**: `release.sh WERSJA [gałąź]` to bump, testy, build, upload na `beta`. Do `default` przenosisz build w Steamworks po teście.
- **Chromium**: wersja jest przypięta w `desktop/Cargo.toml` (`cef = "=…"`, a `cef-dll-sys` w `Cargo.lock`). Podbicie: zmień wersję, `cargo update -p cef -p cef-dll-sys`, pobierz pasujący CEF (`CEF_PATH`), zbuduj i uruchom `tools/desktop-check.mjs`.

## Testy

- `cargo test --release --workspace`: parytet symulacji z JS (uruchamia `node tools/race-golden.mjs`), protokół LAN, logika powłoki na atrapach, opcje, ustawienia, ścieżki serwera.
- `TURBO_LAN_BIN=desktop/target/release/turbo-lan node --test tests/turbo-lan.test.js`: scenariusze AT-08/BR-17–20 na hoście Rust.
- `node smoke.mjs desktop`: jazda solo w działającej aplikacji (`--remote-debugging-port=9333`).
- `node tools/desktop-check.mjs`: dwie kopie (A: 9333, B: `--no-lan` 9334). Sprawdza pełny ekran i jego zapamiętanie, wyścig LAN przez pole IP hosta oraz wyjście.

## Checklista Steam Deck (do wykonania na urządzeniu)

1. Gaming Mode: start w pełnym ekranie, dźwięk bez kliknięcia, pad działa w wyścigu.
2. Menu: dotyk lub trackpad (Steam Input) i klawiatura ekranowa (Steam + X) w polach hasła, pokoju i IP.
3. Wydajność 60 kl./s w 1 i 2 graczach (Ustawienia wydajności Steam).
4. Tryb pulpitu: F11, opcja Pro i przywracanie rozdzielczości.
5. LAN z drugim komputerem.
