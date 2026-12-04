# App Review notes

What goes back to Apple with build 13. Apple sent version 1.0 (build 10) back on
2026-12-03 under guideline 2.1, "Information Needed": a screen recording, and five
things to put in the Notes field under App Review Information. Drafted by Claude on
2026-12-04; nothing here has been sent. Replying and resubmitting are Jay's to do.

## The Notes field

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

## The recording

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

## Before pressing Resubmit

- The privacy policy on funkfinger.com covers notifications, reports and wrong codes
  (`../website-handoff.md`).
- The App Privacy answers in App Store Connect match `README.md`.
- Build 13 is the build selected on the version.
- The Notes field is filled and the recording attached.
- Reports are looked at within a day. Today that is a query on `private.reports`
  (`../open-questions.md`, "Reports").
