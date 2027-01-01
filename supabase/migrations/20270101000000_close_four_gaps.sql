-- Four gaps from the security check of 2026-12-13, closed on the server.
--
-- 1. Report emails: reporting the same friend over and over, or asking for
--    the emails many times at once, could send an email each time. Now one
--    email a day for a pair, five a day from one reporter, and a report
--    handed to the server is not handed out again while it is being sent.
-- 2. Ex-friends: a friendship ended by deleting its row left the cheers
--    behind, and a cheer could still be announced after the friendship
--    ended. Now the cheers go however it ends, and only a friend's cheer is
--    announced.
-- 3. Photos: an account could be deleted with its photo files left in
--    Storage. Now it is refused until they are gone. (`delete-account` takes
--    them out itself; SQL cannot delete a file.)
-- 4. Push tokens: anyone who learned a phone's token could move it to their
--    own account. Now a token can carry a mark of the phone it came from,
--    and then only that phone can move it.
--
-- Every function the app on phones already calls keeps its name, its
-- arguments and its answer.

-- ---------------------------------------------------------------------------
-- 1. Report emails
-- ---------------------------------------------------------------------------

-- `emailed_at` still says whether this very report has gone. These two say
-- when the pair last had an email, and when the report was last handed over.
alter table private.reports
  add column last_emailed_at timestamptz,
  add column handed_at timestamptz;
update private.reports set last_emailed_at = emailed_at;

-- The reports to email now, oldest first, at most twenty a call, in the same
-- shape as before. Each one handed over is set aside for ten minutes, so two
-- calls at once cannot both send it; if its email fails it is handed over
-- again by the next call after that. A report held back by the daily limits
-- stays kept and unsent, and goes with the next call once the day is up.
create or replace function public.reports_to_email() returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  answer jsonb;
begin
  -- One call at a time, so each sees what the one before handed over.
  perform pg_advisory_xact_lock(hashtext('public.reports_to_email'));

  with recent as (
    select r.reporter, count(*) as emails
    from private.reports r
    where r.last_emailed_at > now() - interval '1 day'
       or r.handed_at > now() - interval '10 minutes'
    group by r.reporter
  ),
  waiting as (
    select r.reporter, r.reported, r.reported_at,
           row_number() over (partition by r.reporter order by r.reported_at, r.reported) as nth
    from private.reports r
    where r.emailed_at is null
      and (r.last_emailed_at is null or r.last_emailed_at <= now() - interval '1 day')
      and (r.handed_at is null or r.handed_at <= now() - interval '10 minutes')
  ),
  chosen as (
    select w.reporter, w.reported
    from waiting w
    left join recent on recent.reporter = w.reporter
    where w.nth + coalesce(recent.emails, 0) <= 5
    order by w.reported_at
    limit 20
  ),
  handed as (
    update private.reports r
    set handed_at = now()
    from chosen
    where r.reporter = chosen.reporter and r.reported = chosen.reported
    returning r.reporter, r.reported, r.reason, r.reported_at, r.snapshot
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'reporter', h.reporter,
        'reporter_name', coalesce(p.display_name, ''),
        'reported', h.reported,
        'reason', h.reason,
        'reported_at', h.reported_at,
        'snapshot', h.snapshot
      )
      order by h.reported_at
    ),
    '[]'::jsonb
  ) into answer
  from handed h
  left join public.profiles p on p.id = h.reporter;

  return answer;
end;
$$;

-- Records that an email went. The pair has had its email for the day even if
-- the friend was reported again meanwhile; that newer report is still unsent.
create or replace function public.mark_report_emailed(
  reporter uuid,
  reported uuid,
  reported_at timestamptz
) returns void
language sql security definer
set search_path = ''
as $$
  update private.reports r
  set last_emailed_at = now(),
      emailed_at = case
        when r.reported_at = mark_report_emailed.reported_at then now()
        else r.emailed_at
      end
  where r.reporter = mark_report_emailed.reporter
    and r.reported = mark_report_emailed.reported;
$$;

-- ---------------------------------------------------------------------------
-- 2. Ex-friends
-- ---------------------------------------------------------------------------

-- When a friendship ends, however it ends, the cheers the two left on each
-- other's cards go with it, as `remove_friend` has always done.
create function private.forget_cheers() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.cheers c
  using public.boards b
  where b.id = c.board_id
    and ((c.from_user = old.user_a and b.owner_id = old.user_b)
      or (c.from_user = old.user_b and b.owner_id = old.user_a));
  return old;
end;
$$;
revoke all on function private.forget_cheers() from public, anon, authenticated;

create trigger forget_cheers
  after delete on public.friendships
  for each row execute function private.forget_cheers();

-- As in 20261204000000, except that a cheer is announced only while its
-- sender and the board's owner are friends.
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
    if not exists (
      select 1 from public.friendships
      where user_a = least(sender, owner) and user_b = greatest(sender, owner)
    ) then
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

-- ---------------------------------------------------------------------------
-- 3. Photos go before the account does
-- ---------------------------------------------------------------------------

-- As in 20261201010000, but refused while any of the caller's photo files are
-- still in the account. The app and `delete-account` both take them out first.
create or replace function public.delete_my_account() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if exists (
    select 1 from storage.objects o
    where o.bucket_id = 'photos' and private.photo_owner(o.name) = me
  ) then
    raise exception 'Photos are still in the account' using errcode = '55000';
  end if;
  -- Deleting an account that is already gone is not an error, so a retry
  -- after a dropped connection still succeeds.
  delete from auth.users where id = me;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Push tokens
-- ---------------------------------------------------------------------------

-- A mark of the phone the token came from: a scrambled code only that phone
-- can work out (`src/notifications/push.ts`). Null: handed over by a version
-- of the app that does not send one.
alter table private.push_tokens
  add column phone text check (char_length(phone) between 32 and 128);

-- Keeps a token against a person. A token someone else holds moves only if it
-- has no mark yet, or the same mark comes with it.
create function private.keep_push_token(me uuid, token text, phone text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  insert into private.push_tokens as kept (token, user_id, phone)
    values (keep_push_token.token, me, keep_push_token.phone)
    on conflict on constraint push_tokens_pkey do update
      set user_id = excluded.user_id,
          phone = coalesce(excluded.phone, kept.phone),
          updated_at = now()
      where kept.user_id = excluded.user_id
         or kept.phone is null
         or kept.phone = excluded.phone;
  if not found then
    raise exception 'That token belongs to another phone' using errcode = '42501';
  end if;
end;
$$;

-- What the app calls now: the token with the phone's mark.
create function public.save_phone_token(token text, phone text) returns void
language sql security definer
set search_path = ''
as $$
  select private.keep_push_token(auth.uid(), save_phone_token.token, save_phone_token.phone);
$$;

-- What earlier versions of the app call. It works as before, except that it
-- cannot take a marked token from someone else.
create or replace function public.save_push_token(token text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.keep_push_token(auth.uid(), save_push_token.token, null);
end;
$$;

revoke all on function private.keep_push_token(uuid, text, text) from public, anon, authenticated;
revoke all on function public.save_phone_token(text, text) from public, anon, authenticated;
grant execute on function public.save_phone_token(text, text) to authenticated;
