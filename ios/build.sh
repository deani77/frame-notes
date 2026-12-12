#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh mobile.sh
xcodegen generate --spec ios/project.yml
xcodebuild -project ios/FrameNotes.xcodeproj -scheme FrameNotes -sdk iphonesimulator -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath build/ios CODE_SIGNING_ALLOWED=NO build
ditto -c -k --keepParent build/ios/Build/Products/Debug-iphonesimulator/FrameNotes.app build/Frame-Notes-iOS-Simulator.zip
