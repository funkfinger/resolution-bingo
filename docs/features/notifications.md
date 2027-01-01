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

**A finished goal, and choosing what to hear friend by friend** (asked for by
Jay, 2026-12-04): **applied, deployed and merged on 2026-12-04**. Migration
`20261204000000_goal_notices.sql` is applied and in the migration history;
`notify` was deployed again and turns away someone not signed in; the app
change merged after both, with no native change, so it reaches build 13
over the air. Read back from the database: the functions are there and
nobody has changed a switch. The database tests pass in CI. Seen in the
simulator with a pretend server: the switches. Not shown: a goal
notification sent or received, a switch changed from a phone, or a switch
keeping a notification away.

## Why

I find out a friend cheered me on without opening the app. It celebrates;
it never nags. There are no reminders to do a goal, no streaks, nothing sent
because I have been away.

## User stories

- **A cheer.** When a friend cheers one of my goals, my phone tells me who,
  which goal and with what: "Pat cheered you on 🎉" / "Fly a kite".
- **A friend's bingo.** When a friend finishes a line, or the whole card, I
  hear about it: "Pat got a BINGO!" / "Pat filled the whole card. BLACKOUT!"
- **A friend's finished goal.** When a friend daubs a goal done I hear which
  one: "Pat finished a goal!" / "Fly a kite". If that goal made a bingo or
  filled the card, I hear the bingo or the blackout instead, not both.
- **With the photo, in words (2026-12-06).** A goal is marked done from its
  details, which stay open for a photo. Friends are told when the details
  close, not before, and if a photo was added the words say so: "Pat finished
  a goal, with a photo!" Tapping it opens Pat's card, where the photo is. The
  app tells `notify` whether there is a photo; only the words change with it,
  so its word is taken. A bingo that goal finished waits with it.
  Merged and published to build 17 on 2026-12-06, with `notify` redeployed
  the same day (it answers 401 to someone not signed in). Tested against
  fakes only: no such notification has been sent or received.
- **Friend by friend.** In the friends table, under each friend's name,
  three switches: Goals, Bingos, Blackouts. All on to start with. I can hear
  every goal from one friend and only bingos from another. They show once
  notifications are on for this phone.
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
  **Changed 2026-12-08 (Jay):** the card and the button are gone. The
  checkboxes under each friend are always there, empty until notifications
  are on, and a tap on one asks. The dialog with a new friend's news stays.
  **Changed 2026-12-14 (Jay):** empty boxes while this phone had
  notifications off looked like the choices had been lost. Now they are
  greyed and still show what the account chose, under "Notifications are off
  on this phone. Tap a box to turn them on." Each word sits under its box.
- One notification per cheer. Changing the emoji on a cheer sends nothing.
  No bundling.
- Tapping a cheer notification opens that goal's details.

## How it works

Sending is asked for by the phone that did the thing, and checked by the
server. It follows the pattern of `apple-token` and `delete-account`.

1. A phone that has said yes gets an Expo push token and hands it to the
   server (`save_phone_token`) with a mark of the phone: a scrambled code made
   from the id Expo's library keeps in the phone's keychain, which outlives a
   reinstall. A marked token moves to another account only when the same mark
   comes with it, so learning someone's token is not enough to take it over.
   Versions before 2027-01 call `save_push_token`, without a mark; a token is
   protected once a newer version has handed it over. Tokens are in
   `private.push_tokens`, which no role the app uses can read.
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

- `cheer`: the caller has a cheer on that square of that board, and is still a
  friend of its owner. Tells the board's owner.
- `friend`: the caller and the other person are friends. Tells the other
  person. Either side could ask, but it is claimed once per pair.
- `goal`: the board is the caller's and that square is a goal done within
  the last hour (a card filled in before signing in reaches the server all
  at once, and is not news). Claimed once per square, so a daub taken back
  and put on again says nothing. Tells every friend who has goals on for the
  caller, leaving out anyone about to hear of the bingo or blackout it made.
- Bingos and blackouts go only to friends who have that kind on for the
  caller (`private.notice_choices`; no row means everything).
