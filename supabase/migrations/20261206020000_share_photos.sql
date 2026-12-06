-- Photos on a shared card (docs/features/share-board.md, "Photos on a
-- shared card").
--
-- A share link shows a card to anyone who holds it. It has shown no photos.
-- This lets the card's owner turn them on for that link: off to start, off
-- again for a link made after sharing was stopped.
--
-- Nothing in Storage is opened to someone not signed in. The page learns
-- only which squares have a photo; the picture itself comes from an Edge
-- Function that asks `shared_photo` here, as the server, which file a share
-- id and a square stand for. A file's name never reaches the page.
--
-- Additive: one column with a default, two new functions for the owner, one
-- for the server, and one more key in what `shared_board` answers.

alter table private.board_shares add column photos boolean not null default false;

-- Turns photos on or off for my board's link. Answers what it now is, or
-- null when the board isn't shared (or isn't mine): there is no link to set.
create function public.set_my_share_photos(board uuid, shown boolean) returns boolean
language sql volatile security definer
set search_path = ''
as $$
  update private.board_shares s
    set photos = coalesce(shown, false)
  from public.boards b
  where s.board_id = board and b.id = s.board_id and b.owner_id = auth.uid()
  returning s.photos;
$$;

-- My board's link and whether it shows photos, or null when it isn't shared
-- or isn't mine. `my_board_share` stays for the code already on phones.
create function public.my_board_link(board uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('share_id', s.share_id, 'photos', s.photos)
  from private.board_shares s
  join public.boards b on b.id = s.board_id
  where s.board_id = board and b.owner_id = auth.uid();
$$;

-- The file behind one square of a shared card, or null. It answers only for
-- a link that exists and has photos on, a goal that is done, and a file that
-- is really there under the owner's own folder. For the server's role only:
-- the name holds the owner's and the board's ids, which a share link hides.
create function public.shared_photo(share_id text, square integer) returns text
language sql stable security definer
set search_path = ''
as $$
  select o.name
  from private.board_shares s
  join public.boards b on b.id = s.board_id
  join public.squares q on q.board_id = b.id and q.position = square
  join storage.objects o
    on o.bucket_id = 'photos'
   and o.name = b.owner_id::text || '/' || b.id::text || '/' || q.position::text || '.jpg'
  where s.share_id = shared_photo.share_id
    and s.photos
    and q.completed_at is not null
    and q.title <> '';
$$;

-- As before, plus `photos`: where the card has a photo to show. Empty unless
-- the owner turned photos on. Positions only.
create or replace function public.shared_board(share_id text) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', b.title,
    'year', b.year,
    'squares', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', q.position,
        'title', q.title,
        'done', q.completed_at is not null,
        'is_free', q.is_free
      ) order by q.position)
      from public.squares q
      where q.board_id = b.id and (q.title <> '' or q.is_free)
    ), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(q.position order by q.position)
      from public.squares q
      join storage.objects o
        on o.bucket_id = 'photos'
       and o.name = b.owner_id::text || '/' || b.id::text || '/' || q.position::text || '.jpg'
      where s.photos
        and q.board_id = b.id
        and q.completed_at is not null
        and q.title <> ''
    ), '[]'::jsonb)
  )
  from private.board_shares s
  join public.boards b on b.id = s.board_id
  where s.share_id = shared_board.share_id;
$$;

revoke all on function public.set_my_share_photos(uuid, boolean) from public, anon, authenticated;
revoke all on function public.my_board_link(uuid) from public, anon, authenticated;
revoke all on function public.shared_photo(text, integer) from public, anon, authenticated;
grant execute on function public.set_my_share_photos(uuid, boolean) to authenticated;
grant execute on function public.my_board_link(uuid) to authenticated;
-- Not for anyone signed in, and never for someone who isn't.
grant execute on function public.shared_photo(text, integer) to service_role;
