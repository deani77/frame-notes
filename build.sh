#!/bin/sh
set -eu
cd "$(dirname "$0")"
{
  cat src/page.html vendor/exifr.js
  echo ';'
  cat vendor/fflate.js
  echo ';'
  cat vendor/cities.js src/towns.js src/app.js
  echo '</script><!--'
  cat vendor/exifr.LICENSE vendor/fflate.LICENSE
  echo
  cat vendor/OpenSans.LICENSE vendor/Inter.LICENSE
  echo '-->'
  cat src/preview.html
} > Frame-Notes.html
