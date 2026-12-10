#!/bin/bash
# Sample screenshots of the app's screens, from a browser, against a made-up server.
#   shots.sh <out-dir> [shots-file]
# Puts a temporary harness into the working tree, takes the shots, and takes the harness
# out again, whatever happens. See SKILL.md.
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(git -C "$HERE" rev-parse --show-toplevel)"
OUT="${1:?usage: shots.sh <out-dir> [shots-file]}"
LIST="${2:-$HERE/shots.txt}"
PORT="${PORT:-8317}"
SCALE="${SCALE:-2}"
TOUCHED="src/app/friends.tsx src/app/account.tsx src/theme.ts src/notifications/push.ts"
WORK="$(mktemp -d)"

CHROME="${CHROME:-}"
for candidate in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  "$(command -v google-chrome 2>/dev/null)" "$(command -v chromium 2>/dev/null)" \
  "$(command -v chromium-browser 2>/dev/null)"; do
  [ -z "$CHROME" ] && [ -n "$candidate" ] && [ -x "$candidate" ] && CHROME="$candidate"
done
[ -n "$CHROME" ] || { echo "No Chrome found. Set CHROME to its path."; exit 1; }
[ -d "$ROOT/node_modules" ] || { echo "Run npm ci first."; exit 1; }

cd "$ROOT" || exit 1
# The harness edits these and puts them back with git, so they must have nothing unsaved.
if [ -n "$(git status --porcelain -- $TOUCHED src/zz-fake.ts public)" ]; then
  echo "Commit or set aside changes to these first: $TOUCHED (and no src/zz-fake.ts or public/)."
  exit 1
fi
if curl -s -o /dev/null "http://localhost:$PORT/"; then
  echo "Something is already on port $PORT. Stop it, or set PORT."; exit 1
fi

cleanup() {
  [ -n "${SERVER:-}" ] && kill "$SERVER" 2>/dev/null
  pkill -f "expo start --web --port $PORT" 2>/dev/null
  pkill -f "user-data-dir=$WORK/chrome" 2>/dev/null
  rm -f "$ROOT/src/zz-fake.ts" "$ROOT/public/zz-frame.html"
  rmdir "$ROOT/public" 2>/dev/null
  git -C "$ROOT" checkout -- $TOUCHED
  rm -rf "$WORK"
}
trap cleanup EXIT

python3 "$HERE/harness.py" "$ROOT" || exit 1

# Not CI=1: with it the bundler does not watch files, and serves the app without the harness.
npx expo start --web --port "$PORT" > "$WORK/expo.log" 2>&1 < /dev/null &
SERVER=$!
for _ in $(seq 1 90); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 2; done
curl -s -o /dev/null "http://localhost:$PORT/" || { echo "The server did not start:"; tail -20 "$WORK/expo.log"; exit 1; }

mkdir -p "$OUT"
shot() { # <file> <query>
  local file="$1" query="${2// /%20}" w=390 h=844
  [[ "$query" =~ (^|&)w=([0-9]+) ]] && w="${BASH_REMATCH[2]}"
  [[ "$query" =~ (^|&)h=([0-9]+) ]] && h="${BASH_REMATCH[2]}"
  rm -f "$file"
  # Headless Chrome does not exit by itself against a dev server: wait for the file, then stop it.
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=$SCALE \
    --user-data-dir="$WORK/chrome" --window-size=$((w + 210)),$((h + 256)) \
    --virtual-time-budget=25000 --screenshot="$file" \
    "http://localhost:$PORT/zz-frame.html?$query" > /dev/null 2>&1 &
  for _ in $(seq 1 90); do [ -s "$file" ] && break; sleep 1; done
  sleep 1
  pkill -f "user-data-dir=$WORK/chrome" 2>/dev/null
  sleep 1
  [ -s "$file" ] || { echo "No picture for $file"; return 1; }
  node "$HERE/crop.js" "$file" $((w * SCALE)) $((h * SCALE)) && echo "$file"
}

# The first one only makes the bundler build the app, so the rest are quick.
shot "$WORK/warm.png" "n=3" > /dev/null
failed=0
while read -r name query; do
  case "$name" in ''|\#*) continue ;; esac
  rm -rf "$WORK/chrome" # a fresh browser each time: nothing remembered from the last shot
  shot "$OUT/$name" "$query" || failed=1
done < "$LIST"
exit $failed
