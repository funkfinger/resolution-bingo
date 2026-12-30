# Search: where the app shows up, and why

How App Store search finds Funkfinger Bingo, where it ranked when checked, and what can move it.
The listing's fields and Apple's rules for them are in `product-page.md`; what was entered on each
version is in `README.md`.

## How Apple ranks (what is known)

Apple's own page (<https://developer.apple.com/app-store/search/>) names two kinds of signal:

- **Text:** the name, subtitle and keyword field, and the primary and secondary category. The
  description is not used for search. Words match across fields (a search for "new years bingo"
  can match "New" in the subtitle, "years" in the keywords and "Bingo" in the name), but the
  guides agree that words in the name count most, and an app whose name is the search wins.
- **Behaviour:** downloads, ratings and reviews, "and more". Apple gives no weights. Guides add
  conversion (how many who see the app get it) and recent growth.

New words take a day or two to count after a version is released.

## Where we were, 2026-12-17

1.4.0 (subtitle "New Year's goals with friends", keywords
`year,years,resolutions,bucket list,vision board,intentions,printable,print,challenge,2027,free,card`)
went on sale on 2026-12-16, so its words had counted for about a day. The app had no ratings.

Checked with Apple's public search API (`itunes.apple.com/search`, U.S., up to 200 results). That
is close to the App Store's own order but not the same, so read it as a rough guide:

| Search | Our place | First result |
|---|---|---|
| funkfinger | 1 | us |
| resolution bingo | 2 | another app named "Resolution Bingo" |
| resolutions | 47 | Resolution Tracker: Resolute |
| bingo goals | 68 | a bingo game |
| goal bingo | 83 | Charm Year: goal bingo card |
| new year bingo | 125 | a bingo game |
| bucket list bingo | 137 | Bucket List Bingo |
| new years bingo | 162 | New Year's Bingo |
| bucket list | 166 | The Bucket List App |
| bingo card, 2027 bingo, vision board, new years resolutions | not in the first 200 | |

What this says:

- **The name wins.** "New Year's Bingo", "Bucket List Bingo" and "Charm Year: goal bingo card" are
  first for their own words with no ratings at all (they are Lifestyle apps like ours).
- **After them, "bingo" belongs to bingo games:** Bingo Blitz, Bingo Bling and others, with tens
  or hundreds of thousands of ratings each. Any search with "bingo" in it fills with them, and
  matching the words in our subtitle and keywords is not enough to get past them.
- **We have no ratings,** and the new words had counted for a day.
- A search for our own name works. Someone else named "Resolution Bingo" is ahead of us for it.

## The searches we want (Jay, 2026-12-17)

**2027 bingo, new year's bingo, new year bingo, goal bingo**, and the like. Each is "bingo" plus a
New Year word. Where we were for them that day (same API, U.S.):

| Search | Our place | First result |
|---|---|---|
| 2027 bingo | not in the first 175 | bingo games |
| new year's bingo | 94 | New Year's Bingo (no ratings) |
| new year bingo | 124 | bingo games |
| new years bingo | 162 | New Year's Bingo (no ratings) |
| goal bingo | 81 | Charm Year: goal bingo card (no ratings) |
| goals bingo | 53 | bingo games; Life Bingo: Gamify your Goals (no ratings) is third |
| resolutions bingo | 13 | bingo games |
| new years resolution bingo | 35 | bingo games |
| resolution bingo | 2 | Resolution Bingo (1 rating) |

"2027" is in the keywords and "Bingo" in the name, yet "2027 bingo" doesn't find us: a match spread
across fields is weak against apps that have the words in their name.

### The name since 1.4.1 (Jay, 2026-12-21): `New Year Resolution Bingo 2027`

On the App Store since 2026-12-22, with 1.4.1; what it did to the rankings is in the next section.
Name, subtitle and keywords together, so no word is spent twice:

- Name: `New Year Resolution Bingo 2027` (30 of 30). Carries every word of the five searches that
  matter most: 2027, new, year, resolution, bingo. `New Year's Resolution Bingo 2027` was the
  other choice but is 32. The apostrophe looked like it hardly mattered (it does for us, see below): "New Year's Bingo" is first for "new year
  bingo", "new years bingo" and "new year's bingo" alike, and names with and without it mix at the
  top of all three spellings of "new year resolution" (checked 2026-12-21).
