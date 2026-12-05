-- Telling the person who runs the app that a friend was reported.
--
-- A report sat in `private.reports` until someone ran a query. Now the
-- `report-email` Edge Function emails each one. The database's part:
--
-- 1. `private.reports.emailed_at`: when a report's email went. Null: not yet.
-- 2. `reports_to_email` hands the server the reports still to send;
--    `mark_report_emailed` records one as sent. Server only: they are the
--    one way a report is read.
-- 3. `report_friend` is as before, except that reporting the same friend
--    again makes the report unsent, so the new one is emailed too.
--
-- Reports already kept have no `emailed_at`, so the first call sends them.

alter table private.reports add column emailed_at timestamptz;

-- The reports whose email has not gone, oldest first, at most twenty a call:
-- [{ reporter, reporter_name, reported, reason, reported_at, snapshot }].
create function public.reports_to_email() returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(waiting) order by waiting.reported_at), '[]'::jsonb)
  from (
    select r.reporter,
           coalesce(p.display_name, '') as reporter_name,
           r.reported,
           r.reason,
           r.reported_at,
           r.snapshot
    from private.reports r
    left join public.profiles p on p.id = r.reporter
    where r.emailed_at is null
    order by r.reported_at
    limit 20
  ) waiting;
$$;

-- Records that this report's email went. `reported_at` has to match: if the
-- same friend was reported again meanwhile, that newer report is still unsent.
create function public.mark_report_emailed(
  reporter uuid,
  reported uuid,
  reported_at timestamptz
) returns void
language sql security definer
set search_path = ''
as $$
  update private.reports r
  set emailed_at = now()
  where r.reporter = mark_report_emailed.reporter
    and r.reported = mark_report_emailed.reported
    and r.reported_at = mark_report_emailed.reported_at;
$$;

-- Reports a friend. Only a friend can be reported: theirs is the only
-- content the caller can see. Reporting again replaces the report and makes
-- it unsent.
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

revoke all on function public.reports_to_email() from public, anon, authenticated;
revoke all on function public.mark_report_emailed(uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.reports_to_email() to service_role;
grant execute on function public.mark_report_emailed(uuid, uuid, timestamptz) to service_role;
