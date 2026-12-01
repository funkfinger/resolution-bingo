#!/bin/bash
# Helpers for retaking the App Store screenshots. See SKILL.md next to this file.
#   shots.sh seed   <udid>          stop Expo Go, write the sample board, set the status bar
#   shots.sh shot   <udid> <file>   save one screenshot
#   shots.sh burst  <udid> <dir>    save 40 screenshots as fast as possible (for the BINGO! sign)
#   shots.sh finish <dir>           strip the alpha channel from every PNG in <dir> and print sizes
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cmd="${1:?seed|shot|burst|finish}"

case "$cmd" in
  seed)
    udid="${2:?udid}"
    xcrun simctl terminate "$udid" host.exp.Exponent 2>/dev/null || true
    data="$(xcrun simctl get_app_container "$udid" host.exp.Exponent data)"
    store="$data/Documents/ExponentExperienceData/@funkfinger/resolution-bingo/RCTAsyncLocalStorage"
    mkdir -p "$store"
    # AsyncStorage keeps values over 1024 bytes in a file named md5(key); board.v1 is one.
    python3 - "$here/sample-board.json" "$store" <<'PY'
import hashlib, json, sys
board = json.load(open(sys.argv[1]))
store = sys.argv[2]
name = hashlib.md5(b"board.v1").hexdigest()
open(f"{store}/{name}", "w").write(json.dumps(board, separators=(",", ":"), ensure_ascii=False))
manifest = {"board.view.v1": "grid", "board.sync.v1": '{"userId":null,"pending":[]}', "board.v1": None}
open(f"{store}/manifest.json", "w").write(json.dumps(manifest, separators=(",", ":")))
PY
    xcrun simctl status_bar "$udid" override --time 9:41 --batteryState discharging \
      --batteryLevel 100 --wifiBars 3 --cellularBars 4
    xcrun simctl ui "$udid" appearance light
    echo "Seeded. The introduction will show (intro.v1 is not set). Open exp://127.0.0.1:8081."
    ;;
  shot)
    xcrun simctl io "${2:?udid}" screenshot "${3:?file}" >/dev/null
    echo "${3}"
    ;;
  burst)
    udid="${2:?udid}"; dir="${3:?dir}"; mkdir -p "$dir"
    for i in $(seq -w 1 40); do xcrun simctl io "$udid" screenshot "$dir/f$i.png" >/dev/null 2>&1; done
    echo "40 frames in $dir"
    ;;
  finish)
    dir="${2:?dir}"
    for f in "$dir"/*.png; do
      # App Store Connect rejects PNGs with an alpha channel; a JPEG round trip drops it.
      sips -s format jpeg -s formatOptions 100 "$f" --out "$dir/.tmp.jpg" >/dev/null
      sips -s format png "$dir/.tmp.jpg" --out "$f" >/dev/null
    done
    /bin/rm -f "$dir/.tmp.jpg"
    sips -g pixelWidth -g pixelHeight -g hasAlpha "$dir"/*.png | grep -v '^/' | sort | uniq -c
    ;;
  *) echo "unknown command: $cmd" >&2; exit 2 ;;
esac
