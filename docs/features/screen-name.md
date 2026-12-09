# Screen name

Status: built 2026-12-08, tested against a fake server and seen in a browser with a made-up name. Not tried from a phone. The privacy policy change was published on 2026-12-08, before this was merged.

The name friends see: in their friends table, on your card when they open it, in
a notification about you, and beside your cheers. Until now it was whatever
Apple shared at the first sign-in, which is often nothing, with no way to set
or change it. Friends with no name all read "Your friend".

## For the person

- On Account, under "Signed in", a box says "Screen name: The name your friends see."
  with my name in it, or an empty line to type on if Apple shared none.
- I type a name and press Save. It says "Saved. That's you!".
- Save is faded until the name is different and not empty. Up to 40 characters;
  spaces at the ends and doubled spaces are tidied.
- If it doesn't go through, it says so and I can try again. Never a telling-off.

## How it works

- `src/account/display-name.ts`: `tidyName`, `loadDisplayName`, `saveDisplayName`.
  It reads and writes `profiles.display_name` on the person's own row.
- `src/components/screen-name.tsx` is the box; `AccountScreen` shows it second.
- No server change: a person could always update their own `display_name`
  (the first migration grants it, and limits it to 40 characters), and friends
  already read it.
- Friends see the new name the next time their phone reads the friends list.
  Nothing is announced.
- Signing in again doesn't overwrite it: Apple shares a name only at the first
  sign-in for an account.

## What is kept about a person

The same thing as before (a name, on the account, seen by friends, in a report
about you, gone with the account), but now it can be one you typed rather than
the one Apple shared. The privacy policy said "Your name, if Apple shares it";
since 2026-12-08 it says "Your screen name", that it starts as the name Apple
shares, and that you can change it on the Account screen.

## Not in this slice

- Asking for a name when you first sign in or first add a friend, if Apple shared none.
- Taking a name away again (an empty name can't be saved).
- Any check on what a name says. A friend's name can already be reported ("Their name").