- `bingo`: the board is the caller's. The database works out the finished
  lines itself (the same rule as the app: every square done or free, at
  least one done) and claims each line, and the blackout, once. Tells every
  friend. A blackout is announced instead of the last lines, not as well.

### What is kept about a person

A push token per phone and the phone's mark beside it, against the account, a list of the events
already announced, and, once someone changes a switch, which of a friend's
goals, bingos and blackouts they want to hear about (it goes with either
account, and with the friendship). **The privacy policy should say so**
(`docs/website-handoff.md`). Tokens go when the person turns notifications off, signs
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
- Until 2026-12-08 a card (`NotificationsCard`) asked on Friends, with a
  quiet button after a "Not now". Now the per-friend checkboxes in
  `FriendsTable` show whenever the phone has notifications at all (never in a
  browser). While notifications are off (never asked, "not now", or switched
  off on Account) every box is greyed, with a line over the table saying so;
  once the phone has been asked, the boxes show the account's choices, faint
  (never asked, they are empty), and a tap on any of them turns
  notifications on: Apple's question if the phone was never asked, and after a
  yes everything is ticked for every friend, cheers and new friends included,
  as before. Nothing is saved about the box that was tapped. If the phone's
  own settings say no, a tap says so under the table and links to Settings,
  as Account does. The dialog with a new friend's news (`NotificationsDialog`)
  still asks someone who has never answered; the switch on Account
  (`NotificationsSetting`) still turns everything off and on.
- The token is handed over again each time the app opens signed in with
  notifications on, and taken back on "off" and sign out.
  Deleting the account removes it on the server.
- A cheer is announced once it is saved (not when it is taken back); a new
  friend when a code makes a new friendship; a bingo when a goal that was
  just done has reached the server, every change is in, and the card has a
  line. The server decides whether any of it is news.
- A tap goes to the board with that goal's details open, or to Friends with
  that friend's card open (`opened.ts`). A tap for Friends reads the list of
  friends again, and a card already open is read again too: Jay's first real
  new-friend notification (2026-12-08) opened Friends with a list read before
  the friendship, so nothing happened until the app was quit. Friends also
  reads its list whenever the app comes back to the front. While the app is open a
  notification shows as a quiet banner: no sound, no badge.
- A goal that is done is announced each time its square reaches the server
  (`announceGoal` in `board-remote.ts`, from `use-board.ts`); the server
  decides whether it is news.
