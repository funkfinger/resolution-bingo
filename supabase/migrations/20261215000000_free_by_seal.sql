-- Unsealing gives back the empty squares (docs/features/seal-the-card.md). Sealing makes every
-- empty square free and marks it; unsealing turns the marked ones back to empty. A square made
-- free by hand, like the middle one, has no mark and stays free.
--
-- Additive: one column with a default. A build that knows nothing of the mark leaves it as it
-- is when it saves a square (it names only the columns it sends). A square that stops being
-- free loses the mark here, on the server, so such a build can't leave a stale one behind.
-- swap_squares is unchanged: squares move only while a card is unsealed, when nothing is marked.

alter table public.squares add column free_by_seal boolean not null default false;

-- Only the owner can write it, by the rules already on squares; this lets the column be sent.
grant update (free_by_seal) on public.squares to authenticated;

create function private.clear_free_by_seal() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.is_free then
    new.free_by_seal := false;
  end if;
  return new;
end;
$$;

-- Run only by the trigger: nobody calls it.
revoke all on function private.clear_free_by_seal() from public, anon, authenticated;

create trigger squares_free_by_seal_only_on_free
  before insert or update on public.squares
  for each row execute function private.clear_free_by_seal();
