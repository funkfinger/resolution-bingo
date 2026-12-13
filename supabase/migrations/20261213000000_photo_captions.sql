-- A caption on a photo (docs/features/square-details.md, "A caption on the photo").
--
-- A short line under a goal's photo, like the strip under a Polaroid. It belongs to the
-- square, kept beside its goal, so it syncs and moves by the same rules. Empty when there is
-- none. The app shows it only where it shows the photo.
--
-- Additive: one column with a default. A build that knows nothing of captions leaves it as it
-- is when it saves a square (it names only the columns it sends). Two functions are replaced
-- with the same arguments, so builds already out keep calling them:
--
-- 1. swap_squares moves a caption with its square, on the server, so a swap from a build
--    without captions moves them too.
-- 2. report_friend copies each photo's caption into the report, beside the photo's name.

alter table public.squares
  add column photo_caption text not null default ''
    constraint squares_photo_caption_length check (char_length(photo_caption) <= 80);

-- Only the owner can write it, by the rules already on squares; this lets the column be sent.
grant update (photo_caption) on public.squares to authenticated;

-- As in 20261212000000, with the captions taken along. The app says nothing about captions:
-- each place gets the caption that was on the other.
create or replace function public.swap_squares(
  board uuid,
  a integer,
  b integer,
  a_title text,
  a_completed_at timestamptz,
  a_free boolean,
  b_title text,
  b_completed_at timestamptz,
  b_free boolean
) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  now_a record;
  now_b record;
  moved public.cheers[];
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from public.boards bd where bd.id = board and bd.owner_id = me) then
    raise exception 'Not your card' using errcode = '42501';
  end if;
  if a = b or a not between 0 and 24 or b not between 0 and 24 then
    raise exception 'Two different places on the card' using errcode = '22023';
  end if;

  -- Both places get a row, so cheers can sit on them, and are held until the end.
  insert into public.squares (board_id, position) values (board, a), (board, b)
    on conflict (board_id, position) do nothing;
  select s.title, s.completed_at, s.is_free, s.photo_caption into now_a
    from public.squares s where s.board_id = board and s.position = a for update;
  select s.title, s.completed_at, s.is_free, s.photo_caption into now_b
    from public.squares s where s.board_id = board and s.position = b for update;

  if now_a.title = a_title and now_a.completed_at is not distinct from a_completed_at
     and now_a.is_free = a_free
     and now_b.title = b_title and now_b.completed_at is not distinct from b_completed_at
     and now_b.is_free = b_free then
    return false;
  end if;

  -- The cheers trade places with their squares. Taken off and put back, since
  -- a friend may have cheered both.
  select array_agg(c) into moved
    from public.cheers c where c.board_id = board and c.position in (a, b);
  delete from public.cheers c where c.board_id = board and c.position in (a, b);

  update public.squares s
    set title = a_title, completed_at = a_completed_at, is_free = a_free,
        photo_caption = now_b.photo_caption
    where s.board_id = board and s.position = a;
  update public.squares s
    set title = b_title, completed_at = b_completed_at, is_free = b_free,
        photo_caption = now_a.photo_caption
    where s.board_id = board and s.position = b;

  insert into public.cheers (board_id, position, from_user, emoji, created_at)
    select m.board_id, case when m.position = a then b else a end, m.from_user, m.emoji, m.created_at
    from unnest(moved) m;

  -- Notices kept by place go with their square. Two steps, since a key can't
  -- take the other's while it is still there.
  update private.sent_notices n
    set key = 'moving:' || n.key
    where n.key in ('goal:' || board || ':' || a, 'goal:' || board || ':' || b)
       or n.key like 'cheer:' || board || ':' || a || ':%'
       or n.key like 'cheer:' || board || ':' || b || ':%';
  update private.sent_notices n
    set key = case
      when n.key = 'moving:goal:' || board || ':' || a then 'goal:' || board || ':' || b
      when n.key = 'moving:goal:' || board || ':' || b then 'goal:' || board || ':' || a
      when n.key like 'moving:cheer:' || board || ':' || a || ':%'
        then 'cheer:' || board || ':' || b
             || substr(n.key, length('moving:cheer:' || board || ':' || a) + 1)
      else 'cheer:' || board || ':' || a
             || substr(n.key, length('moving:cheer:' || board || ':' || b) + 1)
    end
    where n.key like 'moving:%';

  return true;
end;
$$;

-- As in 20261206010000, with each photo's caption.
create or replace function public.report_friend(other uuid, reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  seen jsonb;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, other) and user_b = greatest(me, other)
  ) then
    raise exception 'Not one of your friends' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'name', p.display_name,
    'boards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'year', b.year,
        'title', b.title,
        'goals', coalesce((
          select jsonb_agg(s.title order by s.position)
          from public.squares s
          where s.board_id = b.id and s.title <> ''
        ), '[]'::jsonb),
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object(
            'square', f.position,
            'goal', coalesce(s.title, ''),
            'caption', coalesce(s.photo_caption, ''),
            'file', f.name
          ) order by f.position)
          from (
            select o.name,
                   replace(split_part(o.name, '/', 3), '.jpg', '')::smallint as position
            from storage.objects o
            where o.bucket_id = 'photos'
              -- Only well-formed names of theirs, so the casts above are safe.
              and private.photo_owner(o.name) = p.id
              and split_part(o.name, '/', 2) = b.id::text
          ) f
          left join public.squares s on s.board_id = b.id and s.position = f.position
        ), '[]'::jsonb)
      ) order by b.year)
      from public.boards b
      where b.owner_id = p.id
    ), '[]'::jsonb)
  ) into seen
  from public.profiles p
  where p.id = other;

  insert into private.reports (reporter, reported, reason, snapshot)
    values (me, other, report_friend.reason, seen)
    on conflict (reporter, reported) do update
      set reason = excluded.reason,
          snapshot = excluded.snapshot,
          reported_at = now(),
          emailed_at = null;
end;
$$;
