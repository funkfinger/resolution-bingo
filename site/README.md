# funkfinger.com

The website, kept in the app's repository since 2026-12-12 (before that it was
the private repository `funkfinger/funkfinger-site`). It is a package of its
own: run everything below from this folder, not from the repository's root.

funkfinger.com: a front page, the developer page at `/apps/`, and the public
pages the Funkfinger Bingo App Store listing points at.

| Address | Written in |
|---|---|
| `/` | `src/index.html` (a stand-in until the front page is made; links to `/apps/`) |
| `/apps/` | `src/apps/index.html` (the developer page: the apps) |
| `/bingo/` | `src/bingo/index.html` |
| `/bingo/support/` | `src/bingo/support.md` (App Store "Support URL") |
| `/bingo/privacy/` | `src/bingo/privacy.md` (App Store "Privacy Policy URL") |
| `/bingo/terms/` | `src/bingo/terms.md` (linked from the app's Connect screen) |

The site is built by [Eleventy](https://www.11ty.dev/) from `src/` into
`_site/`, which is what gets published and is not kept in git. The support
page, privacy policy and terms are markdown: the words, with a title, a
description and (for the policy and terms) the "last updated" date at the top
of the file. `src/_includes/page.njk` is the page around them: the head, the
way back, the heading and the footer. The front page, the apps page and the
Bingo page are HTML, copied as they are. `src/site.css` is the one stylesheet.

Eleventy is the only package (`package.json`); nothing it brings is sent to a
visitor. The built pages are plain HTML and CSS with no scripts.

`bingo-share/` is a separate small site, the page behind a Funkfinger Bingo
share link (`bingo.funkfinger.com`). It stands alone, is
published by its own script to its own Amplify app, and is left out of this
site's deploy. Its README has its rules.

## Rules

- The support and privacy addresses sit on the App Store listing. Never move
  or rename them.
- No analytics, trackers, third-party scripts, or fonts and images loaded from
  elsewhere. The privacy policy says there are none.
- `src/bingo/privacy.md` is the privacy policy: the only copy (the page is
  built from it).
  Its words were checked against what the app and server do, so change them
  only when the app changes or to correct them. Every change gets a dated
  line in the "Changes" list, newest first, and a new `updated` date at the
  top of the file (a test checks the two agree). `../docs/website-handoff.md` says when a change to
  the app means the policy has to change.
- Colours match the app's "Vintage card" style (`../src/theme.ts`).

## Looking at it

```bash
npm install
```

Once, to fetch Eleventy. Needs Node 20 or later. Then:

```bash
npm start
```

Open http://localhost:4321. The pages rebuild as the files change.

## Tests

```bash
npm test
```

Builds the site, then checks that the addresses other things point at are
there, that no page runs a script or loads anything from another site, and
that the policy's newest "Changes" line carries its "last updated" date.

## Publishing

```bash
./deploy.sh
```

It builds the site afresh, runs the tests, uploads `_site/` to the AWS Amplify
app `funkfinger-site` and waits until it is live. Nothing is uploaded if the
build or a test fails. Pushing to GitHub does not publish anything; CI builds
the site and runs its tests, and stops there.
