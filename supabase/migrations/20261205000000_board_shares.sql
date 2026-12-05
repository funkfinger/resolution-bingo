-- Share a board as a web page (docs/features/share-board.md).
--
-- The rule so far: you see your own data and your friends' data, nothing
-- else, and someone not signed in sees nothing at all. A share link is a
-- door in that rule, opened on purpose by a board's owner: anyone holding
-- the link's id can read that one board, through one function, and only
-- what the page draws. Nothing else here is opened to someone not signed in.
--
-- Additive: no existing table, column, policy or function changes, so code
-- that knows nothing of sharing carries on as before.

-- One link per board. The id is the secret: a random uuid's 122 random bits,
-- written as 22 URL-safe characters. Making a new link replaces the row, so
-- the old id stops working; so does removing the row. It goes with the board,
-- and so with the account.
create table private.board_shares (
  board_id uuid primary key references public.boards (id) on delete cascade,
  share_id text not null unique check (share_id ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);

alter table private.board_shares enable row level security;
revoke all on table private.board_shares from public, anon, authenticated;

create function private.new_share_id() returns text
language sql volatile
set search_path = ''
as $$
  select translate(rtrim(encode(uuid_send(gen_random_uuid()), 'base64'), '='), '+/', '-_');
$$;

-- Makes a link for one of my boards and returns its id. A board that already
-- has one gets a new one, and the old one stops working.
create function public.share_my_board(board uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  fresh text;
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from public.boards b where b.id = board and b.owner_id = me) then
    raise exception 'Not one of your boards' using errcode = '42501';
  end if;

  insert into private.board_shares (board_id, share_id)
    values (board, private.new_share_id())
    on conflict (board_id) do update
      set share_id = excluded.share_id, created_at = now()
    returning share_id into fresh;
  return fresh;
end;
$$;

-- The id of my board's link, or null when it isn't shared. Null too for a
-- board that isn't mine: nobody learns another person's link from here.
create function public.my_board_share(board uuid) returns text
language sql stable security definer
set search_path = ''
as $$
  select s.share_id
  from private.board_shares s
  join public.boards b on b.id = s.board_id
  where s.board_id = board and b.owner_id = auth.uid();
$$;

-- Stops sharing one of my boards. The link stops working at once. Quietly
-- does nothing for a board that isn't shared or isn't mine.
create function public.stop_sharing_my_board(board uuid) returns void
language sql volatile security definer
set search_path = ''
as $$
  delete from private.board_shares s
  using public.boards b
  where s.board_id = board and b.id = s.board_id and b.owner_id = auth.uid();
$$;

-- The one thing someone not signed in can ask for: the board behind a share
-- id, as the page draws it. The board's title (empty until named), its year,
-- and each square that has a goal or is free: where it sits, its words,
-- whether it is done, whether it is free. No names, no ids, no dates, no
-- cheers. Null for an id that matches nothing, whatever the reason.
create function public.shared_board(share_id text) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', b.title,
    'year', b.year,
    'squares', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', q.position,
        'title', q.title,
        'done', q.completed_at is not null,
        'is_free', q.is_free
      ) order by q.position)
      from public.squares q
      where q.board_id = b.id and (q.title <> '' or q.is_free)
    ), '[]'::jsonb)
  )
  from private.board_shares s
  join public.boards b on b.id = s.board_id
  where s.share_id = shared_board.share_id;
$$;

revoke all on function private.new_share_id() from public, anon, authenticated;
revoke all on function public.share_my_board(uuid) from public, anon, authenticated;
revoke all on function public.my_board_share(uuid) from public, anon, authenticated;
revoke all on function public.stop_sharing_my_board(uuid) from public, anon, authenticated;
revoke all on function public.shared_board(text) from public, anon, authenticated;
grant execute on function public.share_my_board(uuid) to authenticated;
grant execute on function public.my_board_share(uuid) to authenticated;
grant execute on function public.stop_sharing_my_board(uuid) to authenticated;
-- The door. Signed in or not, the id is what lets you through.
grant execute on function public.shared_board(text) to anon, authenticated;
