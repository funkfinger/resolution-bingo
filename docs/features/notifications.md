# Notifications

Status: **server half applied and deployed** (2026-12-03): migration
`20261203040000_notifications.sql` and the `notify` Edge Function. Read back
from the database. The **app half is built** and is in build 13 (TestFlight,
2026-12-03); it adds `expo-notifications`, a native package.

On Jay's phone with build 13 (2026-12-03): allowing push handed a token to
the server; his own cheer and seven bingo lines reached `notify`, which
claimed them (nobody had a phone to tell); and a notification arrived for a
cheer added by hand as Pat, sent through Expo by a script because Pat cannot
sign in; tapping it opened that goal's details. Not shown yet: `notify`
sending to a phone, a tap opening a friend's card, a bingo or new-friend
notification, and turning them off.

## Why

I find out a friend cheered me on without opening the app. It celebrates;
it never nags. There are no reminders to do a goal, no streaks, nothing sent
because I have been away.

## User stories

- **A cheer.** When a friend cheers one of my goals, my phone tells me who,
  which goal and with what: "Pat cheered you on 🎉" / "Fly a kite".
- **A friend's bingo.** When a friend finishes a line, or the whole card, I
  hear about it: "Pat got a BINGO!" / "Pat filled the whole card. BLACKOUT!"
- **A new friend.** When someone enters my code, I hear about it: "Pat is
  now your friend".
- **Asked nicely, once.** The app asks whether I want these only when I have
  a friend, from a card on the Friends screen, and only shows Apple's
  question after I say yes.
- **Mine to turn off.** A switch on the Account screen turns them off and on.
- **A tap goes to the thing.** A cheer opens that goal's details on my
  board; a bingo opens that friend's card; a new friend opens Friends.

## Decided (Jay, 2026-12-03)

- All three events from the start.
- Permission is asked from a card on Friends, shown once I have a friend.
  When I add a friend by their code, the question comes up as a dialog
  with the news that we are friends, part of adding them (Jay, 2026-12-04;
  `NotificationsDialog`); otherwise the card sits under my friends. After
  a "Not now", a quiet "Hear the cheers" button sits beside "Your friends"
  (`NotificationsButton`), as well as the switch on Account.
- One notification per cheer. Changing the emoji on a cheer sends nothing.
  No bundling.
- Tapping a cheer notification opens that goal's details.

## How it works

Sending is asked for by the phone that did the thing, and checked by the
server. It follows the pattern of `apple-token` and `delete-account`.

1. A phone that has said yes gets an Expo push token and hands it to the
   server (`save_push_token`). Tokens are in `private.push_tokens`, which no
   role the app uses can read.
2. After a cheer is sent, a code is accepted or a goal is daubed into a line,
   the app calls the `notify` Edge Function with what happened: `cheer`
   (board, square), `friend` (the other person) or `bingo` (my board).
3. `notify` checks who is calling, then asks the database (`claim_notice`,
   which only the server's own role can call) whether it is true and whether
   it has been said before. The database answers with who to tell and the
   facts for the words. Each event is claimed once, for good
   (`private.sent_notices`), so calling again sends nothing: a cheer taken
   back and given again, or a daub removed and put back, does not notify
   twice.
4. `notify` sends through Expo's push service, and forgets any token Expo
   says is no longer registered.

It is best effort. If the call fails, the cheer still happened and nobody is
told; nothing retries.

Why the phone asks, and not a database trigger: a trigger would have to call
out over HTTP with a secret kept in the database, a new moving part. This
way has none, and the server still decides what is true. The cost: an old
version of the app, or one that is offline at that moment, sends nothing.

### What the database checks

- `cheer`: the caller has a cheer on that square of that board. Tells the
  board's owner.
- `friend`: the caller and the other person are friends. Tells the other
  person. Either side could ask, but it is claimed once per pair.
- `bingo`: the board is the caller's. The database works out the finished
  lines itself (the same rule as the app: every square done or free, at
  least one done) and claims each line, and the blackout, once. Tells every
  friend. A blackout is announced instead of the last lines, not as well.

### What is kept about a person

A push token per phone, against the account, and a list of the events
already announced. Tokens go when the person turns notifications off, signs
out, resets the app or deletes the account; Expo's "not registered" answer
removes one too. **The privacy policy and the App Privacy answers have to
change before this ships** (`docs/website-handoff.md`,
`docs/app-store/README.md`).

## Slices

1. **Server.** Migration (tokens, the list of announced events, the
   functions), the `notify` Edge Function, tests for both. No app change;
   nothing calls it yet. *Applied and deployed 2026-12-03.*
2. **App.** `expo-notifications` (a native package: **a new build**), Apple's
   push key in EAS (Jay, `eas credentials`), the card on Friends, the switch
   on Account, handing the token over and taking it back, calling `notify`
   after a cheer, a new friend and a bingo, and opening the right place on a
   tap. *Built; not run on a device. The Apple push key is still to do.*
3. **Rolling out.** Apply the migration and deploy the function (Jay's yes,
   `release-server-change`), update the privacy policy, make the build.

### In the app

- `src/notifications/push.ts` is the only file that touches
  `expo-notifications`. `notifications.ts` holds the choice kept on the phone
  (`notifications.v1`: on, off, or "not now", and the token last handed over).
- The card (`NotificationsCard`) shows on Friends to someone with a friend who
  has never answered it. "Yes, tell me" shows Apple's question; "Not now" is
  remembered, and the switch on Account (`NotificationsSetting`) is then the
  way in. If the phone's own settings say no, Account says so and links to
  Settings.
- The token is handed over again each time the app opens signed in with
  notifications on, and taken back on "off", sign out and "Reset app".
  Deleting the account removes it on the server.
- A cheer is announced once it is saved (not when it is taken back); a new
  friend when a code makes a new friendship; a bingo when a goal that was
  just done has reached the server, every change is in, and the card has a
  line. The server decides whether any of it is news.
- A tap goes to the board with that goal's details open, or to Friends with
  that friend's card open (`opened.ts`). While the app is open a
  notification shows as a quiet banner: no sound, no badge.
- In a browser there is nothing to turn on, and nothing is shown.

## Not in this

- Bundling several cheers into one.
- A notification for the friend who entered the code (they are looking at
  the screen), for my own bingo, or for anything I did myself.
- Checking Expo's receipts fifteen minutes later. A dead token is only
  noticed when Expo says so at sending time.
- Expo's "enhanced security" access token for sending. Without it, anyone
  who learned a push token could send to it; tokens never leave the server.
- A badge count on the app's icon, sounds of our own, Android.

## Open

- The exact words. Drafted above and in `notify`'s `wordsFor`; Design has not seen them.
- While the app is open a notification shows as a quiet banner. Should a
  cheer also refresh the counts on the board at once?
- Does a person with several friends want every friend's every bingo?
