---
name: check-analytics
description: Check how Funkfinger Bingo is doing and say what changed since the last check - App Store search rankings, store ratings, downloads and conversion (App Store Connect), Apple Ads results, and accounts and goals added. Use when asked to "check the analytics", "check the rankings", "how many downloads", "how is the ad campaign going", or on a schedule. It only reads; it changes nothing in Apple Ads, the store or the database.
---

# Check the analytics

One script reads what needs no browser and compares it with the last check. Two pages are read
in the person's browser. Then a short report. About two minutes.

## What it may do

Read, and nothing else. No bids, keywords, budgets, listing changes or database writes, however
clear the numbers make it: suggest those and wait for a yes. The database is asked for counts
only, never names or what a goal says.

The numbers are kept in `~/.funkfinger-bingo/analytics.jsonl`, outside this repository, which is
public. Don't commit them. `docs/app-store/search.md` gets rankings only when the person asks.

## Steps

### 1. The script

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/analytics.mjs
```

It takes about 15 seconds and prints search rankings, store ratings, and accounts and goals (the
test friend left out), each beside the last reading from an earlier day. A source it can't read
is named and left out of the report, and the exit code is 1: say so, and go on with the rest.

It ends with first-time downloads by day and since launch, read from Apple's daily sales reports
with a key that can only read reports: no sign-in needed. Use these for downloads; the page below
is for page views and impressions. The settings are in `~/.funkfinger-bingo/app-store.json`
(`keyId`, `issuerId`, `vendor`), and the key in `~/.appstoreconnect/private_keys/`. Never open,
print or copy the key: the script hands it to `openssl` by its path. None of these go in this
repository.

### 2. The two pages

In the person's Chrome (`mcp__claude-in-chrome__*`; they call it "Comet"), each in a new tab,
closed afterwards. Leave their own tabs alone. Both take up to ten seconds to fill; then
`get_page_text` and a screenshot (the ads page's text has no column names).

- **App Store Connect:** `https://appstoreconnect.apple.com/apps/6841231389/analytics/overview?dateSpec=d30`.
  The date at the top right is the last day counted, usually yesterday.
- **Apple Ads:** `https://app-ads.apple.com/cm/app/26719140/report/campaign/2145379315`. Check the
  date box says "Last 7 days", and read the TOTALS row and each ad group's status. The campaign
  ends 2027-01-23; after that, skip this page unless there is a new one.

Add what they say to the history, with these names so that checks compare. Write 2.56K as 2560:

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/analytics.mjs add store "first-time downloads=30" redownloads=7 impressions=2560 "product page views=89" updates=61
```

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/analytics.mjs add ads impressions=324 taps=7 installs=3 spend=7.64
```

**If a page asks for a sign-in, or the browser isn't connected, don't wait.** Never type a
password or code. Report the rest, and say which page was not read and that it needs them to sign
in. Never fill in an old number as if it were today's.

### 3. The report

Lead with what changed; the person may be reading on a phone. Then one small table of the main
numbers with the last check beside them: first-time downloads, the rankings that moved, ad
installs and spend, accounts and goals. If nothing moved, say that in one line.

## Reading the numbers

- **Downloads are a 30-day window,** not all time. The app went on sale in December 2026, so from
  early January the oldest days start dropping out and the total can fall while downloads carry on.
- **Two counts of downloads.** The sales reports go by the Pacific day (out by about 5 am Pacific
  the next day), App Store Connect's page by the UTC day, so days differ and totals can too. Don't
  mix them in one line. "missing" is a day not read or not out yet, never 0.
- **Ads are a 7-day window,** so the change is between two windows, not since the last check.
- **Accounts are not downloads.** The app works without signing in, and those cards stay on the
  phone where nobody can count them. The accounts include Jay's and testers'.
- **Rankings** come from Apple's public search API: close to the App Store's order, not the same.
  "Not found" means not in the results at all.
- **Small numbers jump.** Don't call a cause proven: the name, the ads and the season all moved
  together in December 2026.

## On a schedule

It can run unattended: step 1 needs only this Mac awake and the Supabase CLI signed in, and step 2
gives way when a sign-in has expired. An unattended run asks nothing and changes nothing; its
report says what it could not read.

To follow another search, add it to `SEARCHES` in `scripts/analytics.mjs`. The comparing is in
`scripts/analytics-report.ts`, with its tests beside it.
