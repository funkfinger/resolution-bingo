# App Store material

Apple's rules for each field of the product page, and how this app applies them, are in
`product-page.md`. This file records what was entered and when.

## Screenshots

`screenshots/` holds the iPhone screenshots for the product page (1206 × 2622, the
"iPhone with Dynamic Island (medium display)" slot) and `screenshots/ipad/` the iPad ones
(2064 × 2752, the "iPad 13\" display" slot). PNG with no alpha channel. Both sets were
retaken on 2026-12-06 from `main` (`939ff7f`, the commit build 18 was made from) for version
1.1.0. Jay has seen them, and they were uploaded to version 1.2.0 on 2026-12-07. They show the card without the hold: the hint reads "Tap a goal for
details.", and a goal is marked done from its details. No shot shows a photo on a goal. The
set before this one (2026-12-05, `8bfad17`, in git history) is what version 1.0.1 has.

| File | Shows |
|---|---|
| `01-splash.png` | The introduction's splash |
| `02-fill-your-card.png` | Introduction: "Fill your card" |
| `03-board.png` | The board with two bingos |
| `04-bingo.png` | The BINGO! sign and confetti |
| `05-list.png` | The list view |
| `06-goal-editor.png` | Editing a goal, with "Give me an idea" |
| `07-board-dark.png` | The board in dark |
| `08-details.png` | A square's details |

Order on the product page: 03, 04, 02, 05, 08, 06, 07, 01.

## The captioned set

