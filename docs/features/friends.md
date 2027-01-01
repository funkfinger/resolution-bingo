# Friends

**Status:** building. Invite codes, a friend's board (read-only) and emoji
cheers are built. Next: notifications, then the friends-can-see switch. The database side of all three exists already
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
  (migration `20261203030000_invite_code_privacy.sql`, same tests; applied 2026-12-03,
  not yet tried from a phone).
- Nothing about friends nags, ranks or compares.
- Someone who never signs in never sees any of it and loses nothing.

## Back to the list from the menu (Jay, 2026-12-15)

On a friend's card, tapping Friends in the bottom menu goes back to the list, as the card's own
back does. Tapping it on the list itself does nothing, as before. Board and Account are
unchanged: a tap on the one you are on still does nothing.

## The look (2026-12-08)

Friends is drawn like Account (`docs/design/design-spec.md` has no artboard for
it, so it follows the screens already built): the darker page, the slab title,
and a box of paper (`SectionBox`) for each of "Your friends", "Your invite
code" and "Got a friend's code?", with small caps labels. The code is in the
slab face, as in the invite dialog. "Share my code", "Add friend" and "Try
again" are the app's `ActionButton` (which gained `disabled` for "Add friend");
the box for a friend's code is the goal editor's write-in line. The table, the
"Hear the cheers?" card and the news of a new friend are in the app's faces.
Looks only: no words, labels or behaviour changed. Seen in a browser against a
made-up server (light and dark, a phone's width, with and without friends);
not on a phone, not on an iPad, not at a larger text size, and the per-friend
switches were not seen (a browser has no notifications).

Changed the same day from the design session's spec (GitHub issue 120,
`docs/design/handoff-2026-12-08/friends-page-spec.md` once that pull request is
in), on Jay's yes:

- `SectionBox` is square with the 3pt `squareBorder` rule, the one round every
  button. It is shared, so Account's boxes changed with it.
- With friends, "Your friends" is its label and the table standing on the
  page: the table has the card's rule already, and a box round it was a frame
  in a frame. With nobody yet, the sentence keeps a box, so it is on paper.
- "Hear the cheers?" is the small caps label of the other sections.
- "Add friend" is outlined; "Share my code" is the one filled button always on
  the page. Faded, it is a pale rule and label on paper (filled, it was salmon).
- The box for a code says "Type their code" in `textMuted`, where it had a
  made-up code that looked typed.

The spec left three details to Jay; these are the choices built, his to change:
the small label on the notifications prompt, the placeholder's words, and the
box kept for the empty state.

Rounds 2 and 3, the same evening (Jay looked at the page as built and chose;
`docs/design/handoff-2026-12-08/friends-round-2.md` once that pull request is in):

- A section's box has a 2pt rule; a button keeps 3pt, so it is the heavier line.
- An outlined button rests on `backgroundDeep`, not the paper of its box, and
  lightens to paper when pressed. The unselected halves of `Segments` do the
  same, on Account and on the Board / List switch, whose unselected half
  therefore matches the page behind it and is held by its rule.
- The invite code is centred.
- The table is back in a box, with the "Your friends" label inside. That
  reverses "on the page" above: Jay found it out of place without a container.
  It has no heading row, and 2pt rules round it and between friends.
- The per-friend switches are checkboxes (`docs/features/notifications.md`).
- Account's first box has a label, "Signed in" (the handoff's suggestion).

Seen in a browser with the `sample-screenshots` skill, light and dark
(`docs/design/screenshots/2026-12-08-friends-round-2/`); not on a phone.

The last of those rounds is behaviour: the "Hear the cheers?" card and the
quiet button beside "Your friends" are gone, and the checkboxes show before
the phone has been asked, where a tap asks (`docs/features/notifications.md`,
`docs/decisions.md`). Tested against a fake phone; Apple's question has not
been brought up this way on a real one.

## After cheers: notifications (not designed, not started)

Jay, 2026-12-03: reactions bring in push notifications, and the photo on a
done goal comes after that. What is known:

- The point: I find out a friend cheered my square without opening the app.
  Probably also when a friend gets a bingo. It must celebrate, never nag: no
  reminders to do goals, no streaks.
- It needs `expo-notifications` (a native package, so a new build), Apple's
  push key set up in EAS, asking the person's permission at a moment that
  makes sense (after their first friend, not on first open), a table of
  device push tokens, and something on the server that sends when a cheer is
  inserted (an Edge Function called by a database webhook or trigger).
- A push token is kept about a person, so the privacy policy and the App
  Privacy answers change (`docs/website-handoff.md`). Tokens go when the
  account is deleted and when the person signs out.
- To decide: which events notify, whether several cheers are bundled into
  one, a switch to turn them off (Account screen), and what a tap opens.

## Remove and report (built and applied 2026-12-03, not seen on a phone)

Under a friend's card: "Remove friend" and "Report"
(`src/components/friend-safety.tsx`, migration `20261203020000`). Both ask
first. Apple asks for both wherever people see what others wrote.

- **Remove** ends the friendship for both, takes away the cheers between the
  two, and gives me a new invite code so the old one can't be used to come
  back. The Friends list comes back without them and says the code is new.
- **Report** asks what is wrong (their card, a photo, their name, something else;
  "a photo" and the list of photos kept with a report were written 2026-12-06,
  `square-details.md`, slice 3),
  keeps it on the server with a copy of their name and goals as they were
  (`private.reports`, readable by nobody the app signs in), thanks me, and
  offers to remove them. They are not told.
- **Jay hears of it by email** (applied, deployed and merged 2026-12-04; a
  report from Jay's phone was sent and marked that night). Once a report is kept the app asks the `report-email`
  function, which emails every report not yet sent: who reported whom, why,
  the name and goals as they were, and what to do. The app chooses nothing
  in it and learns nothing from it. If the email fails the report is still
  kept and goes with the next one (`emailed_at` on `private.reports`,
  migration `20261204010000`). Setting it up: `docs/release.md`, "The
  report-email function".
- Reporting cannot be used to send a flood of email (2027-01-01): one email a day for the same
  two people, five a day from one reporter, at most 200 goals and photos listed in each. A report
  held back is kept, and goes with the next call to `report-email` once the day is up.
- Open: how long reports are kept (a handled one is deleted by hand).

## Out for now

- Getting a new invite code (`regenerate_friend_code` exists; no button yet).
- Invite links that open the app with the code filled in.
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
   bingos; tapping a goal shows it in full. Nothing can be changed. Worked on
   Jay's phone against the real server on 2026-12-03, with a throwaway friend.
3. **Cheers** on a friend's board, and seeing cheers on my own. Emoji only
   (decided 2026-12-03): no written comments, and none on free squares.
   **Built** (2026-12-03): five emoji on a friend's goal, one per friend per
   square, changed or taken back with a tap; a count on the square; who
   cheered, on my own square's details. Worked on Jay's phone against the
   real server on 2026-12-03: cheers from a throwaway friend showed on his
   board, and he sent, changed and took back cheers on theirs.
   Then a **"friends can see it" / private switch** on a board.
4. **Tidying up:** remove a friend, get a new code, set my display name (**built** 2026-12-08, `docs/features/screen-name.md`).
5. **Invite links** that open the app with the code filled in.
