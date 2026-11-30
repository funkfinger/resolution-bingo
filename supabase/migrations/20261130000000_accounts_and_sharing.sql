-- Accounts, boards on the server, mutual friends and cheers.
--
-- Visibility rule for everything here: you can see your own data and your
-- friends' data, nothing else. Friendship is always mutual: one row per pair.

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Ten hex characters (40 bits). Shared as an invite; not a secret for life,
-- the owner can regenerate it.
create function private.new_friend_code() returns text
language sql volatile
set search_path = ''
as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  friend_code text not null unique default private.new_friend_code(),
  created_at timestamptz not null default now()
);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  year smallint not null check (year between 2024 and 2100),
  created_at timestamptz not null default now(),
  unique (owner_id, year)
);

-- A square row exists only once it has been touched; missing rows are empty.
create table public.squares (
  board_id uuid not null references public.boards (id) on delete cascade,
  position smallint not null check (position between 0 and 24),
  title text not null default '' check (char_length(title) <= 60),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (board_id, position),
  constraint empty_squares_are_not_completed check (completed_at is null or title <> '')
);

-- One row per pair, smaller id first, so a friendship can't exist twice.
create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint ordered_pair check (user_a < user_b)
);
create index friendships_user_b_idx on public.friendships (user_b);

-- One cheer per friend per square. Allowed before completion (encouragement)
-- and after (celebration).
create table public.cheers (
  board_id uuid not null,
  position smallint not null,
  from_user uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🎉', '👏', '❤️', '🔥', '💪')),
  created_at timestamptz not null default now(),
  primary key (board_id, position, from_user),
  foreign key (board_id, position) references public.squares (board_id, position) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Lives outside the API-exposed schema and only answers for the caller, so it
-- can't be used to probe other people's friendships.
create function private.is_friend(other uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_a = least((select auth.uid()), other)
      and user_b = greatest((select auth.uid()), other)
  );
$$;

create function private.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger squares_touch_updated_at
  before update on public.squares
  for each row execute function private.touch_updated_at();

-- Every new account gets a profile.
create function private.handle_new_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 40));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- API functions
-- ---------------------------------------------------------------------------

-- Become friends with whoever owns the code. Sharing your code is your
-- consent; entering it is theirs. Returns the new friend's id.
create function public.accept_invite(code text) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  friend uuid;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;

  select id into friend from public.profiles where friend_code = upper(trim(code));
  if friend is null then
    raise exception 'No one has that invite code' using errcode = 'P0002';
  end if;
  if friend = me then
    raise exception 'That is your own invite code' using errcode = '22023';
  end if;

  insert into public.friendships (user_a, user_b)
  values (least(me, friend), greatest(me, friend))
  on conflict do nothing;

  return friend;
end;
$$;

-- Invalidate the old invite code, e.g. after sharing it too widely.
create function public.regenerate_friend_code() returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  fresh text;
begin
  update public.profiles
  set friend_code = private.new_friend_code()
  where id = auth.uid()
  returning friend_code into fresh;
  return fresh;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: start from nothing, grant only what the app uses.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant usage on schema private to authenticated;
grant execute on function private.is_friend(uuid) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.regenerate_friend_code() to authenticated;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select, insert on public.boards to authenticated;

grant select, insert on public.squares to authenticated;
grant update (title, completed_at) on public.squares to authenticated;

grant select, delete on public.friendships to authenticated;

grant select, insert, delete on public.cheers to authenticated;
grant update (emoji) on public.cheers to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.boards enable row level security;
alter table public.squares enable row level security;
alter table public.friendships enable row level security;
alter table public.cheers enable row level security;

create policy "see yourself and your friends" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_friend(id));

create policy "edit your own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "see your boards and your friends' boards" on public.boards
  for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_friend(owner_id));

create policy "create your own boards" on public.boards
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- Squares follow their board: readable if the board is, writable by its owner.
create policy "see squares on boards you can see" on public.squares
  for select to authenticated
  using (exists (select 1 from public.boards b where b.id = board_id));

create policy "add squares to your own boards" on public.squares
  for insert to authenticated
  with check (
    exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid()))
  );

create policy "edit squares on your own boards" on public.squares
  for update to authenticated
  using (
    exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid()))
  );

create policy "see your own friendships" on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

create policy "end your own friendships" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) in (user_a, user_b));

create policy "see cheers on boards you can see" on public.cheers
  for select to authenticated
  using (exists (select 1 from public.boards b where b.id = board_id));

create policy "cheer on your friends' boards" on public.cheers
  for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and exists (
      select 1 from public.boards b where b.id = board_id and private.is_friend(b.owner_id)
    )
  );

create policy "change your own cheers" on public.cheers
  for update to authenticated
  using (from_user = (select auth.uid()))
  with check (from_user = (select auth.uid()));

create policy "remove your own cheers" on public.cheers
  for delete to authenticated
  using (from_user = (select auth.uid()));