- Subtitle: unchanged, `New Year's goals with friends`. Keeps "goals" and "friends".
- Keywords: `funkfinger,years,goal,resolutions,bucket list,vision board,printable,print,challenge,free,card,nye`
  (98 of 100). "funkfinger" keeps a search for our name working; "years", "goal" and
  "resolutions" cover the other spellings in case Apple doesn't join them.

What it costs:

- "Funkfinger" leaves the store name (it stays on the home screen and in the app as "Funkfinger
  Bingo"; "Bingo" in both keeps them close enough for Apple).
- "2027" in the name dates it: it has to change to 2028 next autumn, with a version.
- The name changes only with a new version, which needs a build with the new version number
  (1.4.1, the same code), and App Review. In season, every day counts.

Earlier drafts: `2027 Bingo: New Year's Goals` (28) and `New Year's Goal Bingo 2027` (26), with
the subtitle `Resolution card with friends`.

## After the new name (1.4.1, on sale 2026-12-22)

Same API, U.S. The 12-21 column is the old name; 12-22 is the day the new one went on sale (the
midday check). "None" is not in the results at all (about 160 to 180 apps); a blank was not checked.

| Search | 12-21 | 12-22 | 12-25 | 12-26 | 12-27 | 12-28 | 12-30 |
|---|---|---|---|---|---|---|---|
| bingo 2027 | | 3 | 1 | 1 | 10 | 3 | 25 |
| new year resolution bingo | | 1 | 1 | 1 | 1 | 1 | 1 |
| resolution bingo 2027 | | 1 | 1 | 1 | 1 | 1 | 1 |
| resolution bingo | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| new year resolutions | | 112 | 11 | 11 | 11 | 9 | 9 |
| new year bingo | 146 | 146 | 12 | 12 | 2 | 2 | 3 |
| new year resolution | | 11 | 13 | 13 | 1 | 2 | 2 |
| new years bingo | 156 | 102 | 20 | 20 | 8 | 41 | 39 |
| 2027 bingo | none | none | 34 | 34 | 38 | 27 | 15 |
| goal bingo | | 91 | 36 | 36 | 49 | 9 | 104 |
| new year's bingo | 124 | 113 | 37 | 37 | 27 | 4 | 3 |
| bingo card 2027 | | 162 | 165 | 165 | 145 | 74 | 66 |

What this says:

- **The name change was followed by big gains:** within three days "new year bingo" went from 146 to
  12, and it has been 2 or 3 since 12-27. We were in the first ten for 9 of the 12 searches on 12-28
  and 7 on 12-30. The ads ran and downloads grew in the same days, so the name is the likely cause,
  not a proven one.
- **Places swing a lot from day to day.** "goal bingo" went 49, 9, 104 over the last three
  checks, and "bingo 2027" went 10, 3, 25. Look at several days before changing anything for one of
  them.
- **Word order matters:** "bingo 2027" found us in the first ten every day until 12-30 (25th). "2027
  bingo" has never done better than 15th, but that was on 12-30, its best day yet.
- **Spelling matters, but not steadily:** "new year bingo", "new years bingo" and "new year's bingo"
  give us different places each day, and which of the last two does better has changed.
- "Resolution Bingo" (1 rating) was still ahead of us for its own name on 12-26. We have 3
  ratings (12-30).

## What can move it

1. **Ratings.** The app asks after a bingo (`docs/features/rating-prompt.md`). Friends and testers
   who use it can rate it on the store. Every guide counts ratings, and we have none.
2. **The name.** The most powerful field, 30 characters, changed only with a new version, and
   reviewed with it. "Funkfinger" takes 11 of them and finds nobody but us. A name such as "New
   Year's Resolution Bingo" (27) would carry new, year's, resolution and bingo. Jay's call; the
   name in the app and on the home screen stays as it is.
3. **Searches where the others are small.** The apps ahead of us on "goal bingo", "bucket list
   bingo" and "new years bingo" have no ratings either. These can be won; "bingo" alone cannot.
4. **A secondary category** (indexed by Apple). There is none now. Productivity would fit.
5. **Wait and check again** a few days after a release, before changing more.
6. **Apple Ads** (below).

## Apple Ads (paid)

Ads appear at the top of search results for words we choose. Advice from guides by indie
developers and ad vendors (not Apple; their cost figures vary widely):

- Use Apple Ads Advanced (Basic doesn't let you choose words), the U.S. only, and **exact match**
  on 5 to 15 words. Leave "Search Match" (Apple choosing the words) off: on a small budget it
  spends on searches that don't fit.
- A daily cap of about $5 to $10, and a highest price per tap starting around $0.50 to $1.50.
  Read the "search terms" report each week, drop words that get taps but no downloads.
- Bidding on our own name is cheap and stops another app's ad sitting above us.
- The season is short: New Year's searches are now to mid-January.
- Words to try first, the searches above: 2027 bingo, new year's bingo, new years bingo, new year
  bingo, goal bingo, goals bingo, resolution bingo, resolutions bingo, and our own name. Ads can
  put us first for them now, while the name and ratings take weeks.

Setting up the account and paying is Jay's.

Sources read 2026-12-17: Apple's search page above; AppTweak and AppRadar on ranking factors;
Airbridge, Emrld Labs and other indie write-ups on Apple Ads.

### Running: "US Search - New Year bingo words" (from 2026-12-17)

Set up in Apple Ads Advanced on 2026-12-17, with Jay's yes to the numbers. Jay made the account
and added the payment method.

- Search results, United States only. Daily budget $6, Dec 17, 2026 to Jan 23, 2027, 11:59 PM
  (Phoenix time): 37 days by Apple's count, so about $225 at most (Apple notes a day's spend can
  run over a little). Apple Ads has no total-budget field; the end date is the cap. First set to
  $10 a day ending Dec 31; changed the same day at Jay's word (about three-quarters of the way
  through January, $6 or $7 a day; $6 was used). Read back after a reload.
