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
- It says how to remove the app from "Sign in with Apple" in the phone's
  Settings, because the app can't do that part itself yet (below).

## Not done

- Revoking the person's Sign in with Apple tokens with Apple. Apple says apps
  "should" do this; it needs an Apple key on a server, which this project
  does not have. See `../open-questions.md`, "Account deletion".
- Deleting from a signed-out phone, or from the web. You sign in, then delete.
- Asking the person to sign in again first (Apple allows it, doesn't require it).
- Another phone signed in to the deleted account is not told. Its sign-in
  stops working within the hour and its saves fail quietly until then.
