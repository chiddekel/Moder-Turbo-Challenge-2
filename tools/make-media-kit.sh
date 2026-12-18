#!/usr/bin/env bash
# Steam store art and press kit around tools/make-trailer.sh's output:
#   tools/make-media-kit.sh RAW_DIR KIT_DIR
# RAW_DIR is tools/capture-media.mjs output; KIT_DIR already holds the
# videos and screenshots/ from make-trailer.sh. Adds:
#   steam-assets/   capsules, library art and logo at Steamworks sizes
#   press/          fact sheet and store texts (EN, PL)
#   MUSIC-CREDITS.txt  copied from MUSIC_DIR/CREDITS.txt when present
# and packs the lot into KIT_DIR.zip.
set -euo pipefail
raw=${1:?usage: make-media-kit.sh RAW_DIR KIT_DIR}
kit=${2:?usage: make-media-kit.sh RAW_DIR KIT_DIR}
here=$(cd "$(dirname "$0")/.." && pwd)
version=$(node -p "require('$here/package.json').version")
SANS=/usr/share/fonts/liberation-sans/LiberationSans-BoldItalic.ttf
MONO=/usr/share/fonts/liberation-mono/LiberationMono-Bold.ttf
ACCENT='#dfff53'
assets="$kit/steam-assets"
mkdir -p "$assets" "$kit/press"

# Key art: the forest run, the car in the middle of the road.
key="$raw/forest/shot1.png"
[[ -f $key ]] || key=$(ls "$raw"/forest/shot*.png | head -1)

# Title lockup on transparent ground, WIDTH wide.
logo() { # WIDTH OUT
  local w=$1 size=$(($1 / 7))
  magick -background none -font "$SANS" -kerning -2 \
    \( -fill white -pointsize "$size" label:'MODERN TURBO' \) \
    \( -fill "$ACCENT" -pointsize "$size" label:'CHALLENGE' \) \
    -gravity west -append -trim +repage \
    \( +clone -background '#05141f' -shadow 70x12+0+8 \) +swap -background none -layers merge +repage \
    -resize "${w}x" "$2"
}
# Key art cropped to W x H, darkened towards the logo side, logo on top.
capsule() { # W H OUT [LOGO_SHARE] [GRAVITY]
  local w=$1 h=$2 share=${4:-0.62} g=${5:-west}
  local lw
  lw=$(awk "BEGIN{printf \"%d\", $w*$share}")
  logo "$lw" "$tmp/logo.png"
  magick "$key" -resize "${w}x${h}^" -gravity center -extent "${w}x${h}" \
    \( -size "${w}x${h}" gradient:'#000000b0-#00000000' -rotate -90 \) -compose over -composite \
    "$tmp/logo.png" -gravity "$g" -geometry "+$((w / 22))+0" -compose over -composite \
    -strip -quality 92 "$3"
}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mtc-kit.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

echo "== steam assets"
capsule 920 430 "$assets/header-capsule-920x430.jpg"
capsule 462 174 "$assets/small-capsule-462x174.jpg" 0.7
capsule 1232 706 "$assets/main-capsule-1232x706.jpg" 0.55
capsule 748 896 "$assets/vertical-capsule-748x896.jpg" 0.86 north
capsule 600 900 "$assets/library-capsule-600x900.jpg" 0.86 north
cp "$assets/header-capsule-920x430.jpg" "$assets/library-header-920x430.jpg"
# Library hero: no text (Steam puts the logo over it).
magick "$key" -resize 3840x1240^ -gravity center -extent 3840x1240 -strip -quality 90 "$assets/library-hero-3840x1240.jpg"
logo 1280 "$assets/library-logo-1280x720.png"
magick "$assets/library-logo-1280x720.png" -background none -gravity center -extent 1280x720 "$assets/library-logo-1280x720.png"
# Store page background, kept dark so the page text stays readable.
magick "$raw/night/shot0.png" -resize 1438x810^ -gravity center -extent 1438x810 -blur 0x6 -modulate 60 -strip -quality 88 "$assets/page-background-1438x810.jpg"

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
- stages-30s.mp4: the stages
- duel-30s.mp4: solo run and split screen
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
