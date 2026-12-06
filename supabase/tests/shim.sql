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

-- Supabase Storage keeps one row per file in storage.objects and asks the
-- database, as the person, whether they may read, add, change or remove it.
-- These are the columns and the grants the photo rules depend on; the files
-- themselves, and the bucket's size and type limits, are Storage's own work
-- and are not stood in for.
create schema storage;

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;

grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
