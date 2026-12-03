-- Invite codes: only yours to read, and not to be guessed.
--
-- Two gaps in the first migration, closed here.
--
-- 1. Friends could read each other's invite code. `profiles` was readable in
--    full, and a friend's row is visible, so their code came with it. A friend
--    could pass your code on, and someone you removed could use it to come
--    back. Now the app's role can read only a profile's id, name and creation
--    date, and your own code comes from `my_friend_code()`.
--
-- 2. Nothing limited guessing. `accept_invite` could be called as fast as the
--    server would answer. `enter_invite_code` replaces it: after ten wrong
--    codes in an hour it stops answering until the hour has passed.
--
--    It answers with a result instead of raising an error, because a wrong
--    guess has to be written down, and an error would undo the write.

-- ---------------------------------------------------------------------------
-- 1. Your invite code is yours alone to read
-- ---------------------------------------------------------------------------

revoke select on public.profiles from authenticated;
grant select (id, display_name, created_at) on public.profiles to authenticated;

-- The caller's own code. Takes no argument, so there is nobody else's to ask for.
create function public.my_friend_code() returns text
language sql stable security definer
set search_path = ''
as $$
  select friend_code from public.profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- 2. A limit on wrong codes
-- ---------------------------------------------------------------------------

-- One row per wrong code: who and when, never the code that was typed. Rows
-- are removed once they are an hour old, and go with the account.
create table private.invite_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index invite_attempts_user_idx on private.invite_attempts (user_id);
create index invite_attempts_time_idx on private.invite_attempts (attempted_at);

alter table private.invite_attempts enable row level security;
revoke all on table private.invite_attempts from public, anon, authenticated;

-- Become friends with whoever owns the code. Sharing your code is your
-- consent; entering it is theirs. Answers with one of:
--   {"result": "friends", "friend_id": "<their id>"}
--   {"result": "unknown-code"}   nobody has that code (counted)
--   {"result": "own-code"}       it is the caller's own
--   {"result": "too-many"}       ten wrong codes in the last hour; nothing was looked up
create function public.enter_invite_code(code text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  friend uuid;
  wrong_codes integer;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;

  -- One call at a time per person, so codes sent all at once can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));

  delete from private.invite_attempts where attempted_at < now() - interval '1 hour';

  select count(*) into wrong_codes from private.invite_attempts where user_id = me;
  if wrong_codes >= 10 then
    return jsonb_build_object('result', 'too-many');
  end if;

  select id into friend from public.profiles where friend_code = upper(trim(code));
  if friend is null then
    insert into private.invite_attempts (user_id) values (me);
    return jsonb_build_object('result', 'unknown-code');
  end if;
  if friend = me then
    return jsonb_build_object('result', 'own-code');
  end if;

  insert into public.friendships (user_a, user_b)
  values (least(me, friend), greatest(me, friend))
  on conflict do nothing;

  return jsonb_build_object('result', 'friends', 'friend_id', friend);
end;
$$;

-- The function it replaces had no limit, so it goes.
drop function public.accept_invite(text);

revoke all on function public.my_friend_code() from public, anon, authenticated;
revoke all on function public.enter_invite_code(text) from public, anon, authenticated;
grant execute on function public.my_friend_code() to authenticated;
grant execute on function public.enter_invite_code(text) to authenticated;
