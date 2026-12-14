-- Seal the card (docs/features/seal-the-card.md): a card is set up unsealed, then sealed, and
-- squares are daubed only on a sealed card. A yes or no, not a time: nothing needs when.
--
-- The app keeps to the rule; the server only keeps the state and refuses nothing, so a phone on
-- a build from before sealing (1.2.0) can still mark goals done.

alter table public.boards add column sealed boolean not null default false;

-- Cards that already have a goal done were being played: they start sealed.
update public.boards b
set sealed = true
where exists (
  select 1 from public.squares s where s.board_id = b.id and s.completed_at is not null
);

-- The owner seals and unseals; the existing "rename your own boards" policy limits updates to
-- the owner's own boards.
grant update (sealed) on public.boards to authenticated;
