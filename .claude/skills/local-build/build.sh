#!/bin/bash
# Builds the iOS app on a Mac instead of on EAS, checks the result, and can upload it.
# See SKILL.md next to this file.
#
#   build.sh doctor            check this Mac has what a build needs
#   build.sh build             npm ci, npm run check, build, verify; prints the .ipa path
#   build.sh verify <ipa>      check version, build number, bundle id, devices and signature
#   build.sh upload <ipa>      send it to App Store Connect (needs an API key, see SKILL.md)
#   build.sh remote <host>     build the current commit on another Mac over ssh, bring the .ipa back
set -euo pipefail

BUNDLE_ID="com.funkfinger.bingo"
APP_NAME="FunkfingerBingo"
REMOTE_DIR="builds/resolution-bingo"   # under the remote home directory

# Apple's rsync first: with Homebrew's ahead of it Xcode's export step fails with
# "exportArchive Copy failed". Homebrew's bin next, for node, pod and fastlane over ssh.
export PATH="/usr/bin:/opt/homebrew/bin:/opt/homebrew/opt/node@22/bin:$PATH"
export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8

say()  { printf '%s\n' "$*"; }
ok()   { printf '  ok    %s\n' "$*"; }
bad()  { printf '  FAIL  %s\n' "$*"; failed=1; }
warn() { printf '  warn  %s\n' "$*"; }

doctor() {
  failed=0
  say "Checking $(hostname -s):"
  if xcodebuild -version >/dev/null 2>&1; then ok "$(xcodebuild -version | tr '\n' ' ')"
  else bad "Xcode is not installed or not selected (xcode-select -p: $(xcode-select -p 2>&1))"; fi
  if command -v node >/dev/null; then
    case "$(node -v)" in v22.*) ok "node $(node -v)";; *) warn "node $(node -v); CI uses 22";; esac
  else bad "node is missing (brew install node@22)"; fi
  command -v pod >/dev/null && ok "CocoaPods $(pod --version)" || bad "CocoaPods is missing (brew install cocoapods)"
  command -v fastlane >/dev/null && ok "fastlane present" || bad "fastlane is missing (brew install fastlane)"
  [ "$(command -v rsync)" = "/usr/bin/rsync" ] && ok "Apple's rsync is first on the path" || bad "rsync on the path is $(command -v rsync)"

  # A distribution certificate only validates if Apple's current intermediate is present.
  tmp="$(mktemp -d)"
  security find-certificate -a -c "Apple Worldwide Developer Relations" -p 2>/dev/null \
    | awk -v d="$tmp" '/BEGIN CERT/{n++} {print > (d "/c" n ".pem")}'
  current=0
  for c in "$tmp"/c*.pem; do
    [ -f "$c" ] && openssl x509 -in "$c" -noout -checkend 0 >/dev/null 2>&1 && current=1
  done
  /bin/rm -rf "$tmp"
  [ "$current" = 1 ] && ok "Apple's intermediate signing certificate is current" \
    || bad "Apple's intermediate certificate is missing or expired (see SKILL.md, 'One-time setup')"

  who="$(npx --yes eas-cli whoami 2>/dev/null | head -1 || true)"
  [ -n "$who" ] && ok "logged in to Expo as $who" || bad "not logged in to Expo (the person runs: npx eas-cli login)"

  if git rev-parse --git-dir >/dev/null 2>&1; then
    [ -z "$(git status --porcelain --untracked-files=no)" ] && ok "no uncommitted changes" \
      || warn "there are uncommitted changes; they will be in the build"
    say "  note  building commit $(git log --oneline -1)"
  fi
  [ "$failed" = 0 ] && say "Ready to build." || { say "Not ready: fix the FAIL lines first."; return 1; }
}

verify() {
  ipa="${1:?path to an .ipa}"
  tmp="$(mktemp -d)"
  unzip -q -o "$ipa" -d "$tmp"
  app="$(ls -d "$tmp"/Payload/*.app | head -1)"
  plist="$app/Info.plist"
  version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$plist")"
  number="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$plist")"
  id="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist")"
  devices="$(/usr/libexec/PlistBuddy -c 'Print :UIDeviceFamily' "$plist" | tr -d ' \n' | sed 's/Array{//; s/}//')"
  failed=0
  say "Checking $(basename "$ipa"):"
  ok "version $version, build $number"
  [ "$id" = "$BUNDLE_ID" ] && ok "bundle id $id" || bad "bundle id is $id, expected $BUNDLE_ID"
  case "$devices" in *1*2*) ok "iPhone and iPad";; *) warn "device families: $devices (expected iPhone and iPad)";; esac
  if codesign --verify --deep --strict "$app" 2>/dev/null; then
    ok "signature verifies ($(codesign -dv "$app" 2>&1 | grep TeamIdentifier))"
  else bad "the signature does not verify"; fi
  [ -f "$app/embedded.mobileprovision" ] && ok "provisioning profile embedded" || bad "no provisioning profile"
  /bin/rm -rf "$tmp"
  VERSION="$version"; NUMBER="$number"
  [ "$failed" = 0 ] || return 1
}

