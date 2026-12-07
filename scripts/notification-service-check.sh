#!/bin/sh
# Compiles the notification service extension for iOS, then runs its checks on this Mac.
set -e
cd "$(dirname "$0")/.."
src=targets/notification-service/NotificationService.swift
out="$(mktemp -d)"
xcrun --sdk iphonesimulator swiftc -typecheck -target arm64-apple-ios16.4-simulator "$src"
echo "ok    compiles for iOS 16.4"
cp scripts/notification-service-check.swift "$out/main.swift"
xcrun --sdk macosx swiftc -o "$out/check" "$src" "$out/main.swift"
"$out/check"
