-- Moving squares on a card (`docs/features/move-squares.md`).
--
-- The owner can drag a square to another place; the two squares swap. A
-- square's friends' cheers are kept by its place, and only the friend who
-- left a cheer may change it, so the owner can't move them with the square
-- by themselves. `swap_squares` does the whole swap at once: both squares
-- and the cheers on them.
--
-- The app says what each place should hold after the swap, not "swap". If
-- the server already holds exactly that, nothing happens: a swap sent again
-- (the answer to the first was lost) does not swap back.
--
-- What friends have already been told about a goal, or a cheer on it, is
-- kept by place too (`private.sent_notices`), so that moves along: a done
-- goal moved and daubed again elsewhere isn't news twice. Lines are kept by
-- line, not square, and stay as they are: a move doesn't announce anything.

create function public.swap_squares(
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
  select s.title, s.completed_at, s.is_free into now_a
    from public.squares s where s.board_id = board and s.position = a for update;
  select s.title, s.completed_at, s.is_free into now_b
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
    set title = a_title, completed_at = a_completed_at, is_free = a_free
    where s.board_id = board and s.position = a;
  update public.squares s
    set title = b_title, completed_at = b_completed_at, is_free = b_free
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

revoke all on function public.swap_squares(uuid, integer, integer, text, timestamptz, boolean, text, timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.swap_squares(uuid, integer, integer, text, timestamptz, boolean, text, timestamptz, boolean)
  to authenticated;
