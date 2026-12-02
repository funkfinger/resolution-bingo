-- Apple's refresh token, kept so "Delete my account" can tell Apple without
-- asking the person to go through Apple's sheet a second time.
--
-- When someone signs in with Apple, the `apple-token` Edge Function swaps the
-- sheet's one-time code for a refresh token and stores it here. When they
-- delete their account, the `delete-account` function reads it back and
-- revokes it with Apple, which takes the app off their Sign in with Apple
-- list. The row goes with the account (on delete cascade).
--
-- The table is in the private schema, which the API does not expose, and no
-- role the app uses can touch it. The only ways in are the two functions
-- below, and each only ever acts on the caller's own row. A token is no use
-- to anyone without the app's Apple key, which only the Edge Functions have;
-- even so, nobody can read another person's.

create table private.apple_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null check (char_length(refresh_token) between 1 and 4096),
  updated_at timestamptz not null default now()
);

alter table private.apple_tokens enable row level security;
revoke all on table private.apple_tokens from public, anon, authenticated;

-- Keeps the caller's token, replacing any earlier one.
create function public.save_apple_refresh_token(token text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  insert into private.apple_tokens (user_id, refresh_token)
    values (me, token)
    on conflict (user_id) do update
      set refresh_token = excluded.refresh_token, updated_at = now();
end;
$$;

-- The caller's own token, or null if none was kept. Takes no argument, so
-- there is nobody else's to ask for.
create function public.my_apple_refresh_token() returns text
language sql stable security definer
set search_path = ''
as $$
  select refresh_token from private.apple_tokens where user_id = auth.uid();
$$;

revoke all on function public.save_apple_refresh_token(text) from public, anon, authenticated;
revoke all on function public.my_apple_refresh_token() from public, anon, authenticated;
grant execute on function public.save_apple_refresh_token(text) to authenticated;
grant execute on function public.my_apple_refresh_token() to authenticated;
