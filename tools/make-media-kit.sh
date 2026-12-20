#!/usr/bin/env bash
# Steam store art and press kit around tools/make-trailer.sh's output:
#   tools/make-media-kit.sh RAW_DIR KIT_DIR
# RAW_DIR is tools/capture-media.mjs output; KIT_DIR already holds the
# videos and screenshots/ from make-trailer.sh. Adds:
#   steam-assets/   capsules, library art, event art and logo at Steamworks sizes
#   steam-assets/description/  616 px feature banners for the store text
#   logo/           the title lockup: light, dark, mono, with and without shadow
#   press/          fact sheet and store texts (EN, PL)
#   MUSIC-CREDITS.txt  copied from MUSIC_DIR/CREDITS.txt when present
# and packs the lot into KIT_DIR.zip.
set -euo pipefail
raw=${1:?usage: make-media-kit.sh RAW_DIR KIT_DIR}
kit=${2:?usage: make-media-kit.sh RAW_DIR KIT_DIR}
here=$(cd "$(dirname "$0")/.." && pwd)
version=$(node -p "require('$here/package.json').version")
. "$here/tools/promo-lib.sh"
assets="$kit/steam-assets"
mkdir -p "$assets/description" "$kit/press" "$kit/logo"

# Key art: capture-media.mjs's HUD-free forest still (keyart shot).
key="$raw/keyart/art0.png"
night="$raw/keyart_night/art0.png"

# Key art cropped to W x H, darkened towards the logo side, logo on top.
capsule() { # W H OUT [LOGO_SHARE] [GRAVITY]
  local w=$1 h=$2 share=${4:-0.62} g=${5:-west}
  local lw
  lw=$(awk "BEGIN{printf \"%d\", $w*$share}")
  logo "$lw" "$tmp/logo.png"
  magick "$art" -resize "${w}x${h}^" -gravity center -extent "${w}x${h}" \
    \( -size "${h}x${w}" gradient:'#000000b0-#00000000' -rotate -90 \) -compose over -composite \
    "$tmp/logo.png" -gravity "$g" -geometry "+$((w / 22))+0" -compose over -composite \
    -strip -quality 92 "$3"
}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mtc-kit.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
art=$key

echo "== steam assets"
capsule 920 430 "$assets/header-capsule-920x430.jpg"
capsule 462 174 "$assets/small-capsule-462x174.jpg" 0.7
capsule 1232 706 "$assets/main-capsule-1232x706.jpg" 0.55
capsule 748 896 "$assets/vertical-capsule-748x896.jpg" 0.86 north
capsule 600 900 "$assets/library-capsule-600x900.jpg" 0.86 north
cp "$assets/header-capsule-920x430.jpg" "$assets/library-header-920x430.jpg"
# Library hero: no text (Steam puts the logo over it).
magick "$art" -resize 3840x1240^ -gravity center -extent 3840x1240 -strip -quality 90 "$assets/library-hero-3840x1240.jpg"
logo 1280 "$assets/library-logo-1280x720.png"
magick "$assets/library-logo-1280x720.png" -background none -gravity center -extent 1280x720 "$assets/library-logo-1280x720.png"
# Store page background, kept dark so the page text stays readable.
magick "$night" -resize 1438x810^ -gravity center -extent 1438x810 -blur 0x6 -modulate 60 -strip -quality 88 "$assets/page-background-1438x810.jpg"

# Steam events and announcements: cover and header.
capsule 800 450 "$assets/event-cover-800x450.jpg" 0.62
capsule 1920 622 "$assets/event-header-1920x622.jpg" 0.42

echo "== logo"
logo 2000 "$kit/logo/logo-light-shadow.png"
logo 2000 "$kit/logo/logo-light.png" white "$ACCENT" 0
logo 2000 "$kit/logo/logo-dark.png" "$INK" '#4d6100' 0
logo 2000 "$kit/logo/logo-mono-white.png" white white 0
logo 2000 "$kit/logo/logo-mono-black.png" black black 0
magick "$kit/logo/logo-light.png" -background "$INK" -gravity center -extent 2400x1000 -flatten "$kit/logo/logo-on-ink.png"
magick "$kit/logo/logo-dark.png" -background "$ACCENT" -gravity center -extent 2400x1000 -flatten "$kit/logo/logo-on-accent.png"

echo "== description banners"
# 616 px wide (the store text column), each one selling point over a still.
banner() { # PICTURE HEADLINE LINE OUT [nearest]
  local filter=(-resize 616x240^ -gravity center -extent 616x240)
  [[ ${5:-} ]] && filter=(-gravity center -crop 308x120+0+0 +repage -filter point -resize 616x240!)
  magick -background none -font "$NARROW" -fill "$ACCENT" -pointsize 54 label:"$2" -trim +repage "$tmp/h.png"
  magick -background none -font "$MONO" -fill white -pointsize 20 label:"$3" -trim +repage "$tmp/l.png"
  magick "$1" "${filter[@]}" -modulate 75 \
    \( -size 240x616 gradient:'#000000e0-#00000010' -rotate -90 \) -compose over -composite \
    -fill "$ACCENT" -draw "polygon 14,24 24,24 18,216 8,216" \
    "$tmp/h.png" -gravity northwest -geometry +40+70 -compose over -composite \
    "$tmp/l.png" -gravity northwest -geometry +42+146 -compose over -composite \
    -strip -quality 92 "$4"
}
shot() { ls "$raw/$1"/shot*.png 2>/dev/null | head -1; }
magick "$(shot night)" "$(shot snow)" "$(shot desert)" "$(shot storm)" -resize 154x240^ -gravity center -extent 154x240 +append "$tmp/strip.png"
banner "$tmp/strip.png" "8 STAGES · 4 WEATHERS" "FOREST TO STORM, DAWN TO MIDNIGHT" "$assets/description/01-stages.jpg"
banner "$(shot forest)" "A REAL CRT TUBE" "SCANLINES, GLOW AND APERTURE GRILLE" "$assets/description/02-crt.jpg" nearest
banner "$(shot split)" "SPLIT SCREEN & LAN" "TWO PLAYERS, ONE SOFA OR TWO PCS" "$assets/description/03-duel.jpg"
banner "$key" "STEAM DECK READY" "FULL GAMEPAD, MADE FOR THE TV" "$assets/description/04-deck.jpg"