`screenshots/captioned/` (iPhone) and `screenshots/ipad/captioned/` (iPad) hold the five
captioned screenshots made from the raw ones by `captions/compose.py` in the
`app-store-screenshots` skill; `all-five.png` in each is the five side by side. Made on
2026-12-09. The words and look are Jay's (design session of 2026-12-08). Differences from the
five that session made, which are what version 1.2.1's iPhone slot holds: the enlarged square
on "Daub it done" is now "See a comet", the goal whose details are showing (it was "Kayak a
lake"; Jay spotted it); the Friends picture is retaken at full size; and there is an iPad set.
`09-friends.png` and `10-comet-done.png` are raw pictures made only for this set. The other
raw screenshots are still the 2026-12-06 ones, from before 2026-12-08's button and checkbox
changes. Jay saw both sets on 2026-12-09 and said to upload them; they went onto version
1.2.1's iPhone and iPad slots that day through Apple's API, five each, in order, and were read
back from it. In the Asset Library they are `iphone-1-fun-things.png` and so on, and
`ipad-…`, so they can be told from the design session's five, which came off the version and
stay in the library. The 2026-12-06 eight came off the iPad slot and stay there too.

A sixth, iPhone only, was added on 2026-12-12 for the widget (version 1.3.0):
`6-progress-at-a-glance.png`, "Progress / at a glance" on tomato (`#FF6A4D`, the one colour of
the palette the other five don't use), made from `11-home-widgets.png` (the iPhone 17
simulator's Home Screen in dark, with the small and medium widgets, from a Release build).
The headline is Jay's pick of four; the break after "Progress" is forced (`\n` in
`shots.json`) so "a" doesn't end the first line. There is no iPad widget picture, so the shot
is marked `"only": ["iphone"]`. `all-six.png` is the six side by side. On Jay's word the
same day it went onto version 1.3.0's iPhone slot through Apple's API as
`iphone-6-progress-at-a-glance.png`, sixth after the five (which were already there and were
not sent again), and was read back from it: six on iPhone, the iPad slot's five unchanged.

Run `compose.py` with a current Pillow: Xcode's Python has Pillow 9.5, which fails on the
phone's island. `uv run --no-project --with pillow python compose.py …` works. A newer
Pillow draws the first five a few pixels differently from the committed files, so they were
left as they are (they are what App Store Connect holds).

On 2026-12-15, for version 1.4.0, the iPhone set's first five were retaken from `main`
(`1128422`): the board now has print and share beside Board / List, the details have the photo
buttons, and Friends has the alert choices. The raw `03`, `04`, `07`, `08`, `09` and `10` are
new (`08` now shows Done ticked, so the blot and the photo buttons are in it); `01`, `02`, `05`
and `06` are not used by the captioned set and were left as they were. The pictures came from a
Release build on the simulator, since Expo Go can't run the app any more (the skill says how).
The widget shot is unchanged. The iPad set's five were retaken the same way the same day, on the
iPad Pro 13-inch (M5) simulator (the comet crop in `shots.json` moved a little). Uploaded to 1.4.0
the same day through the API, under new names (`iphone-1-fun-things-140.png` to
`iphone-5-share-your-progress-140.png`, then the unchanged `iphone-6-progress-at-a-glance.png`;
`ipad-1-fun-things-140.png` to `ipad-5-share-your-progress-140.png`), and read back with `look`:
six on iPhone, five on iPad, in that order.

## Retaking them

Retake them when the look of the board changes. The steps, the sample board and a helper
script are in the `app-store-screenshots` skill (`.claude/skills/app-store-screenshots/`).

## Privacy

The privacy policy's one copy is `site/src/bingo/privacy.md`, live at
`https://www.funkfinger.com/bingo/privacy/` (one copy decided 2026-12-03; it came to this
repository with the rest of the website on 2026-12-12). It was drafted 2026-12-02 by Claude from what the app and
server do, and has not been reviewed by a lawyer. Notifications, reports and wrong invite
codes were added and published on 2026-12-04.

When a change here alters what the app or server keeps about a person, the policy has to
change with it. The steps, the three public addresses and how the site is published are in
`../website-handoff.md`.

The answers for App Store Connect's App Privacy questions, from what the app and server
hold (checked 2026-12-04). Read from App Store Connect on 2026-12-05: published, with four
data types (User ID, Device ID, Name, Other User Content), so the Device ID line is entered:

- Data is collected: yes (only when someone signs in).
- Contact Info, Name: the display name Apple shares.
- User Content, Other User Content: goals, board title, done dates, cheers, photo captions
  (added 2026-12-13; no change to the answers needed).
- Identifiers, User ID: the account id and invite code.
- Identifiers, Device ID: the push token, one per phone, kept only while notifications
  are on.
- User Content, Other User Content also covers a report: the reason, and a copy of the
  reported friend's name and goals.
- For each: used for App Functionality, linked to the person, not used for tracking.
- Not collected: email address (the app asks Apple for the name only, and none is stored),
  location, contacts, photos, usage data, diagnostics. No analytics, ads or crash reporting.

The times of wrong invite codes are kept for an hour to limit guessing; they fit no
App Privacy category and are in the policy only.

If the app starts collecting anything else (a photo on a square, analytics),
update the policy and these answers in the same pull request.

Coming with crash reporting (`../features/crash-reporting.md`; not entered, and not true
until that pull request is merged): Diagnostics, Crash Data: a report when the app crashes
or hits an error. Not linked to the person, for app functionality, not used for tracking.
The "no crash reporting" line above goes then.

Coming with photos in the account (`../features/square-details.md`, slice 2; not entered,
and not true until that migration is applied): User Content, Photos or Videos: a photo
added to a done goal. Linked to the person, for app functionality, not used for tracking.

## Submission

Version 1.0 (build 10) was submitted to App Review on 2026-12-03, from App Store Connect
in the browser. What was entered that day:

- Content Rights: no third-party content.
- App Privacy: the answers above, published.
- Price: free. Available in 174 of 175 countries and regions; China mainland is left out
  because it asks new apps for a security assessment and other filings.
- Release: manual. Approval does not put the app on the store; someone has to release it.

Apple sent it back the same day asking for information and a recording. The draft
answer, the recording's steps and the checklist are in `review-notes.md`.

Build 13 (1.0.0), with reporting and removing a friend, went back to review after that.
Apple approved it for distribution on 2026-12-05, and Jay released it the same day.

Read from App Store Connect on 2026-12-05:

- Before the release, the version showed "1.0 Pending Developer Release".
- Business, Agreements: the Free Apps Agreement is Active (2026-11-30 to 2027-03-03), which
  is the one a free app needs. The Paid Apps Agreement is "New" (not signed); it is only
  needed to charge for something.
- Business also says the trader question for the European Union (the Digital Services Act)
  has not been answered. Until Jay answers it, the app is not offered in the EU. The answer
  is a legal statement about him, so it is his to give.

Version 1.0.1 (build 16) was prepared on 2026-12-05. Apple approved it, and Jay
released it on 2026-12-06 (his word; not read back from App Store Connect). The steps are in the `prepare-store-version` skill. Entered that
day and read back after a reload:

- Build: 16 (1.0.1).
- Name, keywords: see "The store name" below.
- What's New: "Share your card with anyone: a new button makes a link that shows your card
  in a browser. Hear when a friend finishes a goal, and choose what you hear about each
  friend. Your card now catches up between your iPhone and iPad when you come back to the
  app."
- Review notes: rewritten as what has changed since 1.0 (`review-notes.md`). The invite code
  in them matches Pat's in the database (compared by fingerprint).
- Screenshots: eight for iPhone and eight for iPad, as above.
- Left as they were: subtitle, description, promotional text, price and availability.
  Release is still manual, "Sign-in required" is off.
- Not there: the screen recording sent with 1.0. An attachment does not carry to a new
  version, and Apple has not asked for one this time.

Version 1.2.0 (build 19) was prepared on 2026-12-07, in place of 1.1.0
(`docs/decisions.md`, 2026-12-06). Jay had created the version; he asked for the rest to be
entered. Jay submitted it to App Review from his computer on 2026-12-07 (read back that
day: "Waiting for Review"). Jay said on 2026-12-08 that 1.2 is live (his word). Entered that day and read back after a
reload:

- Build: 19 (1.2.0).
- What's New: "Add a photo to a goal you've done, and see your friends' photos on their
  cards. Marking a goal done is now a button on the goal, with a satisfying thump, and a
  bingo gets a round of applause. Send your card as a picture, or invite a friend with a
  link that opens the app. Your printed card shows your photos too."
- Review notes: `review-notes.md`, "Version 1.2.0" (3,729 characters with the code). The
  invite code in them matches Pat's in the database (compared by fingerprint), and the kite
  is on Pat's "Fly a kite on a windy beach" (read from the database).
- Screenshots: the 2026-12-06 set, eight for iPhone and eight for iPad, in place of the
  1.0.1 set, which was removed from this version (it stays in the Asset Library).
- Left as they were: name, subtitle, keywords, description, promotional text, price and
  availability. Release is manual, "Sign-in required" is off. No attachment.
- App Privacy: Jay added "Crash Data" (app functionality, not linked to the person) and
  "Photos or Videos" (app functionality, linked) and published them on 2026-12-06. Not read
  back by Claude.
- The public support page does not mention the hold (read 2026-12-06), so it needed no change.

Version 1.2.1: Jay created it on 2026-12-09 and asked for the captioned screenshots from his
design session to go on it. Done that day through Apple's API (`store.sh` in the
`app-store-screenshots` skill) and read back from it; not seen on the page, since the browser's
session had expired. Not submitted.

