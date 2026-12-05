-- A finished goal is news too, and each friend's news can be turned down.
--
-- 1. `private.notice_choices`: what one person wants to hear about one
--    friend: their finished goals, their bingos, their blackouts. No row
--    means all three. `my_notice_choices` reads the caller's own;
--    `set_notice_choice` changes one.
-- 2. `claim_notice` learns a fourth kind, `goal`, and leaves out of a goal,
--    a bingo or a blackout anyone who has turned that off for the sender.
--
-- The app already on phones asks only for `cheer`, `friend` and `bingo`,
-- and those answer as before for anyone who has changed nothing.

-- ---------------------------------------------------------------------------
-- 1. What I want to hear about each friend
-- ---------------------------------------------------------------------------

-- One row per (listener, friend) that has changed something. It goes with
-- either account, and with the friendship.
create table private.notice_choices (
  listener uuid not null references auth.users (id) on delete cascade,
  about uuid not null references auth.users (id) on delete cascade,
  goals boolean not null default true,
  bingos boolean not null default true,
  blackouts boolean not null default true,
  primary key (listener, about),
  check (listener <> about)
);
create index notice_choices_about_idx on private.notice_choices (about);

alter table private.notice_choices enable row level security;
revoke all on table private.notice_choices from public, anon, authenticated;

-- The caller's own choices, one per friend they have changed something for:
-- [{ "friend": uuid, "goals": bool, "bingos": bool, "blackouts": bool }].
create function public.my_notice_choices() returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'friend', c.about, 'goals', c.goals, 'bingos', c.bingos, 'blackouts', c.blackouts
      )
      order by c.about
    ),
    '[]'::jsonb
  )
  from private.notice_choices c
  where c.listener = auth.uid();
$$;

