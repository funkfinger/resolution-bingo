-- Board titles: a name the owner gives their board, e.g. "Funkfinger's Goals 2027".
-- Empty means not named yet; the app shows a default.

alter table public.boards
  add column title text not null default '' check (char_length(title) <= 30);

-- Owners can rename their boards. The title is the only thing about a board
-- that can change: who owns it and its year stay as created.
grant update (title) on public.boards to authenticated;

create policy "rename your own boards" on public.boards
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
