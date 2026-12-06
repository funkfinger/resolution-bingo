-- Reporting a friend's photo.
--
-- Friends can now see the photo on a goal that is done, so a photo is
-- something a person may need to tell us about. Two changes to reports:
--
-- 1. A new reason, 'photo'.
-- 2. The copy kept with every report now also says which squares of each
--    card had a photo, and under what name the file is kept, so whoever looks
--    at the report knows where to look. It is a list of names, not the
--    pictures: SQL cannot copy a file. If the person takes the photo off
--    before anyone looks, it is gone.
--
-- Photos on goals since marked not done are listed too. The app hides them,
-- but they are still in the account and a friend's phone could still open
-- them.

alter table private.reports
  drop constraint reports_reason_check,
  add constraint reports_reason_check check (reason in ('card', 'photo', 'name', 'other'));

-- As before (20261204010000), with 'photos' added to each card.
create or replace function public.report_friend(other uuid, reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  seen jsonb;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, other) and user_b = greatest(me, other)
  ) then
    raise exception 'Not one of your friends' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'name', p.display_name,
    'boards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'year', b.year,
        'title', b.title,
        'goals', coalesce((
          select jsonb_agg(s.title order by s.position)
          from public.squares s
          where s.board_id = b.id and s.title <> ''
        ), '[]'::jsonb),
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object(
            'square', f.position,
            'goal', coalesce(s.title, ''),
            'file', f.name
          ) order by f.position)
          from (
            select o.name,
                   replace(split_part(o.name, '/', 3), '.jpg', '')::smallint as position
            from storage.objects o
            where o.bucket_id = 'photos'
              -- Only well-formed names of theirs, so the casts above are safe.
              and private.photo_owner(o.name) = p.id
              and split_part(o.name, '/', 2) = b.id::text
          ) f
          left join public.squares s on s.board_id = b.id and s.position = f.position
        ), '[]'::jsonb)
      ) order by b.year)
      from public.boards b
      where b.owner_id = p.id
    ), '[]'::jsonb)
  ) into seen
  from public.profiles p
  where p.id = other;

  insert into private.reports (reporter, reported, reason, snapshot)
    values (me, other, report_friend.reason, seen)
    on conflict (reporter, reported) do update
      set reason = excluded.reason,
          snapshot = excluded.snapshot,
          reported_at = now(),
          emailed_at = null;
end;
$$;
