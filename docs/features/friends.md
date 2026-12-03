# Friends

**Status:** building. The invite-code screen and a friend's board (read-only)
are built; cheers are not started. The database side of all three exists already
(`supabase/migrations/20261130000000_accounts_and_sharing.sql`).

## Who and why

Someone with a board who wants a few people they like to see it, and wants to
see theirs. A goal is more fun when a friend knows about it and says "ooh, do
that one", and a bingo is better with someone to celebrate it. Friends are
there to encourage and celebrate, never to compare or keep score.

Friends need an account, so all of this is for signed-in people. The board
itself still works without one.

## Stories

### Become friends with an invite code
- When I'm signed in, I can see my invite code, written so it's easy to read
  out loud or copy down.
- I can send my code to someone with whatever I already use to talk to them
  (the share sheet).
- When a friend gives me their code, I can type it in and we're friends
  straight away, both ways. Nobody has to approve anything.
- I can type the code the way people write codes down: any case, with or
  without spaces or dashes.
- If the code doesn't match anyone, it's my own, or the app can't reach the
  server, I'm told kindly what happened and can try again. It's never my fault.
- My code is mine to give out. Nobody can read it from the server, not even a
  friend, and nobody can find it by guessing: after ten wrong codes in an hour
  the server stops looking codes up for that person until the hour has passed,
  and the app suggests a breather.
- I can see who my friends are, by name.

### See a friend's board
- When I pick a friend, I see their board for this year: their goals, what
  they've done, their free squares and their bingos.
- I can look but not change anything on it.

### Cheer
- On a friend's board, I can leave one emoji on any square with a goal, done
  or not, to encourage or celebrate.
- I can change or take back my cheer.
- On my own board, I can see who cheered which square.

## Done looks like

- Two people can become friends in under a minute with nothing but the app and
  a way to talk to each other.
- Nobody sees a board, a name or a cheer belonging to someone who isn't their
  friend. (The database already enforces this; `supabase/tests/` proves it.)
- Nobody sees an invite code but its owner, and codes can't be guessed in bulk
  (migration `20261203000000_invite_code_privacy.sql`, same tests).
- Nothing about friends nags, ranks or compares.
- Someone who never signs in never sees any of it and loses nothing.

## Out for now

- Removing a friend. The database allows it; there is no button yet.
- Getting a new invite code (`regenerate_friend_code` exists; no button yet).
- Invite links that open the app with the code filled in.
- Choosing or changing your display name.
- Notifications when a friend cheers or gets a bingo.
- Free-text comments, friend suggestions, contact matching, groups.

## Undecided

Listed in the pull request that added this file, to be folded into
`../open-questions.md`.

## Smallest first slices (suggestion)

Each is useful alone and can ship separately, in roughly this order:

1. **Invite codes.** A Friends screen, reached from the board when signed in:
   my code with a share button, a box for a friend's code, and my friends by
   name. No schema change. **Built:** `src/friends/friends-remote.ts` talks to
   the server and `src/components/friends-screen.tsx` is the screen. Tested
   against fakes only; it has not run against the real backend or on a device.
2. **A friend's board**, read-only, opened from the friends list. **Built**
   (2026-12-03): `src/components/friend-board.tsx`. Tapping a friend shows
   their card for this year, daubed in blue, with its name, count and
   bingos; tapping a goal shows it in full. Nothing can be changed. Tested
   against fakes only; not yet seen on a device or against the real server.
3. **Cheers** on a friend's board, and seeing cheers on my own. Emoji only
   (decided 2026-12-03): no written comments, and probably none on free squares.
   Then a **"friends can see it" / private switch** on a board.
4. **Tidying up:** remove a friend, get a new code, set my display name.
5. **Invite links** that open the app with the code filled in.
