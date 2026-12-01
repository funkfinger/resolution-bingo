-- Delete my account: a signed-in person removes their own account for good.
--
-- The app only holds the publishable key, which cannot delete an auth user,
-- so this function does it with its owner's rights. It takes no argument:
-- the only account it can ever delete is the caller's own.
--
-- Everything a person owns hangs off auth.users with "on delete cascade"
-- (see the first migration): their profile (name and invite code), boards,
-- squares, friendships, the cheers they gave and the cheers on their squares.
-- Deleting the one auth.users row therefore removes all of it. On Supabase
-- the same delete also removes their sessions and sign-in identities.

create function public.delete_my_account() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  -- Deleting an account that is already gone is not an error, so a retry
  -- after a dropped connection still succeeds.
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
