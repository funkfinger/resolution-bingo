# The product page: Apple's rules, and ours

What Apple asks of an App Store product page, field by field, and how Funkfinger Bingo applies
it. Read this before drafting anything for the listing. The `prepare-store-version` skill goes
through the checklist at the end every time.

Source: Apple's "Creating Your Product Page"
(<https://developer.apple.com/app-store/product-page/>), read on 2026-12-15. It is written in our
own words here, not copied. Apple changes the page, so when a limit here disagrees with App Store
Connect, the page wins: correct this file. That page gives no pixel sizes or in-app event
rules. Those come from the pages linked under each field, and are marked where they
were not read from Apple.

What was entered on each version is recorded in `README.md` ("Submission", "The store name").
This file is the rules.

## Fields

### Name: 30 characters
- Apple: simple, memorable, easy to spell, a hint of what the app does. Not generic and not
  close to another app's name.
- Ours: `Funkfinger Resolution Bingo` (27). The store name is separate from the name under the
  icon (`app.json`, `src/app-name.ts`). It can only change when a version is submitted, and it
  is reviewed with that version.

### Subtitle: 30 characters
- Apple: says what the app is for, in more detail than the name: its value, or what people
  use it for. No empty claims ("the best …"). It can change with each version, which makes it
  a good place to try different wording.
- Ours: what someone does with the app, in the app's voice (fun, never nagging). A word
  in the name or subtitle counts for more in search than a keyword, so the subtitle carries
  the most important search words (`README.md`, "Planned for 1.4.0").

### Keywords: 100 characters
- Format: commas with no spaces after them. A keyword can be a phrase with spaces inside it
  ("bucket list").
- Apple: use words people would search for, and be specific about features. Weigh popular,
  crowded words against rarer ones that are easier to rank for.
- Room is gained by leaving out:
  - plurals of words already there in the singular (see the exception below);
  - the category's name and the word "app";
  - any word already in the name, the subtitle or another keyword;
  - special characters, unless they are part of a brand.
- Never use another app's name, a trademark, a famous person's name, or a word that has
  nothing to do with the app. Apple names improper keywords as a common reason for rejection.
- Our exception: searching showed Apple treats "year", "years" and "year's" as different words
  (`README.md`, 2026-12-15). Keep a plural when searching shows it matters. Otherwise drop it.
- Ours, to look at again: `free` is in the 1.4.0 keywords. Apple's page doesn't forbid it, but
  price words are discouraged in the description. Keep it only with Jay's yes.

### Promotional text: 170 characters
- It shows above the description, and it can change at any time without a new version or a
  review.
- Apple: use it for news, something happening for a short time, or what is coming next.
- It doesn't count for search, so keywords put there are wasted.
- Ours: a seasonal line (the new year, a new feature) can go here between versions.

### Description: 4,000 characters (limit from App Store Connect)
- Apple: start with a short, informative paragraph, then a short list of the main features.
  The first sentence matters most, because it is all that shows before "more". Use the app's
  own voice and the words its audience uses, and lead with what is special about it.
- It changes only with a new version, so news goes in the promotional text instead.
- Awards and press go at the end, or in the promotional text.
- Never: stuffing it with keywords, or quoting a price (prices are shown elsewhere, and differ
  between countries).

### What's New: 4,000 characters (limit from App Store Connect)
- It shows on the product page and in Updates.
- Apple: new features and fixes, the most important first. Say so when people's feedback led to
  a change. End with something that makes people want to try it.
- Ours: three or four sentences. Say what people can now do. No build numbers, and no "bug
  fixes and improvements". Fun, never nagging.

### Icon
- Apple: simple and easy to recognise at every size, with no extra detail. Test choices with
  the people the app is for. The rules are in the Human Interface Guidelines.
- Ours: `assets/images/icon.png`, 1024 × 1024, no alpha (`docs/features/app-icons.md`).

### Screenshots: up to 10 per device size
- Apple: use real pictures of the app. Without a preview video, the first one to three (depending
  on orientation) show in search results, so they have to carry the page on their own. Give each
  later screenshot one benefit or feature. An app with Dark Mode should show it in at least one.
- Sizes are in App Store Connect Help, "Screenshot specifications". Ours are the 6.9"-class
  iPhone slot (1206 × 2622) and the 13" iPad slot (2064 × 2752), PNG with no alpha
  (`README.md`, "Screenshots").
- Ours: the first three are the card, a bingo and filling the card. One is dark
  (`07-board-dark.png`). The captions follow the voice rules.

### Header and search results ("creative assets", iOS 27 and later)
Apple announced these on 2026-10-05: <https://developer.apple.com/news/?id=ljpl7kyn>. They sit in
their own tab on the version page, "Header and Search Results", next to "App Previews and
Screenshots". They are optional and separate from screenshots and previews, and they only show to
people on iOS or iPadOS 27 and later. Each slot takes **a still or a looping video**. The rules
are on "Asset best practices" (<https://developer.apple.com/app-store/asset-best-practices/>, read
in full). The sizes are on "Creative assets specifications" (App Store Connect Help). That page
could only be read in summary, so check the sizes there before uploading.

| Slot | Shape | Still | Video |
|---|---|---|---|
| Product page header | 21:9 | 3840 × 1646 PNG | 3840 × 1646, 30 or 60 fps, 5 to 30 s, .mov/.m4v/.mp4 |
| Search results | 3:2 | 1920 × 1280 to 3840 × 2560, PNG or JPEG | the same sizes, 30 or 60 fps, 5 to 30 s |
| Both ("universal") | 16:9 | 5244 × 2950 PNG | (not found) |

- A video loops for as long as it shows. It is muted: the header can be unmuted, search results
  can't. So it has to work with no sound, and its end has to run into its start with no jump.
- No quick cuts or fast movement, for people who are sensitive to motion. Any words must be short,
  easy to read, and written for each language.
- Never in them: prices or discounts, web addresses, ©, awards the app hasn't won, Apple's own
  badges (Editor's Choice and the like), other platforms' or stores' logos. Nothing below a 4+ age
  rating.
- Things outside the app may be shown if they relate to what it does. The stricter preview rules
  (only footage from the app, no hands) are written for previews. Following them here too is
  safest.
- The poster frame is the frame shown when a video doesn't play. It is set in the Asset Library,
  and it can't be changed after the asset is approved.
- An approved asset can be swapped on a live version without a new version.
- With no search results asset, search shows in-app events, then previews (up to three), then
  screenshots (up to three).
- Not found on the pages read: a file size limit, the codec, a limit on how many, and what the
  header shows when it has no asset.
- **Art safe area** (Apple's "Creative assets specifications", read 2026-12-17). Only what is
  inside it is sure to show; the rest ("auxiliary art area") may be cut and is for background.
  - Search results: 2168 × 1030 at x 836, y 765 of a 3840 × 2560 frame (centred: 56% of the
    width, 40% of the height). Scaled to our 2880 × 1920, that is x 627 to 2253, y 574 to 1346.
  - Header: 1646 × 661 at x 1097, y 493 of 3840 × 1646 (centred: 43% of the width, 40% of the
    height).
- Apple on search: searchers want something specific, so make the app's purpose plain at a
  glance and show the real experience. On the header: one clear idea for a first-time visitor.
  Both: a clear focal point in the centre, legible at the size it shows (App Store Connect has a
  preview to check this), colours and tone that match the icon.
- From guides by ad agencies and tool makers (not Apple): one big readable thing beats a tiny
  copy of the whole app; the search asset takes the place of the first screenshots in the row,
  so it has to promise the same thing; a still can beat a video unless the motion sells.
- Not found anywhere: how large the search picture shows in a phone's results row, and which
  device crops which part. Try App Store Connect's preview before uploading.
- Ours: the bingo moment (a daub lands, the mustard sweep, the BINGO! sign, the confetti) on the
  card's paper, looping back to the card before the daub. The `store-creative-assets` skill
  records it and makes both slots' videos and stills.
- **The 2026-12-15 videos miss the safe area** (checked 2026-12-17 by drawing it on the stills).
  They show the whole card, tall, in a wide frame, so only its top two rows are inside the safe
  area in either slot: the banner, the title, the winning row and the BINGO! sign are outside it.
  The square labels are also likely too small to read in a search row. Next: frame the winning
  row and the sign landing on it inside the safe area, with the card's paper as the background.
  Not uploaded.

### App previews (the older video, in "App Previews and Screenshots")
- Up to 3 per language, 15 to 30 seconds. They play by themselves, muted, on the product page and
  in search, and they come before the screenshots. They show only footage from the app: no hands,
  no people holding the phone. If a feature needs a sign-in or a purchase, say so.
- Files are H.264 at 10 to 12 Mbps (or ProRes 422 HQ), at most 30 fps, at most 500 MB, with stereo
  AAC audio at 256 kbps. Sizes come per device slot. These figures were read in summary only
  ("App preview specifications"), so check them before uploading.
- A preview takes up to 24 hours to process after it is uploaded.

### Categories
- A primary and a secondary category. The primary one matters most: it decides where the app is
  found and which tab it appears in. An unrelated category can get the app rejected.
- Ours: as set in App Store Connect. Record them in `README.md` the next time they are read.

### Ratings and reviews
- Ratings are shown per country and count for search. The app may ask for a rating at most three
  times in 365 days (StoreKit; ours: `docs/features/rating-prompt.md`). Answers to reviews are
  written in App Store Connect. The person who wrote the review is told, and can change it.
- Ours: ask after a bingo, never to nag. Any answer to a review needs Jay's yes on its words.

### In-app purchases (not used)
- Up to 20 can be shown on the page, each with a name (35), a picture and a description (55).
  The app has none.

### Localization
- The name, subtitle, description, keywords, screenshots and previews can each be different for
  every language and market. Ours: English (U.S.) only, for now.

### Trying versions of the page
- **Product page optimization:** shows a share of visitors a different icon, screenshots or
  preview, and reports which does better in App Analytics.
- **Custom product pages:** extra versions of the page, each with its own screenshots, previews
  and promotional text, and its own link. These suit a campaign, for example a link on the share
  page or the printed card's QR code. Not used yet. Using one is Jay's call.

## Checklist for each version

Go through this before showing Jay a draft, and again after reading the fields back:

1. Every field is within its limit. Count the characters, because a field over its limit keeps
   Save grey without saying why.
2. Keywords: no spaces after commas. Nothing repeats the name or the subtitle. No other app's
   name, no trademark, nothing unrelated. Plurals only where searching showed they count.
3. The subtitle makes no empty claim, and carries the words that matter most for search.
4. The description's first sentence works alone. It has no prices and no stuffed keywords.
   Anything that is news belongs in the promotional text.
5. What's New: the most important change first. It says what people can now do, in the app's
   voice. No build numbers. It says so when a change came from testers' feedback.
6. Screenshots: the first three carry the page alone. Each later one shows one thing. At least
   one is dark. They are real pictures of this build.
7. Header and search results: either an asset in each slot, or a decision to leave them empty.
   A video loops with no jump, works with no sound and has no quick cuts. Nothing in it is from
   the "never" list. It has a poster frame that stands on its own.
8. Anything that changes the listing's wording or pictures needs Jay's yes before it is entered
   (`prepare-store-version`, "What needs a yes").
