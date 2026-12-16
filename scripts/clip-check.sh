#!/bin/sh
# Compiles the App Clip for iOS, then runs its checks on this Mac (CI is on Linux and cannot).
set -e
cd "$(dirname "$0")/.."
dir=targets/clip
out="$(mktemp -d)"
xcrun --sdk iphonesimulator swiftc -typecheck -parse-as-library -target arm64-apple-ios16.4-simulator \
  "$dir/InviteCode.swift" "$dir/ClipApp.swift"
echo "ok    compiles for iOS 16.4"
cp scripts/clip-check.swift "$out/main.swift"
xcrun --sdk macosx swiftc -o "$out/check" "$dir/InviteCode.swift" "$out/main.swift"
"$out/check" src/clip/invite-links.json
