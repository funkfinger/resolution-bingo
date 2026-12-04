-- Notifications: the phones to tell, and what has already been said.
--
-- A phone that has said yes hands its push token to `save_push_token`. When
-- something worth telling happens (a cheer, a new friend, a bingo) the app
-- asks the `notify` Edge Function to say so. The function asks
-- `claim_notice` whether it is true and whether it has been said before, and
-- gets back who to tell. Each event is claimed once, for good, so asking
-- twice tells nobody twice.
--
-- Push tokens are in the private schema, which the API does not expose, and
-- no role the app uses can read them: a token is all it takes to send to a
-- phone. Only `claim_notice` hands them out, and only the server's own role
-- may call it.

-- ---------------------------------------------------------------------------
-- 1. Push tokens
-- ---------------------------------------------------------------------------

-- One row per phone. A phone belongs to whoever signed in on it last.
create table private.push_tokens (
  token text primary key check (char_length(token) between 1 and 255),
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on private.push_tokens (user_id);

alter table private.push_tokens enable row level security;
revoke all on table private.push_tokens from public, anon, authenticated;

-- Keeps this phone's token against the caller. If someone else was signed in
-- on the phone before, it stops being theirs.
create function public.save_push_token(token text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  insert into private.push_tokens as kept (token, user_id)
    values (save_push_token.token, me)
    on conflict on constraint push_tokens_pkey do update
      set user_id = excluded.user_id, updated_at = now();
end;
$$;

-- Forgets one of the caller's own tokens: notifications turned off, or signing out.
create function public.remove_push_token(token text) returns void
language sql security definer
set search_path = ''
as $$
  delete from private.push_tokens
  where push_tokens.token = remove_push_token.token and user_id = auth.uid();
$$;

-- Forgets a token the push service says is no longer registered. Server only.
create function public.forget_push_token(token text) returns void
language sql security definer
set search_path = ''
as $$
  delete from private.push_tokens where push_tokens.token = forget_push_token.token;
$$;

-- ---------------------------------------------------------------------------
-- 2. What has already been said
-- ---------------------------------------------------------------------------

-- One row per event announced. `about` is whoever did the thing; the row goes
-- with their account.
create table private.sent_notices (
  key text primary key,
  about uuid not null references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index sent_notices_about_idx on private.sent_notices (about);

alter table private.sent_notices enable row level security;
revoke all on table private.sent_notices from public, anon, authenticated;

-- Is it true, and is it news? If both, claims the event and answers with the
-- facts for the words and the tokens of the phones to tell. Otherwise null.
--
--   cheer   sender has a cheer on that square of that board. Tells its owner.
--   friend  sender and `other` are friends. Tells `other`. Once per pair.
--   bingo   the board is sender's. Works out the finished lines itself (every
--           square done or free, at least one done) and claims each line, and
--           the blackout, once. Tells every friend. Answers 'blackout' when
--           the whole card is newly full, 'bingo' when a line is newly done.
--
-- The Edge Function has already checked who `sender` is. Server only: it
-- hands out push tokens.
create function public.claim_notice(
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

  elsif kind = 'bingo' then
    if not exists (select 1 from public.boards where id = board and owner_id = sender) then
      return null;
    end if;
    -- Twelve lines: five rows, five columns, two diagonals.
    for line in 0..11 loop
      spots := case
        when line < 5 then array(select line * 5 + step from generate_series(0, 4) step)
        when line < 10 then array(select (line - 5) + step * 5 from generate_series(0, 4) step)
        when line = 10 then array[0, 6, 12, 18, 24]
        else array[4, 8, 12, 16, 20]
      end;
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

    select array_agg(case when user_a = sender then user_b else user_a end) into recipients
    from public.friendships
    where sender in (user_a, user_b);

  else
    return null;
  end if;

  select coalesce(jsonb_agg(p.token order by p.token), '[]'::jsonb) into tokens
  from private.push_tokens p
  where p.user_id = any (coalesce(recipients, '{}'));

  return facts || jsonb_build_object('name', sender_name, 'tokens', tokens);
end;
$$;

revoke all on function public.save_push_token(text) from public, anon, authenticated;
revoke all on function public.remove_push_token(text) from public, anon, authenticated;
revoke all on function public.forget_push_token(text) from public, anon, authenticated;
revoke all on function public.claim_notice(uuid, text, uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.save_push_token(text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;
grant execute on function public.forget_push_token(text) to service_role;
grant execute on function public.claim_notice(uuid, text, uuid, integer, uuid) to service_role;