- The switches are in `FriendsTable` (`src/components/friends-table.tsx`);
  the choices are read and saved by `src/notifications/notice-choices.ts`
  (`my_notice_choices`, `set_notice_choice`). A change shows at once and is
  put back if the server did not take it. They are read again each time the
  app comes back to the front (2026-12-14, Jay's report), so a change made on
  another device shows. From 2026-12-08 (Jay, in a design
  session) they are checkboxes: a 24pt ruled square, the darker page colour
  when empty, filled with an X when ticked, labelled "Square", "Bingo" and
  "Blackout" under the line "Alert me when my friend completes a:", which
  reads into each. The three sit on one row and never wrap: on a narrow
  screen (320pt, Display Zoom) or at a large text size the words get smaller
  instead (Jay's TestFlight note on build 17, 2026-12-06). A tapped goal notification opens
  that friend's card.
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
- Sending the photo in the notification. The phone's half is built in (below);
  the server does not send a picture's address yet.
- A notification for a photo added later to a goal that was already
  announced: one notification per square still holds.

## A picture in the notification

Status: the phone's half is in build 19 (1.2.0), built and uploaded to
TestFlight on 2026-12-07. The server's half is written (2026-12-07, below) and
tested against a fake Storage only. The privacy policy change was published on
2026-12-07 (read back from the live page), then `notify` was deployed and the
change merged the same day. `notify` answers 401 to someone not signed in. It
has not been asked about a goal with a photo since: nobody has seen a picture
on a real notification.

Jay asked for it to be built in ahead of the feature (2026-12-06,
`docs/decisions.md`), so that the photo can be switched on later from the
server and over the air, with no further build or App Review.

### What is in the build

A notification service extension (`targets/notification-service/`): a small
second program inside the app that iOS runs when a notification arrives, before
showing it. It is added to the Xcode project by `@bacons/apple-targets`, the
way Expo's own example does it (expo/expo pull request 36202, linked from
Expo's "Send notifications" page).

- It looks for a picture's address where Expo's push service puts one
  (`body._richContent.image`, from `richContent: { image }` when sending).
- The address must be `https`. The file must come back as a JPEG or a PNG.
- It downloads the picture once and hands it to iOS, which shows it small on
  the notification and full size when the notification is pressed and held.
- No address, a refusal, a slow network, something that is not a picture: the
  notification is shown as it came. It can only add a picture, never lose a
  notification.
- It keeps nothing, sends nothing else, and shares nothing with the app (no app
  group, no entitlements).

Its Swift cannot arrive over the air. `fingerprint.config.js` makes the folder
part of the fingerprint, so a change to it asks for a new version and build.

Tested: `scripts/notification-service-check.sh` on a Mac (it compiles for iOS
16.4; which addresses it takes; what counts as a picture), and
`src/release/notification-target.test.ts` for the wiring. Build 19 has it inside
(`PlugIns/NotificationService.appex`, signed with its own profile, read from
the `.ipa`). Not shown: a picture on a real notification. iOS only
runs the extension for a notification marked `mutableContent`, which `notify`
does not set yet.

### The server's half (deployed 2026-12-07)

When the app says a finished goal has a photo, `notify` asks Storage for an
address for that one file and sends it with the words (`pictureFor` in
`supabase/functions/notify/handler.ts`). Nothing in the app changes, and
there is no migration.

- **Which file.** Worked out on the server from who is calling: their own
  folder, the board and the square (`<caller>/<board>/<square>.jpg`). The app's
  word is taken only for "there is a photo", never for where it is. The
  database has already said the board is the caller's and the goal is done.
- **Who gets it.** Exactly the phones the words go to: friends who have this
  friend's goals switched on. They can see the photo on the card already, so
  no new switch. Turning a friend's goals off turns the picture off with it.
- **How long the address works.** One day (`PICTURE_SECONDS`). A phone that
  was off for longer gets the words alone. The address passes through Expo's
  and Apple's servers on its way, which is why **the privacy policy changes
  before this is deployed**.
- **A photo still on its way up.** The phone sends the photo as the details
  close, about when it asks `notify`. `notify` looks up to three times, two
  seconds apart, then sends the words alone.
- **Only a goal's own news.** A bingo or blackout is words. A goal that
  finishes a line is told as a bingo to friends who want bingos, so they get
  no picture for it.
- **Never a reason to say nothing.** No photo, Storage down, an address that
  is not `https`: the notification goes in words, as before.
- The message carries `richContent: { image }` and `mutableContent: true`,
  which is what makes iOS run the extension. Builds before 19 have no
  extension and show the words.
- The address is never logged. Each call's line says "with its photo" or
  "photo not found".

One day, no new switch and goal news only were Claude's choices; Jay agreed on
2026-12-07 (`docs/decisions.md`).

Not shown, and only a phone can show it: that Storage refuses an address for
a file that is not there (the retry depends on it), that the address answers
with a JPEG the extension takes, and the picture on a notification.

Rolled out on 2026-12-07 in that order: the privacy policy, `notify`, the
merge. A friend on a build before 19 has no extension: their notification
comes in words, and the picture appears once they update.

## Open

- The exact words. Drafted above and in `notify`'s `wordsFor`; Design has not seen them.
- While the app is open a notification shows as a quiet banner. Should a
  cheer also refresh the counts on the board at once?
- Does a person with several friends want every friend's every bingo?
  Answered 2026-12-04: they choose, friend by friend.
- A goal whose words are changed after it was announced is not announced
  again when done under its new name: one notification per square, for good.
- The words for a finished goal, and the look of the switches, are Claude's.
- If the app is closed while a goal's details are still open after "Mark
  done", friends are not told about that goal at all.
