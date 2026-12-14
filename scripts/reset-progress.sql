-- Clears one account's progress, keeping its goals: every done mark and every photo caption
-- goes, and so does the record of which goals, bingos and blackouts its friends were told
-- about, so they hear about them again. Cheers, friends, free squares and the card's name stay.
-- The photo files are in Storage, which SQL can't reach: scripts/reset-progress.sh removes them.
--
-- Run by scripts/reset-progress.sh, which puts the account's id in place of __USER_ID__.
-- Tested by supabase/tests/reset-progress.dbtest.mjs.
begin;

update public.squares s
set completed_at = null, photo_caption = ''
from public.boards b
where b.id = s.board_id
  and b.owner_id = '__USER_ID__'
  and not s.is_free
  and (s.completed_at is not null or s.photo_caption <> '');

delete from private.sent_notices
where about = '__USER_ID__'
  and split_part(key, ':', 1) in ('goal', 'bingo', 'blackout');

commit;
