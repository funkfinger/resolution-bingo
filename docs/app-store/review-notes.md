# App Review notes

The notes on each version, newest first, down to the ones that went back to Apple with 1.0. Pat's invite code goes where `<CODE>` is. The code is not kept in this repository, which
is public; the `prepare-store-version` skill says how to carry it from the field without
reading it, and how to check it against the database.

## Version 1.4.1: the Notes field

Entered in App Store Connect on 2026-12-21 through the API (2,597 characters with the code),
drafted by Claude and shown to Jay first ("let's do it"). Framed as what has changed since 1.4.0.
The code was carried over from the notes already on the version without being read, and matches
Pat's in the database (compared by fingerprint); Pat's card is still sealed (read from the
database).

```text
Funkfinger Bingo 1.4.1. These notes say what has changed since version 1.4.0 (build 23), which was approved in December 2026, and then what has not.

NATIVE CODE
None. 1.4.1 is the same native app as 1.4.0: no new packages, permissions or extensions. Only the version number and the JavaScript changed.

NEW SINCE 1.4.0
1. The App Store name is now "New Year Resolution Bingo 2027". The name under the icon stays "Funkfinger Bingo".
2. A charity link. At the foot of Account, and of Connect! for people not signed in (both in the menu), a line reads "Having fun? Pass it on. Give to Peer Solutions". Peer Solutions (peersolutions.org) is a charity running youth-led prevention programs in Arizona. The link opens Peer Solutions' own PayPal donation page in Safari. No money is collected in the app (Guideline 3.2.2(iv)), the app and its developer receive nothing, nothing in the app depends on giving, and the app never asks again. The app stays free.

WHAT THAT CHANGES IN OUR EARLIER ANSWERS
- Nothing. No new user content, data or outside services; opening the link sends nothing from the app. The privacy policy and App Privacy answers did not change.

UNCHANGED
- Purpose: a bingo card of fun things you want to do this year, 24 goals and a free square. For adults and teenagers, alone or with a few friends. Free and open source (Apache 2.0), with no ads, purchases or subscriptions.
- No account is needed. The app opens on an introduction, then your card. A new card is set up unsealed, then sealed by holding the wax stamp; goals are marked done on a sealed card.
- Friends are optional: menu, "Connect!", Sign in with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's invite code. That is our test account, "Pat Pretend (test)". Pat's card is sealed; the "Fly a kite on a windy beach" goal has a photo. Tap a goal on Pat's card to send a cheer.
- Under a friend's card: "Report", and "Remove friend", which ends the friendship for both people and gives you a new invite code.
- Menu, Account, "Delete my account" removes the account and everything in it, tells Apple to revoke Sign in with Apple, and clears the phone.
- Notifications are optional, asked for only after you have a friend, never marketing, and can be turned off in Account.
- Photos and captions, printing, the widget, sharing, copying and crash reports (Sentry: no name, account, goals or photos) work as in 1.4.0.
- No regional differences. No regulated or third-party content.

Contact: info@funkfinger.com
```

## Version 1.4.0: the Notes field

Entered in App Store Connect on 2026-12-15 through the API (3,074 characters with the code),
drafted by Claude and shown to Jay before it went in ("Enter them"). Framed as what has changed
since 1.3.0, the last approved version. The invite code was carried from the notes already on the
version without being read, and matches Pat's in the database (compared by fingerprint).