- Bidding: manual ("Manage Bids"), default highest price per tap $1.00 (Apple suggested $1.36).
- Ad group "Exact - bingo words", Search Match off, audience all eligible users, the default
  product page as the ad.
- 13 exact-match keywords, all at $1.00: 2027 bingo, new year's bingo, new years bingo, new year
  bingo, goal bingo, goals bingo, resolution bingo, resolutions bingo, new years resolution bingo,
  bucket list bingo, funkfinger, funkfinger bingo, funkfinger resolution bingo.
- Apple rated every one of these words lowest in popularity (1 of 5): few people search them, so
  expect few showings. That keeps the cost down too.
- State: "App pending review" when created, "Running" within the hour. It was paused by mistake
  for under a minute while being edited (a stray click on the Actions menu) and turned back on. No
  spend by then.

To check: impressions, taps and installs per keyword after a few days, in the Apple Ads report.

- 2026-12-19: campaign, ad group and all 13 keywords "Running", and nothing shown in the last
  7 days: 0 impressions, 0 taps, $0 spent on every keyword. Exact match on words this rare, with a
  bid under Apple's suggestion, has not yet won a single showing.
- 2026-12-19, at Jay's word: Search Match turned on in the ad group (Apple also shows the ad on
  searches it judges related), and the bid raised from $1.00 to $1.50 a tap, both the ad group's
  default and each of the 13 keywords. Budget ($6 a day) and end date (Jan 23) unchanged. Read back
  after a reload. Check the "Search Terms" tab in a few days to see which searches Search Match
  found, and add good ones as exact keywords (and poor ones as negative keywords).
- 2026-12-21: Search Match has shown the ad 8 times and had 1 tap ($1.32), all as "low volume
  terms" (Apple doesn't name searches with few users); no installs yet. The 13 exact keywords
  still had no impressions. Jay paused the three "funkfinger" keywords (funkfinger, funkfinger
  bingo, funkfinger resolution bingo): nobody searches for the name yet.
- 2026-12-21, rankings again (Apple's search API, US): 2027 bingo not in the first 173;
  resolution bingo 2 (behind "Resolution Bingo", 1 rating); new year bingo 146 (was 124);
  new years bingo 156 (was 162); new year's bingo 124 (was 94). We now have 2 ratings. "New
  Year's Bingo" (0 ratings) is first for all three New Year searches, on its name alone.
