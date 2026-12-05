#!/usr/bin/env bash
# Takes a full copy of the live database: roles, schema and data.
#
#   scripts/backup-db.sh
#
# Run it before every migration (docs/release.md, "Backups"). The copy goes to
# ~/Backups/funkfinger-bingo/<UTC time>/, outside the repository, readable by
# you only. It holds everyone's data, sign-in tokens included: never commit it,
# never put it anywhere public. Set BACKUP_DIR to keep it somewhere else.
#
# Needs the Supabase CLI, linked to the project, and pg_dump
# (brew install libpq). The CLI would use Docker for this; instead its own dump
# script (--dry-run prints it) is run here with the installed pg_dump. That
# script carries a short-lived password, so it is piped, never printed or kept.
set -euo pipefail

cd "$(dirname "$0")/.."
PATH="/opt/homebrew/opt/libpq/bin:$PATH"
command -v pg_dump >/dev/null || { echo "pg_dump not found. Install it: brew install libpq" >&2; exit 1; }
command -v supabase >/dev/null || { echo "The Supabase CLI is not installed." >&2; exit 1; }

umask 077
root="${BACKUP_DIR:-$HOME/Backups/funkfinger-bingo}"
dir="$root/$(date -u +%Y-%m-%dT%H%MZ)"
mkdir -p "$dir"
chmod 700 "$root" "$dir"

dump() { # dump <file> [flags for supabase db dump]
  local file="$dir/$1"
  shift
  supabase db dump --remote --dry-run "$@" 2>/dev/null | bash > "$file"
  [ -s "$file" ] || { echo "Nothing was written to $file." >&2; exit 1; }
}

dump roles.sql --role-only
dump schema.sql
dump data.sql --data-only --use-copy

echo "Rows in the copy:"
awk '/^COPY /{t=$2; n=0; inb=1; next} inb && /^\\\.$/{if (n > 0) print "  " t, n; inb=0; next} inb{n++}' "$dir/data.sql"
echo "Saved to $dir"