- iPhone slot, in order: `1-fun-things.png`, `2-daub-it-done.png`,
  `3-connect-with-your-people.png`, `4-earn-your-bingos.png`, `5-share-your-progress.png`.
  The files are `docs/design/handoff-2026-12-08/store-screenshots/set/` on the design
  session's branch (pull request 121); the third is `3-your-people.png` there, sent under a
  new name because an earlier one with the old headline ("Share it with your people") is
  still in the Asset Library.
- The 2026-12-06 eight came off this version's iPhone slot and stay in the Asset Library.
- iPad slot: the 2026-12-06 eight at first; replaced later that day (see "The captioned set").
- Both slots were replaced later that day by the set made in this repository ("The captioned set").
- The design session's notes call the five placeholders: the third is a stand-in Friends
  picture, and the screens are from before 2026-12-08's button and checkbox changes.
- Not touched: the product page header (it reads "funk finger Bingo", from before the name was
  settled), the build, What's New, review notes and everything else.

Version 1.3.0 (build 22) was prepared on 2026-12-12 and submitted to App Review the same day. The version already existed (it carried
the captioned screenshots, above). Jay asked for the release to be set up and for "Free and
Open Source" up front in the description; the words were shown to him first. Entered that day
and read back after a reload:

- Build: 22 (1.3.0).
- What's New: "Put your card on your Home Screen or Lock Screen with the new widget. Hold a
  square to pick it up and drop it anywhere on your card. A bingo now sweeps mustard along the
  line and rains paper confetti, and every daub flicks a little ink. Stuck for a goal? Shake
  your phone for an idea."