```text
Funkfinger Bingo 1.4.0. These notes say what has changed since version 1.3.0 (build 22), which was approved in December 2026, and then what has not.

NATIVE CODE
The only native change is the launch screen: the app icon on the app's own background colour, in place of the template's. No new packages, permissions or extensions.

NEW SINCE 1.3.0
1. Seal your card. A new card starts unsealed while you set it up: tap a square to write a goal, hold one to move it. Hold the wax stamp beside Board / List until its ring fills to seal the card; any empty squares become free squares (the app asks first). Goals are marked done only on a sealed card. To change things later, tap the card's name and choose "Unseal to edit". A friend's card that is not sealed yet says so and shows no daubs.
2. A goal's details are for playing: tick Done (a drawer offers a photo), add a photo and a caption, see friends' cheers. Cancel or Save.
3. Captions: a short line of text under a goal's photo. Friends see it on that goal.
4. Print: on a sealed card, the print button beside Board / List, in colour or black and white. The page ends with the app's logo and a QR code to the app's web page.
5. Smaller things: the introduction has a screen about sealing and can be swiped; a bingo is felt as five taps; Friends' alert boxes are easier to read.

WHAT THAT CHANGES IN OUR EARLIER ANSWERS
- Captions are new user content. They are seen only by the photo owner's friends, and a friend's captions are included when that friend is reported with "Report" under their card, as before. They are deleted with the account.
- No new outside services. The privacy policy (https://www.funkfinger.com/bingo/privacy/) was updated for captions before they shipped. The App Privacy answers did not change.

UNCHANGED
- Purpose: a bingo card of fun things you want to do this year, 24 goals and a free square. For adults and teenagers, alone or with a few friends. Free and open source (Apache 2.0), with no ads, purchases or subscriptions.
- No account is needed. The app opens on an introduction, then your card.
- Friends are optional: menu, "Connect!", Sign in with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's invite code. That is our test account, "Pat Pretend (test)". Pat's card is sealed; the "Fly a kite on a windy beach" goal has a photo. Tap a goal on Pat's card to send a cheer.
- Under a friend's card: "Report", and "Remove friend", which ends the friendship for both people and gives you a new invite code.
- Menu, Account, "Delete my account" removes the account and everything in it, tells Apple to revoke Sign in with Apple, and clears the phone.
- Notifications are optional, asked for only after you have a friend, never marketing, and can be turned off in Account.
- The widget, sharing, copying and crash reports (Sentry: no name, account, goals or photos) work as in 1.3.0.
- No regional differences. No regulated or third-party content.

Contact: info@funkfinger.com
```

## Version 1.3.0: the Notes field

