# App Store material

## Screenshots

`screenshots/` holds the iPhone screenshots for the product page (1206 × 2622, the
"iPhone with Dynamic Island (medium display)" slot) and `screenshots/ipad/` the iPad ones
(2064 × 2752, the "iPad 13\" display" slot). PNG with no alpha channel. Both sets were
taken on 2026-12-01 from `main` and uploaded to version 1.0 in App Store Connect.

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

## Retaking them

Retake them when the look of the board changes. The steps, the sample board and a helper
script are in the `app-store-screenshots` skill (`.claude/skills/app-store-screenshots/`).

## Privacy

The privacy policy is not kept in this repository. Its one copy is
`bingo/privacy/index.html` in `funkfinger/funkfinger-site`, live at
`https://www.funkfinger.com/bingo/privacy/` (decided 2026-12-03; until then a copy lived
here, and it is in git history). It was drafted 2026-12-02 by Claude from what the app and
server do, and has not been reviewed by a lawyer. Notifications, reports and wrong invite
codes were added and published on 2026-12-04.

When a change here alters what the app or server keeps about a person, the policy has to
change with it. The steps, the three public addresses and how the site is published are in
`../website-handoff.md`.

The answers for App Store Connect's App Privacy questions, from what the app and server
hold (checked 2026-12-04; the Device ID line and reports are new with build 13 and are
not yet entered in App Store Connect):

- Data is collected: yes (only when someone signs in).
- Contact Info, Name: the display name Apple shares.
- User Content, Other User Content: goals, board title, done dates, cheers.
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
Resolution Bingo", for search. Prepared, not decided and not entered:

- **The store name only (recommended).** Name: `Funkfinger Resolution Bingo`
  (27 of 30). It is a field in App Store Connect, apart from the name built
  into the app, so no code and no build. The name can only be edited on a
  new version and is reviewed with it; 1.0.1 (build 16) has not been
  submitted, so it can go with that. The home screen and the app's own words
  stay "Funkfinger Bingo".
- **Keywords, if the name changes.** A word in the name need not be repeated
  in the keywords, so "resolution" there could make room for others. A
  start: `goals,new year,bucket list,habit,tracker,fun,challenge,2027,card,planner,friends,yearly,resolutions`
  (99 of 100). Not checked against how Apple treats plurals.
- **In the app as well.** `expo.name` in `app.json` and `APP_NAME` in
  `src/app-name.ts` (a test keeps them together). `app.json` is part of the
  native side, so it belongs in the 1.1 native pull request
  (`docs/features/version-1.1.md`) or not at all. The home screen shows about
  twelve characters under the icon, so the longer name would be cut short
  there.

Entering any of it is Jay's, in App Store Connect, when he submits. Write
here what was entered.

