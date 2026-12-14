#!/usr/bin/env bash
# Clears one account's progress on the live server, keeping its goals.
#
#   scripts/reset-progress.sh <user id>           # says what would go, changes nothing
#   scripts/reset-progress.sh <user id> --apply   # backs up, then clears it
#
# Goes: done marks, photo captions, the photos themselves, and the record of what friends were
# told (so a goal done again is announced again). Stays: goals, free squares, the card's name,
# friends and cheers. The SQL is in reset-progress.sql.
#
# --apply changes the live project, so it runs only when the account's owner asked for it.
# It takes a backup first (scripts/backup-db.sh). The phone follows the server for done marks
# the next time the app comes to the front; a photo the phone still holds stays on that phone.
#
# Prints counts only, never goals or captions. Needs the Supabase CLI, linked to the project.
set -euo pipefail

cd "$(dirname "$0")/.."
user="${1:-}"
[[ "$user" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] || {
  echo "Usage: scripts/reset-progress.sh <user id> [--apply]" >&2
  exit 1
}
apply="${2:-}"
[ -z "$apply" ] || [ "$apply" = --apply ] || { echo "Unknown option: $apply" >&2; exit 1; }

counts() {
  supabase db query --remote --read-only --output-format json "
    select
      (select count(*) from public.boards where owner_id = '$user') as boards,
      (select count(*) from public.squares s join public.boards b on b.id = s.board_id
        where b.owner_id = '$user' and s.title <> '') as goals,
      (select count(*) from public.squares s join public.boards b on b.id = s.board_id
        where b.owner_id = '$user' and not s.is_free and s.completed_at is not null) as done,
      (select count(*) from public.squares s join public.boards b on b.id = s.board_id
        where b.owner_id = '$user' and s.photo_caption <> '') as captions,
      (select count(*) from storage.objects
        where bucket_id = 'photos' and name like '$user/%') as photos,
      (select count(*) from private.sent_notices where about = '$user'
        and split_part(key, ':', 1) in ('goal', 'bingo', 'blackout')) as notices,
      (select count(*) from public.cheers c join public.boards b on b.id = c.board_id
        where b.owner_id = '$user') as cheers" 2>/dev/null |
    python3 -c 'import json, sys; d = json.load(sys.stdin); r = (d["rows"] if isinstance(d, dict) else d)[0]; print("  " + ", ".join(f"{k} {v}" for k, v in r.items()))'
}

echo "Now:"
counts
if [ "$apply" != --apply ]; then
  echo "Nothing changed. Add --apply to clear done marks, captions, photos and notices."
  exit 0
fi

scripts/backup-db.sh | tail -1
sql="$(mktemp)"
trap 'rm -f "$sql"' EXIT
sed "s/__USER_ID__/$user/g" scripts/reset-progress.sql > "$sql"
supabase db query --remote --yes -f "$sql" >/dev/null
folder="ss:///photos/$user/"
files="$(supabase storage ls --experimental --remote --output-format json -r "$folder" 2>/dev/null |
  python3 -c 'import json, sys; print(len(json.load(sys.stdin)["paths"]))')"
if [ "$files" != 0 ]; then
  supabase storage rm --experimental --remote --yes -r "$folder" >/dev/null
fi

echo "After:"
counts