echo "== press"
cat > "$kit/press/fact-sheet-en.md" <<EOF
# Modern Turbo Challenge: fact sheet

- **Genre:** arcade time-attack racing
- **Platforms:** Steam (Linux / SteamOS, Steam Deck)
- **Players:** 1–2 on one screen (split screen), 2 over LAN
- **Languages:** English, Polish, German, Spanish, French, Portuguese, Italian, Turkish, Russian, Chinese, Japanese, Korean
- **Controls:** gamepad or keyboard
- **Version:** $version
- **Release date / price:** TBA

## Short description (store, max 300 characters)

A time-attack racer drawn through a real CRT tube: scanlines, phosphor glow and all. Eight stages from misty forests to midnight storms, gates that buy you seconds, and a split screen for two. Built for the Steam Deck and the living-room TV.

## About the game

Modern Turbo Challenge is a love letter to the arcade racers of the 8- and 16-bit home computer era, rebuilt with today's graphics. Every frame goes through an emulated cathode-ray tube, so the picture glows, blooms and breathes like the monitor you grew up with.

The rules are the old ones: one car, one clock. Clear the checkpoint gates to win extra seconds, dodge traffic, take the jumps flat out and reach the finish before the time runs out. Every stage you clear gives you a password for the next one.

## Features

- Eight stages: Forest, Night, Fog, Snow, Desert, Motorway, Marsh and Storm
- Traffic, oncoming trucks, oil slicks, ice, water, jumps and turbo pick-ups
- Real CRT tube emulation with brightness and contrast knobs, switchable at any time
- Two players on one screen, or on two PCs over the local network
- Stage passwords, points and personal records
- Full gamepad support, made for the Steam Deck
- Twelve languages

## Media

- trailer-30s.mp4: main trailer
- stages-30s.mp4: the eight stages
- duel-30s.mp4: two players, split screen and LAN
- rush-30s.mp4: turbo, gates, drifts, night and storm
- logo/: the title lockup, light, dark and mono, transparent PNG
- screenshots/: 1920x1080 in-game screenshots (no mock-ups)
- steam-assets/: store capsules and library art
EOF
cat > "$kit/press/fact-sheet-pl.md" <<EOF
# Modern Turbo Challenge: karta gry

- **Gatunek:** zręcznościowe wyścigi na czas
- **Platformy:** Steam (Linux / SteamOS, Steam Deck)
- **Gracze:** 1–2 na jednym ekranie (podzielony ekran), 2 przez sieć LAN
- **Języki:** angielski, polski, niemiecki, hiszpański, francuski, portugalski, włoski, turecki, rosyjski, chiński, japoński, koreański
- **Sterowanie:** pad lub klawiatura
- **Wersja:** $version
- **Data premiery / cena:** wkrótce

## Krótki opis (sklep, do 300 znaków)

Wyścig z czasem oglądany przez prawdziwy kineskop: linie, poświata luminoforu i ten szum. Osiem etapów od mglistych lasów po nocną burzę, bramki, które dają cenne sekundy, i podzielony ekran dla dwojga. Stworzony z myślą o Steam Decku i telewizorze w salonie.

## O grze

Modern Turbo Challenge to hołd dla wyścigów z czasów 8- i 16-bitowych komputerów domowych, odbudowanych na dzisiejszej grafice. Każda klatka przechodzi przez emulowany kineskop, więc obraz świeci, rozmywa się i oddycha jak monitor z dzieciństwa.

Zasady są stare: jeden samochód, jeden zegar. Przejeżdżaj przez bramki, by zyskać sekundy, omijaj ruch, bierz skocznie bez hamowania i dojedź do mety, zanim skończy się czas. Za każdy ukończony etap dostajesz hasło do następnego.

## Cechy

- Osiem etapów: Las, Noc, Mgła, Śnieg, Pustynia, Autostrada, Bagna i Burza
- Ruch na drodze, ciężarówki z naprzeciwka, plamy oleju, lód, woda, skocznie i turbo do zebrania
- Prawdziwa emulacja kineskopu z pokrętłami jasności i kontrastu, do wyłączenia w każdej chwili
- Dwóch graczy na jednym ekranie albo na dwóch komputerach w sieci lokalnej
- Hasła etapów, punkty i rekordy
- Pełna obsługa pada, z myślą o Steam Decku
- Dwanaście języków
EOF

if [[ -n ${MUSIC_DIR:-} && -f $MUSIC_DIR/CREDITS.txt ]]; then
  { echo "Music in the trailers (licensed for commercial use, credit required):"; echo; cat "$MUSIC_DIR/CREDITS.txt"; } > "$kit/MUSIC-CREDITS.txt"
fi

echo "== zip"
rm -f "$kit.zip"
(cd "$(dirname "$kit")" && zip -qr "$(basename "$kit").zip" "$(basename "$kit")" -x '*/.*')
ls -la "$assets" "$kit.zip"
