#!/bin/bash
# Record the simulator's screen for the creative assets. See SKILL.md next to this file.
#   record.sh start <udid> <file.mov>   start recording in the background (H.264)
#   record.sh stop                      stop it and wait for the file to be written
set -euo pipefail
pidfile="${TMPDIR:-/tmp}/store-creative-record.pid"
case "${1:?start|stop}" in
  start)
    udid="${2:?udid}"; out="${3:?file.mov}"
    mkdir -p "$(dirname "$out")"
    xcrun simctl io "$udid" recordVideo --codec=h264 --force "$out" >/dev/null 2>&1 &
    echo $! > "$pidfile"
    sleep 2
    echo "Recording to $out (pid $(cat "$pidfile")). Do the moment, then: record.sh stop"
    ;;
  stop)
    pid="$(cat "$pidfile")"
    kill -INT "$pid"
    while kill -0 "$pid" 2>/dev/null; do sleep 0.5; done
    rm -f "$pidfile"
    echo "Stopped."
    ;;
  *) echo "unknown command: $1" >&2; exit 2 ;;
esac
