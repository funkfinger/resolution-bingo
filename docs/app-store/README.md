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
`info@funkfinger.com`, which cannot receive mail yet. Still to fill in: who makes the app
(`MAKER_NAME` in the page). Not hosted yet; App Store Connect needs its public address.
Getting it, a support page and the email address live is in `../website-handoff.md`.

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
