-- Stand-in for the parts of Supabase the migrations depend on, so they can be
-- tested against plain Postgres. Mirrors Supabase's roles, auth.users and
-- auth.uid(). Never applied to a real Supabase project.

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  -- The server's own role: Edge Functions use it for what no person may do.
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
end
$$;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  raw_user_meta_data jsonb
);

create function auth.uid() returns uuid
language sql stable
as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$;

grant usage on schema public, auth to anon, authenticated, service_role;

-- Supabase grants everything on new public tables to the API roles by default
-- and relies on RLS. Reproduce that, so the tests prove the migrations lock it down.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
