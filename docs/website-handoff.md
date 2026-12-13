# The website

The public pages the App Store listing points at, and the contact address
they print. This file began on 2026-12-02 as a handoff asking for them; they
exist now, so it is cut down to what is true today. The original is in git
history.

| Page | Address | Used as |
|---|---|---|
| Home | `https://www.funkfinger.com/bingo/` | App Store "Marketing URL" (entered without `www`) |
| Privacy policy | `https://www.funkfinger.com/bingo/privacy/` | App Store "Privacy Policy URL" |
| Support | `https://www.funkfinger.com/bingo/support/` | App Store "Support URL" |
| Terms | `https://www.funkfinger.com/bingo/terms/` | The app's Connect! screen |
| A shared card | `https://bingo.funkfinger.com/<share id>` | The links the app's share button makes (`src/links.ts`) |

These addresses sit on the App Store listing. They must keep working for
good; changing one means editing the listing.

Contact address: `info@funkfinger.com`. Mail from outside reaches Jay (checked
2026-12-03 with a message from another provider); a filter in his mail labels
it "Funkfinger Bingo support".

## How it is hosted now

Set up 2026-12-02.

- The pages are in this repository, in `site/` (since 2026-12-12,
  `decisions.md`; before that the private repository
  `funkfinger/funkfinger-site`). `site/` is a package of its own: Eleventy
  builds the pages from `site/src/`, where the privacy policy, terms and
  support page are markdown. `site/README.md` has the rules. The site's front
  page is a stand-in and the list of apps is at `/apps/`.
- It is served by its own AWS Amplify app, `funkfinger-site`, at
  `funkfinger.com` and `www.funkfinger.com`. Pushing to GitHub publishes
  nothing (CI builds and tests the site, no more); `site/deploy.sh` uploads
  the pages.
- The App Store listing points at the `www` addresses, so `www.funkfinger.com`
  has to keep working for good. It is a second name for the same pages, not a
  redirect.
- The Christmas cards moved to `https://xmas.funkfinger.com/`. They are a
  separate Amplify app (`xmas-cards`, built from `funkfinger/xmas-cards`), so
  a card update cannot touch `/bingo/`. Old links to `funkfinger.com/...`
  inside the card site now answer 404.
- A shared card's page is at `https://bingo.funkfinger.com` (set up
  2026-12-05): a third Amplify app, `funkfinger-bingo`, published by
  `site/bingo-share/deploy.sh`. The site's own
  `deploy.sh` leaves that folder out, so neither can touch the other. Its
  README has the rewrite rule and headers the app was given. Links people
  have sent point at this address, so it must keep working.
- The three apps share the domain in Amplify, which keeps the Route 53 records for
  the four names itself. Mail is Google's (MX, SPF and a DKIM record).
- The `aws-cli` user on Jay's Mac can manage Route 53 and Amplify, and
  nothing else; Jay granted that the same day. Ask him before widening it.

## The privacy policy has one copy

`site/src/bingo/privacy.md` is the only copy (one copy decided 2026-12-03;
here, as markdown, since 2026-12-12; `decisions.md`). The page is built from
it.

With it comes the duty to keep it true. The policy says what the app and
server keep, who can see it and how to delete it. A change here that alters
any of that (a new table or column holding something about a person, a new
service the app talks to, analytics, a new permission) needs the policy
changed in the same piece of work:

1. Edit `site/src/bingo/privacy.md`.
2. Add a dated line to its "Changes" list, newest first, and change `updated`
   at the top of the file (a test checks the two agree).
3. Run `site/deploy.sh`, with Jay's yes, then commit and push.
4. Update the App Privacy answers in `app-store/README.md` here if they
   changed, and in App Store Connect.

## Rules for the pages

- No analytics, trackers, embedded fonts or third-party scripts, unless the
  privacy policy is changed first to say so.
- Nothing personal beyond the maker's name and the contact address.
- Publishing is public and may be cached or indexed. A new page, or a change
  to what the policy promises, gets Jay's yes first.

## Terms page

`https://www.funkfinger.com/bingo/terms/` is what people agree to by signing
in; the app's Connect! screen links to it (`src/links.ts`), so it must never
move. It is `site/src/bingo/terms.md`, published on
2026-12-03 and linked from the footers of the other Bingo pages. Drafted by
Claude; not reviewed by a lawyer. It says reports are looked at within a
day, so it has to stay true (see "Reports" in `open-questions.md`).
