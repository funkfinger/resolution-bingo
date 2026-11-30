-- Free squares: a square with no goal that counts toward bingos as it is.

alter table public.squares
  add column is_free boolean not null default false,
  add constraint free_squares_have_no_goal
    check (not is_free or (title = '' and completed_at is null));

-- Owners choose which of their squares are free. Everything else about who
-- can see and change squares is unchanged.
grant update (is_free) on public.squares to authenticated;
