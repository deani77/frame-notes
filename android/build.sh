#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh mobile.sh
export PATH="$JAVA_HOME/bin:$PATH"
tools=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
platform=${PLATFORM:-$ANDROID_HOME/platforms/android-35}/android.jar
out=build/android
mkdir -p "$out/classes"
"$tools/aapt2" compile --dir android/res -o "$out/res.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A build/assets -o "$out/base.apk" "$out/res.zip"
javac --release 11 -cp "$platform" -d "$out/classes" android/*.java
jar cf "$out/code.jar" -C "$out/classes" .
"$tools/d8" --min-api 29 --lib "$platform" --output "$out" "$out/code.jar"
(cd "$out" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
key="$out/debug.jks"
if [ ! -f "$key" ]; then
  keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias debug -dname "CN=Android Debug" -keyalg RSA -validity 3650
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$out/Frame-Notes.apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose "$out/Frame-Notes.apk"
