# Asking for a rating

Status: built 2026-12-06, tested against a fake; Apple's prompt has not been seen from this app.
Changed 2026-12-21 to ask after sealing too (below).

Ratings are how other people decide whether to try the app. Apple has its own
prompt for it (stars, in the app, no leaving). We ask it to show at a
happy moment, and rarely.

Jay, 2026-12-21: ratings were slow to come (two after 1.4.0 went on sale), and a first bingo can
take weeks. Sealing a full card is the first good moment: real effort just finished, and a good
feeling. So the first ask is after sealing, and a bingo is the later one.

## For the person

- I seal my card, or get a bingo or a blackout. The sign plays. When it has gone, Apple's
  "Enjoying Funkfinger Bingo?" may appear. I tap stars, or "Not Now". Either way I'm back on my
  card. For most people that is after sealing, since sealing comes first.
- It never comes up while I'm doing something, and never because I *haven't* done something.
- It doesn't come back at the next bingo. If it asked at sealing, a bingo in the next 120 days
  doesn't ask again. This phone asks at most once every 120 days,
  and Apple shows it at most three times a year, and never if I've turned off
  "In-App Ratings & Reviews" in the phone's App Store settings.

## How it works

- `src/rating/reviews.ts` is the only file that talks to `expo-store-review`;
  everything else takes a `Reviews` (`available`, `ask`), so tests pass a fake.
- `src/rating/rating.ts` has the rule (`timeToAsk`, `RATING_WAIT_DAYS`) and
  `askForRating`, which `BoardScreen` calls when a `BingoSign` (SEALED!, BINGO! or BLACKOUT!)
  says it is done.
- The phone remembers when it last asked (`rating.v1`, on `DEVICE_KEYS`). Nothing
  goes to our server: no change to what is kept about a person.
- The ask is remembered before it is made, so a refusal is not retried at the next bingo.
- Where the prompt can't show, nothing is asked and nothing remembered. That includes
  **TestFlight**: Apple doesn't take ratings from test builds, so it can only be seen
  in a development build (where it always shows, and submits nothing) or in the
  App Store copy.

## Done looks like

- [x] Asked when a sign finishes, sealing included; not before, and not for a plain daub.
- [x] Not asked again within 120 days on the same phone.
- [x] Quiet when anything fails.
- [ ] Seen for real: only possible once 1.1 is on the App Store.

## Not in this slice

A "Rate the app" row on Account (a link to the store page, for someone who wants
to without waiting for a bingo). Asking at other moments.