Entered in App Store Connect on 2026-12-12 (3,442 characters with the code), drafted by
Claude and shown to Jay before it went in ("Enter them"). Framed as what has changed since
1.2.0, the last approved version. The invite code in it matches Pat's in the database
(compared by fingerprint). Jay submitted the version on 2026-12-12 (read back: "Waiting for
Review").

```text
Funkfinger Bingo 1.3.0. These notes say what has changed since version 1.2.0 (build 19), which was approved in December 2026, and then what has not.

NATIVE CODE
New in this version: a widget extension (WidgetKit) for the Home Screen and Lock Screen, copying to the clipboard (write only; the app never reads it), the accelerometer for "shake for an idea" (read only while the goal editor is open; no permission is asked, and nothing leaves the phone), and Skia for drawing confetti.

NEW SINCE 1.2.0
1. A widget. Long-press the Home Screen, tap Edit, Add Widget, "Funkfinger Bingo", "My card". Small shows the card's daubs and count, medium suggests an open goal, large shows every goal. It reads the card from the phone; tapping it opens the app.
2. Move a goal. On the card, hold a square to pick it up and drop it on another; in the list view, drag the grip at the start of a row. The two swap places, with their photos and friends' cheers.
3. Shake for an idea: in the goal editor (tap an empty square), shake the phone and a sample goal fills in, as the "Give me an idea" button does.
4. Celebrations: a daub flicks a few drops of ink; a bingo sweeps mustard along the line, then the sign and paper confetti.
5. Tap your invite code on Friends, or your card's link in the share sheet, to copy it.
6. Account has a "Screen name" box: the name friends see, which the person can change or set.
7. A notification about a friend's finished goal now carries the friend's photo, when they added one.

WHAT THAT CHANGES IN OUR EARLIER ANSWERS
- Our 1.2.0 notes said a share link shows photos only if its owner turns that on. Now a new link shares the photos on finished goals unless "Share my photos" is switched off; the app says so before the first link is made. Existing links keep their setting.
- The screen name is seen only by friends; a friend can be reported with "Report" under their card, as before.
- No new data is kept about anyone and no new outside services are used. The privacy policy (https://www.funkfinger.com/bingo/privacy/) and terms were updated for the share link change before it shipped.

UNCHANGED
- Purpose: a bingo card of fun things you want to do this year, 24 goals and a free square. For adults and teenagers, alone or with a few friends. Free and open source (Apache 2.0), with no ads, purchases or subscriptions.
- No account is needed. The app opens on an introduction, then your card. Tap an empty square to write a goal; tap a goal for its details and "Mark done".
- Friends are optional: menu, "Connect!", Sign in with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's invite code. That is our test account, "Pat Pretend (test)". Pat's "Fly a kite on a windy beach" goal has a photo. Tap a goal on Pat's card to send a cheer.
- Under a friend's card: "Report", and "Remove friend", which ends the friendship for both people and gives you a new invite code.
- Menu, Account, "Delete my account" removes the account and everything in it, tells Apple to revoke Sign in with Apple, and clears the phone.
- Notifications are optional, asked for only after you have a friend, never marketing, and can be turned off in Account.
- Crash reports go to Sentry, as in 1.2.0: no name, account, goals or photos.
- No regional differences. No regulated or third-party content.

Contact: info@funkfinger.com
```

## Version 1.2.0: the Notes field

Entered in App Store Connect on 2026-12-07 (3,729 characters with the code), drafted by
Claude on 2026-12-06 and shown to Jay before it went in. Framed as what has changed since
1.0.1, the last approved version. Jay submitted the version on 2026-12-07 (his word).

```text
Funkfinger Bingo 1.2.0. These notes say what has changed since version 1.0.1 (build 16), which was approved in December 2026, and then what has not.

NATIVE CODE
New in this version: the camera and photo library (asked for only when the person adds a photo), haptics, sound, the share sheet for a picture, Apple's rating prompt, universal links for bingo.funkfinger.com, Sentry for crash reports, and a notification service extension.

NEW SINCE 1.0.1
1. A photo on a finished goal. Tap a goal, "Mark done", then take or choose a photo. It is made small on the phone. When the person is signed in it is kept in their account, in private storage.
2. Friends see that photo on the person's card. Nobody else does, unless the owner turns on "Show my photos" for their own share link. That is off to start.
3. Marking a goal done is now a button on the goal's details ("Mark done" / "Not done yet"). There is no press and hold any more.
4. Send your card as a picture: the share button under the card, "A picture". Made on the phone; nothing is sent to us.
5. An invite link (bingo.funkfinger.com/invite) opens the app on Friends with the friend's code filled in.
6. A daub lands with a small tap and a thump, and a bingo with applause. Sounds are silent when the phone is on silent.
7. After a BINGO! the app may ask for Apple's rating prompt (SKStoreReviewController), at most once in 120 days.
8. The printed card shows the photo on a finished goal.
9. Crash reports. If the app crashes it sends Sentry a report: the error, the app's version, and the model of phone and iOS version. No name, account, goals, photos or IP address; no screenshots, sessions or performance data.
10. The notification service extension can put a picture on a notification that carries the https address of one. Our server does not send any yet, so today every notification arrives in words, as before.

WHAT THAT CHANGES IN OUR EARLIER ANSWERS
- User-generated content now includes photos, seen by friends (and on a share link only if its owner turns that on). "Report" under a friend's card has "A photo"; we look within 24 hours and remove content and accounts that break the terms.
- Account deletion also removes the person's photos.
- Outside services, added: Sentry (crash reports only). Still Sign in with Apple, Supabase, Expo and Amazon Web Services. Still no analytics, advertising or tracking.
- The privacy policy (https://www.funkfinger.com/bingo/privacy/) and terms were updated for photos and crash reports.

UNCHANGED
- Purpose: a bingo card of fun things you want to do this year, 24 goals and a free square. For adults and teenagers, alone or with a few friends. Free, with no ads, purchases or subscriptions.
- No account is needed. The app opens on an introduction, then your card. Tap an empty square to write a goal; tap a goal for its details.
- Friends are optional: menu, "Connect!", Sign in with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's invite code. That is our test account, "Pat Pretend (test)". Pat's "Fly a kite on a windy beach" goal has a photo (a drawing of a kite). Tap a goal on Pat's card to send a cheer.
- Under a friend's card: "Report", and "Remove friend", which ends the friendship for both people and gives you a new invite code.
- Menu, Account, "Delete my account" removes the account and everything in it, tells Apple to revoke Sign in with Apple, and clears the phone.
- Notifications are optional, asked for only after you have a friend, never marketing, and can be turned off in Account.
- No regional differences. No regulated or third-party content.

Contact: info@funkfinger.com
```

## Version 1.0.1: the Notes field

Entered in App Store Connect on 2026-12-05 (3,518 characters with the code; the field takes
4,000), written by Claude and read by Jay. Framed, as Jay asked, as what has changed since
the last approved version, then what has not. Approved; Jay released 1.0.1 on 2026-12-06.

```text
Funkfinger Bingo 1.0.1. These notes say what has changed since version 1.0 (build 13), which was approved on 5 December 2026, and then what has not.

NATIVE CODE
No change. 1.0.1 has the same native code, packages and permissions as 1.0.

NEW SINCE 1.0
1. Share your card. A signed-in person can make a link to their own card (bingo.funkfinger.com/...). The web page shows the card's title, its goals, which are done and any bingos. It shows no name, friends or cheers. Sharing is off until the person makes a link, and they can replace the link or stop sharing at any time. To see it: sign in, tap the share button under your card, then "Send link".
2. A notification when a friend finishes a goal, beside the ones for a cheer, a new friend and a bingo. On Friends, each friend has switches for goals, bingos and blackouts.
3. A card catches up between a person's devices when they come back to the app.
4. A small line at the foot of Account and Connect! says which version this is.
5. When the app opens it asks Apple's public App Store lookup what version the store has, so it can say when a newer one is out. It sends only the app's id. Nothing shows today, because there is no newer version.
6. The App Store name is now "Funkfinger Resolution Bingo". The home screen and the app itself still say "Funkfinger Bingo".

WHAT THAT CHANGES IN OUR EARLIER ANSWERS
- User-generated content: friends see each other's display name, card title and goals, as before. Now someone else can see a card too, but only if its owner makes a share link, and then without the name. Still no public profiles, search, comments or messages.
- Reporting: under every shared card on the web is "Report this card", which writes to us. As with a report about a friend, we look within 24 hours, and we can turn a link off. The terms (https://www.funkfinger.com/bingo/terms/) now cover shared cards.
- Account deletion also removes any share link.
- Outside services, added: Amazon Web Services, which hosts our web pages and emails us when a friend is reported. Still Sign in with Apple, Supabase (server and database) and Expo (updates and passing notifications to Apple). Still no analytics, advertising or tracking.
- The privacy policy (https://www.funkfinger.com/bingo/privacy/) was updated for all of this.

UNCHANGED FROM 1.0
- Purpose: a bingo card of fun things you want to do this year, 24 goals and a free square. For adults and teenagers, alone or with a few friends. Free, with no ads, purchases or subscriptions.
- No account is needed. The app opens on an introduction, then your card. Tap an empty square to write a goal, tap a goal for its details, press and hold to mark it done.
- Friends are optional: menu, "Connect!", Sign in with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's invite code. That is our test account, "Pat Pretend (test)". Tap a goal on Pat's card to send a cheer.
- Under a friend's card: "Report", and "Remove friend", which ends the friendship for both people and gives you a new invite code.
- Menu, Account, "Delete my account" removes the account and everything in it, tells Apple to revoke Sign in with Apple, and clears the phone.
- Notifications are optional, asked for only after you have a friend, never marketing, and can be turned off in Account.
- No regional differences. No regulated or third-party content.

Contact: info@funkfinger.com
```

Checked the same day: the code in the field is Pat's current one. No recording is attached to
1.0.1.

## Version 1.0: what went back with build 13

Apple sent version 1.0 (build 10) back on 2026-12-03 under guideline 2.1, "Information
Needed": a screen recording, and five things to put in the Notes field under App Review
Information. Drafted by Claude on 2026-12-04. Build 13 went back with these, and Apple
approved it on 2026-12-05.

### The Notes field

Paste this, with Pat's invite code in place of `<CODE>`. The code is not kept in this
repository, which is public; read it from the database on the day
(`select friend_code from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'`).
The field takes 4,000 characters; this is about 2,600.

```text
Thank you for looking at Funkfinger Bingo. A screen recording from an iPhone is attached.

PURPOSE AND AUDIENCE
A bingo card of fun things you want to do this year: 24 goals of your own and a free
square. You mark a goal done when you do it, and a full line is a BINGO. It is for
adults and teenagers who like setting goals for themselves, alone or with a few
friends. It is free, with no ads, purchases or subscriptions.

HOW TO REACH THE MAIN FEATURES
No account is needed. The app opens on an introduction, then your card.
- Tap an empty square to write a goal. Tap a goal to see its details. Press and hold a
  goal to mark it done.
- The buttons at the top switch between the grid and a list, and print the card.
- Friends are optional. Open the menu at the bottom and choose "Connect!", then Sign in
  with Apple. Any Apple ID works; there is no other sign-in and no demo account.
- After signing in, the menu has "Friends" and "Account".
- To see a friend's card, open Friends and type <CODE> where it asks for a friend's
  invite code. That is a test account of ours named "Pat Pretend (test)". Open Pat's
  card and tap a goal to send a cheer (one of five emoji).

USER-GENERATED CONTENT
Friends see each other's display name, card title and goals. Nobody else can. People
become friends only by typing each other's invite code. There are no public profiles,
no search, no comments and no messages.
- Agreeing to terms: the Connect! screen says what is not allowed and links to the
  terms (https://www.funkfinger.com/bingo/terms/) above the sign-in button.
- Reporting: under a friend's card, "Report". It asks what is wrong and is kept on our
  server with a copy of what was reported. We look at reports within 24 hours and
  remove content and accounts that break the terms.
- Blocking: under a friend's card, "Remove friend". It ends the friendship for both
  people at once, removes the cheers between them, and gives you a new invite code, so
  the removed person cannot come back with the old one.

ACCOUNT DELETION
Menu, Account, "Delete my account". It removes the account and everything in it from
our server, tells Apple to revoke Sign in with Apple, and clears the phone.

NOTIFICATIONS
Optional. The app asks only after you have a friend and tap "Yes, tell me". They say
when a friend cheers you on, becomes your friend or gets a bingo. Never marketing. They
can be turned off in Account.

OUTSIDE SERVICES
- Sign in with Apple, for sign-in.
- Supabase, which hosts our server and database.
- Expo, for app updates and for passing notifications to Apple's push service.
No analytics, advertising or tracking services.

REGIONAL DIFFERENCES
None. The app is the same everywhere it is available, in English.

REGULATED OR THIRD-PARTY CONTENT
None. All the content is written by the people using the app.

Contact: info@funkfinger.com
```

### The recording

Apple asked for a recording from a real phone on the current iOS, from launching the
app. On build 13, in this order:

1. Launch, the introduction, the card. Write a goal, hold to mark it done.
2. Menu, Connect!, the words about what is allowed and the terms link, Sign in with Apple.
3. Friends: your code, then enter Pat's code. Open Pat's card, send a cheer.
4. "Yes, tell me" on the notifications card, and iOS's permission question.
5. Under Pat's card: "Report", through to the thank-you. Then "Remove friend".
6. Account, "Delete my account", through to the splash.

Step 6 deletes the account doing the recording. Recording as Jay wipes his card on the
server; save its rows first and put them back afterwards (the restore file,
`supabase/.env.restore-board.sql.local`, with Jay's yes for the write).

### Before pressing Resubmit

- The privacy policy on funkfinger.com covers notifications, reports and wrong codes
  (`../website-handoff.md`).
- The App Privacy answers in App Store Connect match `README.md`.
- Build 13 is the build selected on the version.
- The Notes field is filled and the recording attached.
- Reports are looked at within a day. Today that is a query on `private.reports`
  (`../open-questions.md`, "Reports").