-- Turns one kind of news about one friend on or off, for the caller.
-- `news` is 'goals', 'bingos' or 'blackouts'. Only about a friend.
create function public.set_notice_choice(friend uuid, news text, wanted boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if news is null or news not in ('goals', 'bingos', 'blackouts') or wanted is null then
    raise exception 'Not a kind of news' using errcode = '22023';
  end if;
  if friend is null or friend = me or not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then
    raise exception 'Not a friend' using errcode = '42501';
  end if;

  insert into private.notice_choices as kept (listener, about, goals, bingos, blackouts)
    values (
      me,
      friend,
      news <> 'goals' or wanted,
      news <> 'bingos' or wanted,
      news <> 'blackouts' or wanted
    )
    on conflict on constraint notice_choices_pkey do update set
      goals = case when news = 'goals' then wanted else kept.goals end,
      bingos = case when news = 'bingos' then wanted else kept.bingos end,
      blackouts = case when news = 'blackouts' then wanted else kept.blackouts end;
end;
$$;

-- When a friendship ends, however it ends, what the two chose about each
-- other goes with it: friends again later start from everything on.
create function private.forget_notice_choices() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from private.notice_choices
  where (listener = old.user_a and about = old.user_b)
     or (listener = old.user_b and about = old.user_a);
  return old;
end;
$$;

create trigger forget_notice_choices
  after delete on public.friendships
  for each row execute function private.forget_notice_choices();

-- ---------------------------------------------------------------------------
-- 2. Announcing: a finished goal, and each friend's choices
-- ---------------------------------------------------------------------------

-- The squares of one of the twelve lines: five rows, five columns, two diagonals.
create function private.line_spots(line integer) returns integer[]
language sql immutable
set search_path = ''
as $$
  select case
    when line < 5 then array(select line * 5 + step from generate_series(0, 4) step)
    when line < 10 then array(select (line - 5) + step * 5 from generate_series(0, 4) step)
    when line = 10 then array[0, 6, 12, 18, 24]
    else array[4, 8, 12, 16, 20]
  end;
$$;

-- Is it true, and is it news? If both, claims the event and answers with the
-- facts for the words and the tokens of the phones to tell. Otherwise null.
--
--   cheer   sender has a cheer on that square of that board. Tells its owner.
--   friend  sender and `other` are friends. Tells `other`. Once per pair.
--   goal    the board is sender's and that square is a goal done within the
--           last hour (a card sent up long after is not news). Claimed once
--           per square. Tells every friend who wants this sender's goals,
--           except those about to hear of the bingo or blackout it made.
--   bingo   the board is sender's. Works out the finished lines itself (every
--           square done or free, at least one done) and claims each line, and
--           the blackout, once. Answers 'blackout' when the whole card is
--           newly full, 'bingo' when a line is newly done. Tells every friend
--           who wants that kind from this sender.
--
-- The Edge Function has already checked who `sender` is. Server only: it
-- hands out push tokens.
create or replace function public.claim_notice(
  sender uuid,
  kind text,
  board uuid default null,
  square integer default null,
  other uuid default null
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  sender_name text;
  facts jsonb;
  recipients uuid[];
  owner uuid;
  goal text;
  mark text;
  spots integer[];
  filled integer;
  done integer;
  fresh_lines integer := 0;
  card_full boolean := false;
  in_line boolean := false;
  tokens jsonb;
begin
  select display_name into sender_name from public.profiles where id = sender;
  if not found then
    return null;
  end if;

  if kind = 'cheer' then
    select b.owner_id, s.title, c.emoji into owner, goal, mark
    from public.cheers c
    join public.boards b on b.id = c.board_id
    join public.squares s on s.board_id = c.board_id and s.position = c.position
    where c.board_id = board and c.position = square and c.from_user = sender;
    if not found or owner = sender then
      return null;
    end if;
    insert into private.sent_notices (key, about)
      values ('cheer:' || board || ':' || square || ':' || sender, sender)
      on conflict do nothing;
    if not found then
      return null;
    end if;
    recipients := array[owner];
    facts := jsonb_build_object('kind', 'cheer', 'goal', goal, 'emoji', mark, 'position', square);

  elsif kind = 'friend' then
    if other is null or other = sender or not exists (
      select 1 from public.friendships
      where user_a = least(sender, other) and user_b = greatest(sender, other)
    ) then
      return null;
    end if;
    insert into private.sent_notices (key, about)
      values ('friend:' || least(sender, other) || ':' || greatest(sender, other), sender)
      on conflict do nothing;
    if not found then
      return null;
    end if;
    recipients := array[other];
    facts := jsonb_build_object('kind', 'friend', 'friend', sender);

  elsif kind = 'goal' then
    select s.title into goal
    from public.squares s
    join public.boards b on b.id = s.board_id
    where s.board_id = board and s.position = square and b.owner_id = sender
      and not s.is_free and btrim(s.title) <> ''
      and s.completed_at > now() - interval '1 hour';
    if not found then
      return null;
    end if;
    insert into private.sent_notices (key, about)
      values ('goal:' || board || ':' || square, sender)
      on conflict do nothing;
    if not found then
      return null;
    end if;

    -- Did it finish a line, or the card? Those have their own, bigger news.
    for line in 0..11 loop
      spots := private.line_spots(line);
      if square = any (spots) then
        select count(*) filter (where s.completed_at is not null or s.is_free) into filled
        from public.squares s
        where s.board_id = board and s.position = any (spots);
        in_line := in_line or filled = 5;
      end if;
    end loop;
    select count(*) filter (where s.completed_at is not null or s.is_free) = 25 into card_full
    from public.squares s
    where s.board_id = board;

    select array_agg(f.id) into recipients
    from (
      select case when user_a = sender then user_b else user_a end as id
      from public.friendships
      where sender in (user_a, user_b)
    ) f
    left join private.notice_choices c on c.listener = f.id and c.about = sender
    where coalesce(c.goals, true)
      and not case
        when card_full then coalesce(c.blackouts, true)
        when in_line then coalesce(c.bingos, true)
        else false
      end;
    facts := jsonb_build_object('kind', 'goal', 'goal', goal, 'friend', sender);

  elsif kind = 'bingo' then
    if not exists (select 1 from public.boards where id = board and owner_id = sender) then
      return null;
    end if;
    for line in 0..11 loop
      spots := private.line_spots(line);
      select count(*) filter (where s.completed_at is not null or s.is_free),
             count(*) filter (where s.completed_at is not null)
        into filled, done
      from public.squares s
      where s.board_id = board and s.position = any (spots);
      if filled = 5 and done >= 1 then
        insert into private.sent_notices (key, about)
          values ('bingo:' || board || ':' || line, sender)
          on conflict do nothing;
        if found then
          fresh_lines := fresh_lines + 1;
        end if;
      end if;
    end loop;

    select count(*) filter (where s.completed_at is not null or s.is_free),
           count(*) filter (where s.completed_at is not null)
      into filled, done
    from public.squares s
    where s.board_id = board;
    if filled = 25 and done >= 1 then
      insert into private.sent_notices (key, about)
        values ('blackout:' || board, sender)
        on conflict do nothing;
      if found then
        facts := jsonb_build_object('kind', 'blackout', 'friend', sender);
      end if;
    end if;
    if facts is null then
      if fresh_lines = 0 then
        return null;
      end if;
      facts := jsonb_build_object('kind', 'bingo', 'friend', sender);
    end if;

    select array_agg(f.id) into recipients
    from (
      select case when user_a = sender then user_b else user_a end as id
      from public.friendships
      where sender in (user_a, user_b)
    ) f
    left join private.notice_choices c on c.listener = f.id and c.about = sender
    where case
      when facts ->> 'kind' = 'blackout' then coalesce(c.blackouts, true)
      else coalesce(c.bingos, true)
    end;

  else
    return null;
  end if;

  select coalesce(jsonb_agg(p.token order by p.token), '[]'::jsonb) into tokens
  from private.push_tokens p
  where p.user_id = any (coalesce(recipients, '{}'));

  return facts || jsonb_build_object('name', sender_name, 'tokens', tokens);
end;
$$;

revoke all on function public.my_notice_choices() from public, anon, authenticated;
revoke all on function public.set_notice_choice(uuid, text, boolean) from public, anon, authenticated;
revoke all on function private.forget_notice_choices() from public, anon, authenticated;
revoke all on function private.line_spots(integer) from public, anon, authenticated;
grant execute on function public.my_notice_choices() to authenticated;
grant execute on function public.set_notice_choice(uuid, text, boolean) to authenticated;
