# Delete my account

Status: built and working. The server half, the
`20261201010000_delete_account` migration, was applied on 2026-12-01 (see
`../release.md`, "Database migrations"). Jay deleted his own account from a
TestFlight build that day: the server lost the account, its Apple sign-in
link, profile, board and squares; the phone reset to the introduction; and
signing in with Apple again made a fresh account with a blank name.

## User stories

- As someone signed in who is done with the app, I can delete my account
  from inside the app, without writing to anyone.
- As someone about to do it, I'm told plainly what goes and that it can't be
  undone, and I can back out.
- As a friend of someone who left, my own board and goals are untouched.

## What done looks like

- A "Delete my account" section sits at the bottom of the Account screen.
  One line: "Deletes your account and everything in it, for good." (Shortened
  on 2026-12-04 from a paragraph listing what goes and a second about Apple's
  Sign in with Apple list; Jay found it too long, and the server tells Apple
  on its own now.)
- It asks "Delete your account?" with "Keep my account" and "Delete", and
  says there what goes (the board, the friends, the cheers) and that it
  can't be undone.
- On "Delete" the server removes the account and everything that belongs to
  it (`delete_my_account`). Then the phone is cleared and the app starts over
  at the introduction, with `resetApp` (`src/reset.ts`).
- Photos go first. The app takes them out, `delete-account` makes sure of it, and
  the database refuses to delete an account that still has any (2027-01-01).
- If the server call fails, nothing on the phone is cleared and the person is
  told it didn't work and can try again. While it is working the screen says
  so and a second tap does nothing.
- A person can only delete themself: the server function takes no argument
  and acts on whoever is signed in. Friends keep their own boards; they lose
  the friendship and the cheers that person gave them.
- Nothing more is asked after "Delete": no Apple sheet, no second sign-in.
  The server tells Apple to forget the app for that person, then deletes the
  account, and the phone goes to the introduction.
- Telling Apple never holds up deleting. If no token was kept for the
  account, if Apple refuses, or if the server function is missing or failing,
  the account is still deleted. The screen says how to remove the app from
  "Sign in with Apple" in the phone's Settings for that case.

## How telling Apple works

Apple will only forget the app for someone if the server shows a token that
came from that person's own sign-in. So the token is collected at sign-in and
kept for later.

- `src/account/apple-sign-in.ts`: after signing in, sends the sheet's
  one-time code (single use, good for five minutes) to the `apple-token`
  function. A failure there never fails the sign-in.
- `supabase/functions/apple-token/`: checks who is calling, swaps the code for
  a refresh token at Apple, and stores it with `save_apple_refresh_token`.
- `private.apple_tokens` (migration `20261202000000_apple_tokens`): one row
  per account, gone when the account goes. The API does not expose it and no
  app role can touch it; the only ways in are `save_apple_refresh_token` and
  `my_apple_refresh_token`, which only act on the caller's own row
  (`supabase/tests/apple-tokens.dbtest.mjs`).
- `src/account/delete-account.ts`: calls the `delete-account` function; falls
  back to calling `delete_my_account` directly if the function fails in any
  way.
- `supabase/functions/delete-account/`: checks who is calling, reads their
  kept token, revokes it at Apple, then calls `delete_my_account` as the
  caller. It still accepts a code in the request, for app versions from
  before this that asked Apple at deletion.
- Both functions leave one line in their logs per call saying what happened
  ("Apple token kept", "Apple told: revocation accepted", "Apple not told:
  ..." with the reason). Never a code, a token or the key. They need the
  Apple key as secrets (`../release.md`, "The Apple functions"); without it
  they do nothing with Apple and deletion still works.

An account that signed in before this existed has no token. Deleting it works
but does not tell Apple, until the person signs out and in again.

### How we got here

The first version (2026-12-01) asked Apple at deletion instead: after
"Delete", Apple's own sheet appeared and its code went to the server. It
worked once Jay confirmed on the sheet with Face ID (2026-12-02: "Apple told:
revocation accepted", and the app left his Sign in with Apple list). But the
sheet says "Sign in with Apple", and straight after "Delete" it reads as
being asked to log in again; he closed it several times before being told
what it was. That proved the Apple key and the revocation call, and that the
design was wrong (`../decisions.md`, 2026-12-02).

Status of the sign-in version: applied, deployed and proven on Jay's phone
on 2026-12-02 (build 10 with the over-the-air update). Signing in logged
"Apple token kept" and a token was stored. "Delete" showed no Apple sheet and
went to the splash; the function logged "Apple told: revocation accepted";
the account and its token were gone from the server; and the app was gone
from Settings, his name, Sign in with Apple. An account he had signed in to
just before the update had no token: deleting it worked and logged "Apple
not told: no token was kept for this account", as designed. Apple's sign-in
left no email address on the server (the app asks Apple for the name only).

One thing that tripped the test: an over-the-air update takes effect on the
second launch after it is published, so a sign-in on the first launch runs
the old code and keeps no token.

## Not done

- Deleting from a signed-out phone, or from the web. You sign in, then delete.
- Another phone signed in to the deleted account is not told. Its sign-in
  stops working within the hour and its saves fail quietly until then.
