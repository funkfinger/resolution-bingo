# Website and email handoff

For whoever puts funkfinger.com together (Jay, with another agent). The app is
close to its first App Store submission, and the submission needs a few public
web addresses and one working email address. None exist yet. This says what is
needed, what is ready, and what was found out about the domain.

Written 2026-12-02. **Done the same day:** the pages are live at
`https://www.funkfinger.com/bingo/` (home), `/bingo/privacy/` and
`/bingo/support/`, the domain has a mail record, and the two addresses are
entered in App Store Connect (`docs/app-store/README.md`, "Privacy"). The rest
of this file is kept as a record of what was asked for and what was known
about the site beforehand; where it says something does not exist yet, that
is no longer true. Still open: a test message to `info@funkfinger.com`.

## How it is hosted now

Set up 2026-12-02; this replaces "What is known about funkfinger.com" below.

- The pages are their own site, in the private repository
  `funkfinger/funkfinger-site` (on Jay's Mac at `~/Git/funkfinger-site`): plain
  HTML, one stylesheet, no build step. Its README has the rules.
- It is served by its own AWS Amplify app, `funkfinger-site`, at
  `funkfinger.com` and `www.funkfinger.com`. Pushing to GitHub publishes
  nothing; `./deploy.sh` in that repository uploads the pages.
- The App Store listing points at the `www` addresses, so `www.funkfinger.com`
  has to keep working for good. It is a second name for the same pages, not a
  redirect.
- The Christmas cards moved to `https://xmas.funkfinger.com/`. They are a
  separate Amplify app (`xmas-cards`, built from `funkfinger/xmas-cards`), so
  a card update cannot touch `/bingo/`. That settles "The thing most likely to
  go wrong" below. Old links to `funkfinger.com/...` inside the card site now
  answer 404.
- Both apps share the domain in Amplify, which keeps the Route 53 records for
  the three names itself. Mail is Google's (MX, SPF and a DKIM record).
- The `aws-cli` user on Jay's Mac can now manage Route 53 and Amplify; Jay
  granted that the same day, so "Access from Jay's Mac" below is out of date.
- To change the privacy policy: change it here first
  (`docs/app-store/privacy-policy.html`), copy it to `bingo/privacy/index.html`
  in the site's repository, and run `./deploy.sh`.

## What is needed

### Public pages

| Page | Needed for | Required? | Ready? |
|---|---|---|---|
| Privacy policy | App Store Connect, App Privacy, "Privacy Policy URL". Shown on the App Store listing for good. | Yes, blocks submission | The page is written: `app-store/privacy-policy.html` |
| Support page | App Store Connect, version page, "Support URL". Where someone with a problem goes. | Yes, blocks submission | Not written. See "The support page" below |
| A home page for the app | "Marketing URL" (optional), and somewhere for the other two pages to hang off | No | Not written |

Whether a Support URL is already entered in App Store Connect has not been
checked; if one is there, it should be replaced with the real one.

Suggested addresses, so the app has its own corner and the Christmas card site
keeps the front page:

- `https://funkfinger.com/bingo/` (home)
- `https://funkfinger.com/bingo/privacy/` (privacy policy)
- `https://funkfinger.com/bingo/support/` (support)

These are suggestions. Whatever is chosen has to keep working indefinitely:
the privacy and support addresses sit on the App Store listing, and changing
them means editing the listing.

### Email

| Address | Used where | State |
|---|---|---|
| `info@funkfinger.com` | The privacy policy's contact line ("Questions, or want something deleted?"), and the support page | **Cannot receive mail today.** funkfinger.com has no MX records (checked 2026-12-02 with `dig funkfinger.com MX`) |

The privacy policy promises that someone who can't get into the app can write
to that address and have their account deleted. So the address has to reach
Jay before the policy is published. Options, roughly from least to most work:
forwarding through the DNS or registrar provider, Amazon SES inbound with a
forwarding rule, or a mailbox with a mail host. DNS is at AWS (Route 53 name
servers), so MX records go there.

Sending mail from the address is not needed. The app sends no email.

Jay said (2026-12-02) to use `info@funkfinger.com` wherever an email is
needed for now. A separate `support@` or `privacy@` is not needed; one
address that works is better than three that might not.

## What is ready

### The privacy policy page

`docs/app-store/privacy-policy.html`, with the same words in
`docs/app-store/privacy-policy.md`. Change both together.

- One file. No scripts, no fonts or images loaded from anywhere else, no
  cookies. Keep it that way: a privacy page that calls out to third parties
  undermines itself, and would make the policy's own claims untrue.
- The app's "Vintage card" colours, light and dark by the reader's setting.
  Colours come from `src/theme.ts`; the look is described in
  `docs/design/design-spec.md`.
- Checked at phone width in light mode only. Dark mode and desktop width have
  not been looked at.
- It says the app is made by Jay Wiggins (his choice, 2026-12-02).
- It was drafted by Claude from what the app and server actually do. It has
  not been reviewed by a lawyer, and Jay has not said he has read it through.

It can be dropped in as it is, or its words can be moved into the site's own
templates. If they are moved, keep the wording exactly: every sentence was
checked against the code (what is stored, who can see it, how to delete it).
The facts behind it are in `docs/app-store/README.md`, "Privacy".

## The support page

Not written. Apple wants a page where a person can get help. For this app that
is small:

- What the app is, in a sentence.
- How to get in touch: `info@funkfinger.com`.
- The handful of things people will actually ask:
  - How do I delete my account? (In the app: the menu, Account, Delete my
    account. It removes everything on the server and takes the app off the
    person's Sign in with Apple list. `docs/features/delete-account.md`.)
  - I can't get into the app and want my account deleted. (Write to the
    address.)
  - Is my board saved if I don't sign in? (Yes, on the phone only.)
  - I got a new phone. (Sign in with Apple on it and the board comes back.
    Without an account the board stays on the old phone.)
- A link to the privacy policy.

Tone: the app is about fun things people want to do, so friendly and short,
never nagging (`CLAUDE.md`, "Working principles").

## What is known about funkfinger.com

Found from outside, 2026-12-02. Nothing was changed.

- It is an S3 bucket served through CloudFront (response headers: `server:
  AmazonS3`, `x-cache: ... cloudfront`). DNS is Route 53.
- The front page is the family Christmas card site. It must keep working.
- `https://funkfinger.com/index.html` answers 200.
- A missing page such as `/definitely-not-here.html` answers 301 to
  `/definitely-not-here/`, which then answers 404. So something rewrites
  `name.html` to `name/`: a CloudFront function, S3 routing rules, or the way
  the card site was built. Find out which before choosing addresses. Earlier
  advice in this project to "use a `.html` address" was a guess made before
  this was seen; the folder form above (`/bingo/privacy/`, served from
  `bingo/privacy/index.html`) may be what the site expects. Test both.
- `https://www.funkfinger.com/` did not answer over https in one test, though
  the name resolves. Not looked into.
- CloudFront caches. A changed page may need an invalidation before the new
  version shows.

### Access from Jay's Mac

The AWS command line tool is installed with one profile (`default`, an IAM
user named `aws-cli`, region `us-east-1`). That user is restricted on purpose:
listing hosted zones, CloudFront distributions and buckets is refused, the
last by a permissions boundary, and the buckets `funkfinger.com` and
`www.funkfinger.com` answer 403. So the bucket's name, the distribution's id
and how the card site is deployed are not known here.

Do not work around that restriction. If uploads should be possible from the
command line, Jay grants the access (to this user for the one bucket, or a
second profile), or he uploads through the AWS console himself.

### The thing most likely to go wrong

If the Christmas card site is deployed by replacing the whole bucket (for
example `aws s3 sync --delete`), the next card update deletes the app's pages
and breaks the links on the App Store listing. Before publishing, find out how
the card site is deployed, and either keep the app's pages in the same source
so they deploy together, or make sure that deploy leaves `/bingo/` alone.

## Rules for publishing

- Publishing a page makes it public and it may be cached or indexed even if
  removed later. Show Jay the exact address and get his yes before the first
  upload of each page.
- Nothing personal goes on a page beyond the "made by" name and the contact
  address.
- No analytics, trackers, embedded fonts or third-party scripts on these
  pages, unless the privacy policy is changed first to say so.
- The email address must be receiving mail before a page that advertises it
  goes live.

## When it's live

Tell the app's side, in this repo, in one pull request:

1. Fill in the final addresses in `docs/app-store/README.md`, "Privacy" (it
   says "Not hosted yet").
2. If the policy's words changed while moving it, bring
   `docs/app-store/privacy-policy.md` and `.html` back in step.
3. Delete this file, or cut it down to what is still open.

Then, in App Store Connect (Jay's to enter):

- App Privacy: the Privacy Policy URL. The answers to its data questions are
  in `docs/app-store/README.md`, "Privacy".
- The version page: the Support URL, and the Marketing URL if there is a home
  page.

Later, and not needed for the first submission: the app itself has no link to
the privacy policy or to support. Once the addresses are settled, a line on
the Account and Connect! screens would be a small, worthwhile change.
