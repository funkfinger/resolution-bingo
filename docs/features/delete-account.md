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

- A "Delete my account" section sits at the bottom of the Account screen,
  under "Start over". It lists what goes: the board, the name, the invite
  code, the friends list and every cheer given or received, on the server and
  on this phone.
- It asks "Delete your account?" with "Keep my account" and "Delete".
- On "Delete" the server removes the account and everything that belongs to
  it (`delete_my_account`). Then the phone is cleared and the app starts over
  at the introduction, exactly as "Reset app" does (`src/reset.ts`).
- If the server call fails, nothing on the phone is cleared and the person is
  told it didn't work and can try again. While it is working the screen says
  so and a second tap does nothing.
- A person can only delete themself: the server function takes no argument
  and acts on whoever is signed in. Friends keep their own boards; they lose
  the friendship and the cheers that person gave them.
- After "Delete" the person confirms with Apple's own sheet. Its one-time
  code goes to the server, which uses it to tell Apple to forget the app for
  that person, then deletes the account. Closing Apple's sheet cancels the
  deletion; nothing is deleted.
- Telling Apple never holds up deleting. If Apple's sheet gives no code, if
  Apple refuses, or if the server function is missing or failing, the account
  is still deleted. The screen says how to remove the app from
  "Sign in with Apple" in the phone's Settings for that case.

## How telling Apple works

- `src/account/apple-sign-in.ts`, `confirmWithApple`: shows Apple's sheet and
  returns its authorization code (single use, good for five minutes).
- `src/account/delete-account.ts`: sends the code to the `delete-account`
  Edge Function; falls back to calling `delete_my_account` directly if the
  function fails in any way.
- `supabase/functions/delete-account/`: checks who is calling, swaps the code
  for a refresh token at Apple, revokes it, then calls `delete_my_account` as
  the caller. `handler.ts` holds all of it and is covered by jest;
  `index.ts` only plugs it into the Edge runtime. It needs four secrets
  (`../release.md`, "The delete-account function"). Without them it deletes
  without telling Apple.

Status of this part: written and tested against fakes on 2026-12-01. The
function was deployed that day with its Apple key set as secrets; it answers
and turns away calls that are not signed in. Jay deleted his account
through it from his phone that day: the call reached it and the account was
deleted. Whether Apple was told is not known: the function did not log it
then (it does now), and the account made by signing in again had no name,
which suggests Apple still knew the app.

## Not done

- Deleting from a signed-out phone, or from the web. You sign in, then delete.
- Another phone signed in to the deleted account is not told. Its sign-in
  stops working within the hour and its saves fail quietly until then.
