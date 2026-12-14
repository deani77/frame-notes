#!/bin/sh
set -eu
cd "$(dirname "$0")"
sh build.sh
mkdir -p build/assets
# Use the mobile preset for both preview and JPEG sizing, leaving the web file intact.
{
  sed -e "s/const shape=\$('#size').value/const shape=mobileShape(\$('#size').value,img)/g" \
      -e 's/Landscape uses 1.91:1, portrait 4:5 and square 1:1./3:2 landscapes use a square frame. Other landscapes use 1.91:1, portraits 4:5 and squares 1:1./' Frame-Notes.html
  cat src/mobile.html
} > build/assets/editor.html
if [ "$(grep -Fc 'const shape=mobileShape(' build/assets/editor.html)" -ne 2 ]; then
  echo 'Mobile preview and export must both resolve the Instagram preset.' >&2
  exit 1
fi
