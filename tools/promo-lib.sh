# Shared look of the store media (sourced by promo-graphics.sh and
# make-media-kit.sh): fonts, colours and the title lockup.
SANS=/usr/share/fonts/liberation-sans/LiberationSans-BoldItalic.ttf
MONO=/usr/share/fonts/liberation-mono/LiberationMono-Bold.ttf
NARROW=/usr/share/fonts/urw-base35/NimbusSansNarrow-BoldOblique.otf
ACCENT='#dfff53'
INK='#05141f'

# Title lockup on transparent ground, WIDTH wide: MODERN TURBO / CHALLENGE.
# COLOUR sets the first line (white by default; INK for light grounds).
logo() { # WIDTH OUT [COLOUR] [SECOND_COLOUR] [SHADOW]
  local w=$1 size=$(($1 / 7)) top=${3:-white} second=${4:-$ACCENT} shadow=${5:-1}
  if ((shadow)); then
    magick -background none -font "$SANS" -kerning -2 \
      \( -fill "$top" -pointsize "$size" label:'MODERN TURBO' \) \
      \( -fill "$second" -pointsize "$size" label:'CHALLENGE' \) \
      -gravity west -append -trim +repage \
      \( +clone -background "$INK" -shadow 70x12+0+8 \) +swap -background none -layers merge +repage \
      -resize "${w}x" "$2"
  else
    magick -background none -font "$SANS" -kerning -2 \
      \( -fill "$top" -pointsize "$size" label:'MODERN TURBO' \) \
      \( -fill "$second" -pointsize "$size" label:'CHALLENGE' \) \
      -gravity west -append -trim +repage -resize "${w}x" "$2"
  fi
}