build() {
  doctor
  mkdir -p dist
  say "Installing packages (npm ci)..."
  npm ci >dist/npm-ci.log 2>&1 || { tail -20 dist/npm-ci.log; say "npm ci failed"; return 1; }
  say "Running the checks (npm run check)..."
  npm run check >dist/check.log 2>&1 || { tail -30 dist/check.log; say "The checks failed; not building."; return 1; }
  say "Building (about seven minutes); the log is dist/local-build.log"
  before="$(ls dist/*.ipa 2>/dev/null || true)"
  if ! EAS_LOCAL_BUILD_ARTIFACTS_DIR="$PWD/dist" npx --yes eas-cli build \
      --platform ios --profile production --local --non-interactive >dist/local-build.log 2>&1; then
    grep -n -E "error:|Error:|EXPORT FAILED|ARCHIVE FAILED|hasn't been imported" dist/local-build.log | head -8 || true
    say "The build failed. See dist/local-build.log and 'When it fails' in SKILL.md."
    return 1
  fi
  ipa="$(ls -t dist/build-*.ipa 2>/dev/null | head -1)"
  [ -n "$ipa" ] && ! printf '%s\n' "$before" | grep -qx "$ipa" || { say "The build reported success but left no new .ipa in dist/"; return 1; }
  verify "$ipa"
  final="dist/$APP_NAME-$VERSION-build$NUMBER.ipa"
  mv "$ipa" "$final"
  say "Built: $PWD/$final"
}

upload() {
  ipa="${1:?path to an .ipa}"
  verify "$ipa"
  conf="$HOME/.appstoreconnect/resolution-bingo"
  # shellcheck disable=SC1090
  [ -f "$conf" ] && . "$conf"
  if [ -z "${ASC_API_KEY_ID:-}" ] || [ -z "${ASC_API_ISSUER_ID:-}" ]; then
    say "No App Store Connect API key is set up on this Mac, so this cannot upload."
    say "Either the person drags the file into Transporter, or they set a key up once (SKILL.md)."
    return 2
  fi
  [ -f "$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_API_KEY_ID.p8" ] \
    || { say "The key file for $ASC_API_KEY_ID is not in ~/.appstoreconnect/private_keys/"; return 2; }
  xcrun altool --upload-app -f "$ipa" -t ios --api-key "$ASC_API_KEY_ID" --api-issuer "$ASC_API_ISSUER_ID"
  say "Uploaded build $NUMBER. Apple takes a few minutes to process it before it shows in TestFlight."
}

remote() {
  host="${1:?ssh host, for example mac-ai.local}"
  [ -z "$(git status --porcelain --untracked-files=no)" ] \
    || say "Note: uncommitted changes are NOT sent; the other Mac builds commit $(git rev-parse --short HEAD)."
  bundle="$(mktemp -t resolution-bingo).bundle"
  git bundle create "$bundle" HEAD >/dev/null 2>&1
  ssh -o BatchMode=yes "$host" "mkdir -p builds"
  scp -q -o BatchMode=yes "$bundle" "$host:builds/resolution-bingo.bundle"
  scp -q -o BatchMode=yes "$0" "$host:builds/local-build.sh"
  /bin/rm -f "$bundle"
  # The quoted block runs on the other Mac. It never deletes the checkout, so node_modules is reused.
  ssh -o BatchMode=yes "$host" 'bash -s' <<REMOTE
set -euo pipefail
cd "\$HOME/builds"
if [ -d resolution-bingo/.git ]; then
  git -C resolution-bingo fetch -q ../resolution-bingo.bundle HEAD
  git -C resolution-bingo checkout -q -f --detach FETCH_HEAD
else
  git clone -q resolution-bingo.bundle resolution-bingo
fi
cd resolution-bingo
bash "\$HOME/builds/local-build.sh" build
REMOTE
  mkdir -p dist
  name="$(ssh -o BatchMode=yes "$host" "ls -t $REMOTE_DIR/dist/$APP_NAME-*.ipa | head -1")"
  scp -q -o BatchMode=yes "$host:$name" dist/
  verify "dist/$(basename "$name")"
  say "Built on $host: $PWD/dist/$(basename "$name")"
}

case "${1:-}" in
  doctor) doctor ;;
  build) build ;;
  verify) shift; verify "$@" ;;
  upload) shift; upload "$@" ;;
  remote) shift; remote "$@" ;;
  *) sed -n '2,10p' "$0"; exit 2 ;;
esac