- Description: a new second paragraph, "Free and open source: no ads, no purchases, no
  tracking, and the code is on GitHub." The rest as it was (it does not yet mention friends,
  photos or the widget).
- Review notes: `review-notes.md`, "Version 1.3.0" (3,442 characters with the code). The
  invite code in them matches Pat's in the database (compared by fingerprint).
- Screenshots: as they were, six on iPhone and five on iPad (the captioned set). They are from
  before the list's grip moved left and "Done" moved under the goal; neither shows in them.
- Keywords (later that day, Jay's choice): "card" swapped for "free":
  `goals,new year,bucket list,habit,tracker,fun,challenge,2027,free,planner,friends,yearly,resolutions`
  (99 of 100). Claude noted Apple's guideline 2.3.7 discourages pricing words in metadata;
  Jay kept "free" and "bucket list".
- Promotional text (the same evening): " Free and open source." added at the end (150 of 170).
  It can be changed at any time without review.
- Left as they were: name, subtitle, price and availability. Release is manual,
  "Sign-in required" is off. No attachment.
- Submitted: Jay pressed "Add for Review" on 2026-12-12 and sent build 22 to App Review.
  Read back that evening: "1.3.0 Waiting for Review".
- Approved by Apple on 2026-12-13 and released by Jay by 2026-12-14 (his word, not read back).

Version 1.4.0 (build 23) was created on 2026-12-15 through the API (`store.sh create_version`) and
prepared the same day, also through the API (`store.sh set_listing` and `choose_build`; the
`prepare-store-version` skill). Each text was shown to Jay first ("Enter them"). Read back with
`store.sh listing`, each field equal to what was drafted:

- Build: 23 (1.4.0).
- Subtitle: `New Year's goals with friends` (29 of 30), and keywords as planned below ("Planned for
  1.4.0").
- Promotional text (Jay's words, 158 of 170): "Twenty-five squares of fun things you'd love to do
  this year. Daub them off as you go for BINGO! Share your progress with friends - it's free and
  open source."
- What's New: "Seal your card! Fill it in, then hold the wax stamp to seal it and start daubing.
  Unseal it any time to change things. Print your card in colour or ink-saving black and white,
  photos and all. Write a caption under a goal's photo for your friends to see. A bingo now rolls
  through your hand as five strong taps, and the app opens on its own icon."
- Description (1,011): the first two paragraphs and the last line as before; the middle now says
  "Seal your card" and lists photos with captions, friends, sharing and printing, and the widget.
- Review notes: `review-notes.md`, "Version 1.4.0" (3,074 characters with the code). The invite
  code in them matches Pat's in the database (compared by fingerprint), and Pat's card is sealed
  with six goals done (read from the database, counts only).
- Screenshots: the 2026-12-15 set, six on iPhone and five on iPad (above).
- Left as they were: name, price and availability; release, "Sign-in required" and App Privacy
  were not touched.
- Submitted: Jay pressed "Add for Review" on 2026-12-15. Read back through the API that day:
  "1.4.0 WAITING_FOR_REVIEW" with build 23; 1.3.0 is still the version on the store.

Known going in: build 10's built-in code is from before the Apple token change
(`docs/features/delete-account.md`), so on a first launch "Delete my account" removes the
account without telling Apple. From the second launch the over-the-air update is running
and it does. Jay chose to submit build 10 rather than wait for a new build.

## The store name

The listing as read from App Store Connect on 2026-12-05 (English, U.S.):

- Name: `Funkfinger Bingo` (16 of 30 characters)
- Subtitle: `A bingo card for your year` (26 of 30)
- Keywords: `resolution,goals,new year,bucket list,habit,tracker,fun,challenge,2027,card,planner` (83 of 100)

"resolution" is already a keyword, so a search for "resolution bingo" has
both words to match today. Whether it finds the app, and how high, has not
been tried.

Jay asked (2026-12-05) what it would take to be called "Funkfinger
Resolution Bingo", for search, and chose the store name only. Entered on
version 1.0.1 that day; it is reviewed with that version and shows on the
store when it is released:

- Name: `Funkfinger Resolution Bingo` (27 of 30). It is a field in App Store
  Connect, apart from the name built into the app, so no code and no build.
  The name can only be edited on a new version. The home screen and the
  app's own words stay "Funkfinger Bingo".
- Keywords: `goals,new year,bucket list,habit,tracker,fun,challenge,2027,card,planner,friends,yearly,resolutions`
  (99 of 100). A word in the name need not be repeated in the keywords, so
  "resolution" made room for others. Not checked against how Apple treats
  plurals.
- Subtitle: unchanged.

Not done, and not planned: the name in the app as well (`expo.name` in
`app.json` and `APP_NAME` in `src/app-name.ts`; a test keeps them together).
`app.json` is part of the native side, and the home screen shows about
twelve characters under the icon, so the longer name would be cut short
there.

### Planned for 1.4.0 (Jay, 2026-12-15)

Searches for "new year bingo" found the app about 139th on 2026-12-15, under casino bingo
games, and "new year's bingo" not at all; "resolution bingo" found it 2nd (Apple's public search
API, close to the store's search but not the same). "Year", "years" and "year's" are matched as
different words, so all three are covered. Entered on 1.4.0 on 2026-12-15 and read back:

- Name: unchanged, `Funkfinger Resolution Bingo`.
- Subtitle: `New Year's goals with friends` (29 of 30).
- Keywords: `year,years,resolutions,bucket list,vision board,intentions,printable,print,challenge,2027,free,card`
  (99 of 100). Out: goals, new year, friends (now in the subtitle), yearly, fun, tracker, planner;
  then nye and habit, to make room for printable and print (Jay, the same day: some people may use
  the app just to print their card, and printing now has colour and black and white).

Check the same searches again a week or two after 1.4.0 is on the store.

Version 1.4.1 was created on 2026-12-21 through the API (`store.sh create_version`), for the new
store name (`docs/decisions.md`, 2026-12-21). Entered the same day through the API, each shown to
Jay first, and read back with `store.sh listing`:

- Name: `New Year Resolution Bingo 2027` (30 of 30). Subtitle unchanged.
- Keywords (98): `funkfinger,years,goal,resolutions,bucket list,vision board,printable,print,challenge,free,card,nye`.
- What's New (247): "Having fun? Pass it on! At the bottom of Account there's now a link to give
  to Peer Solutions, a charity that helps young people in Arizona. It opens their own page in
  Safari, straight to them. Same card, same fun, and a new name on the App Store."
- Review notes: `review-notes.md`, "Version 1.4.1".
- Build 24 put on it the same day; screenshots carried over from 1.4.0 (six iPhone, five iPad).
  Promotional text and description carried over from 1.4.0.
- Jay submitted it, and it went on sale on 2026-12-22 (read back through the API: READY_FOR_SALE;
  Apple's lookup gives 2026-12-22 04:54 UTC and the name "New Year Resolution Bingo 2027").

