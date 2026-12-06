-- A photo on a goal that is done, kept in the account.
--
-- The files are in Supabase Storage, in one bucket nobody can open by address.
-- The rule is the same as for everything else: you see your own and your
-- friends', nothing else. Only the owner can add, replace or remove one.
--
-- A photo's name says whose it is and where it goes:
--
--   <owner's id>/<board's id>/<square, 0 to 24>.jpg
--
-- One name per square, so a goal has one photo and a new one replaces it.
-- Nothing is added to the tables: which squares have a photo is read from the
-- names in the board's folder.
--
-- Not here: removing the files when an account is deleted. Storage does not
-- let SQL delete a file (only its row would go, and the file would stay), so
-- the app removes them through Storage before it deletes the account.

-- ---------------------------------------------------------------------------
-- The bucket
-- ---------------------------------------------------------------------------

-- Private, JPEG only, and no file over 2 MB. The app makes a photo about a
-- fifth of that before sending it; the limit is for anything that isn't the app.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg']);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Whose photo a name says it is. null for any name that is not exactly
-- owner/board/square.jpg, so a strange name belongs to nobody.
create function private.photo_owner(name text) returns uuid
language sql immutable
set search_path = ''
as $$
  select case
    when name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/([0-9]|1[0-9]|2[0-4])\.jpg$'
    then split_part(name, '/', 1)::uuid
  end;
$$;

-- Whether the name is a square on a board the caller owns. Reads boards past
-- row-level security, but only ever answers about the caller's own.
create function private.is_my_photo(name text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  -- The board's id is read only from a name already known to be well formed.
  select case
    when private.photo_owner(name) = (select auth.uid()) then exists (
      select 1 from public.boards b
      where b.id = split_part(name, '/', 2)::uuid
        and b.owner_id = (select auth.uid())
    )
    else false
  end;
$$;

revoke all on function private.photo_owner(text) from public, anon, authenticated;
revoke all on function private.is_my_photo(text) from public, anon, authenticated;
grant execute on function private.photo_owner(text) to authenticated;
grant execute on function private.is_my_photo(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Who can do what
-- ---------------------------------------------------------------------------
-- Storage checks these for every file it is asked about. Someone not signed
-- in has no rule here, so gets nothing.

create policy "see your photos and your friends' photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (
      private.photo_owner(name) = (select auth.uid())
      or private.is_friend(private.photo_owner(name))
    )
  );

create policy "add photos to your own boards" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and private.is_my_photo(name));

-- Replacing a photo is an update of the same name.
create policy "replace photos on your own boards" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and private.is_my_photo(name))
  with check (bucket_id = 'photos' and private.is_my_photo(name));

-- By owner alone, not by board, so nothing of yours can get stuck.
create policy "remove your own photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and private.photo_owner(name) = (select auth.uid()));
