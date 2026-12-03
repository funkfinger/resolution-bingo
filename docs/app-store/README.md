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

`privacy-policy.md` is the policy's words; `privacy-policy.html` is the same words as one
self-contained page (no scripts, fonts or images from elsewhere) for hosting. Change both
together. Drafted 2026-12-02 by Claude, not reviewed by a lawyer. The contact address is
`info@funkfinger.com`.

Live since 2026-12-02 (both answer 200, no scripts or outside resources, and the hosted
policy's words match `privacy-policy.html`):

- Privacy policy: `https://www.funkfinger.com/bingo/privacy/`. Entered in App Store Connect,
  App Privacy, "Privacy Policy URL".
- Support: `https://www.funkfinger.com/bingo/support/`. Entered on the version page,
  "Support URL".
- Home: `https://funkfinger.com/bingo`, already the "Marketing URL".

funkfinger.com now has a mail record (Google). That a message to the address reaches Jay
has not been checked from here. If the hosted policy changes, bring both files here back in
step.

Every change to the policy gets a dated line in its "Changes" section (newest first) and a
new "Last updated" date, in both files and on the hosted page. The hosted page does not have
that list yet, nor the "Funkfinger / Bingo" line at the top that the support page has (both
added here 2026-12-02); it needs this version uploaded. That line is navigation, not policy,
so it is in the `.html` only. So is the footer: the copyright line and a link to this
repository (the GitHub mark is drawn in the page, not loaded). The footer calls the app
open source; the licence is Apache 2.0 (`LICENSE` and `NOTICE` at the top of the repository,
`docs/decisions.md`, 2026-12-02). How the site is hosted, and how to publish a change to it, is in `../website-handoff.md`.

The answers for App Store Connect's App Privacy questions, from what the app and server
hold (checked 2026-12-02):

- Data is collected: yes (only when someone signs in).
- Contact Info, Name: the display name Apple shares.
- User Content, Other User Content: goals, board title, done dates, cheers.
- Identifiers, User ID: the account id and invite code.
- For each: used for App Functionality, linked to the person, not used for tracking.
- Not collected: email address (the app asks Apple for the name only, and none is stored),
  location, contacts, photos, usage data, diagnostics. No analytics, ads or crash reporting.

If the app starts collecting anything else (a photo on a square, notifications, analytics),
update the policy and these answers in the same pull request.
