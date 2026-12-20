#!/bin/sh
set -eu
cd "$(dirname "$0")"
sh build.sh
mkdir -p build/assets
# Set viewport limits before WebKit lays out the installed editor.
# Leave the standalone browser version zoomable.
# Web releases can advance independently of the native app versions.
sed -e 's|<footer>Photo Frame · Web [^<]*</footer>|<footer>Photo Frame · Version 1.4 (10)</footer>|' \
    -e '1s/initial-scale=1"/initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no"/' Frame-Notes.html > build/assets/editor.html
cat src/mobile.html >> build/assets/editor.html
