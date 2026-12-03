-- Removing a friend for good, and reporting one.
--
-- Friends see each other's goals, card name and display name. Anyone who
-- sees something they should not have to needs two things: a way to tell us,
-- and a way to make it stop.
--
-- 1. `remove_friend` ends the friendship, takes away the cheers the two left
--    each other, and gives the caller a new invite code, so the old one
--    cannot be used to come back.
-- 2. `report_friend` writes down who reported whom and why, with a copy of
--    what the reported person's name and card said at that moment, so it can
--    still be looked at if they change it. Reports are in the private schema:
--    nobody the app signs in can read one, not even their own.

-- ---------------------------------------------------------------------------
-- 1. Remove a friend
-- ---------------------------------------------------------------------------

-- Ends the friendship with `other` and answers with the caller's invite code:
-- a new one if there was a friendship to end, the same one if there was not.
create function public.remove_friend(other uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  code text;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;

  delete from public.friendships
  where user_a = least(me, other) and user_b = greatest(me, other);

  if found then
    -- The cheers each left on the other's cards go with the friendship.
    delete from public.cheers c
    using public.boards b
    where b.id = c.board_id
      and ((c.from_user = me and b.owner_id = other) or (c.from_user = other and b.owner_id = me));

    update public.profiles set friend_code = private.new_friend_code() where id = me;
  end if;

  select friend_code into code from public.profiles where id = me;
  return code;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Report a friend
-- ---------------------------------------------------------------------------

-- One report per pair; reporting again replaces it. It goes with the
-- reporter's account. `reported` is not tied to an account, so a report
-- outlives the account it is about.
create table private.reports (
  reporter uuid not null references auth.users (id) on delete cascade,
  reported uuid not null,
  reason text not null check (reason in ('card', 'name', 'other')),
  -- The reported person's name and card as they were when reported.
  snapshot jsonb not null,
  reported_at timestamptz not null default now(),
  primary key (reporter, reported)
);

alter table private.reports enable row level security;
revoke all on table private.reports from public, anon, authenticated;

-- Reports a friend. Only a friend can be reported: theirs is the only
-- content the caller can see.
create function public.report_friend(other uuid, reason text) returns void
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
      set reason = excluded.reason, snapshot = excluded.snapshot, reported_at = now();
end;
$$;

revoke all on function public.remove_friend(uuid) from public, anon, authenticated;
revoke all on function public.report_friend(uuid, text) from public, anon, authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.report_friend(uuid, text) to authenticated;
