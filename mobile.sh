#!/bin/sh
set -eu
cd "$(dirname "$0")"
sh build.sh
mkdir -p build/assets
cat Frame-Notes.html src/mobile.html > build/assets/editor.html
