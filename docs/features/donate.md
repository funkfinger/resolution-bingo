# Give to Peer Solutions

Status: built 2026-12-21, tested. Not merged.

Jay, 2026-12-21: put a donation link to a charity he supports, Peer Solutions
(https://www.peersolutions.org), in the app and on the website, without tripping Apple's rules.
Not in the App Store listing and not on GitHub.

Peer Solutions runs youth-led prevention programmes in the Phoenix area (Arizona). Its own
donate page links to the same PayPal button used here.

## For the person

- At the foot of Account and Connect!, above the version line: "Having fun? Pass it on." and a
  link, "Give to Peer Solutions". Tapping it opens the charity's PayPal donation page in Safari.
- On the website, the Funkfinger Bingo page and the support page carry the same line and link.
- Nothing in the app depends on giving: nothing is unlocked, nothing is asked again, no reminder.
  It is a quiet line, never a prompt.

## Apple's rules

Guideline 3.2.2(iv): an app that is not an approved nonprofit may not collect money for a
charity inside the app; a free app may send people outside it, "such as via Safari or SMS". So:

- The link opens in Safari (`Linking.openURL`), never in a browser inside the app.
- The words make clear the money goes to the charity, not to the app or to Funkfinger.
- The app stays free.

The next version's review notes mention the link, so App Review sees it.

## How it works

- `DONATE_URL` in `src/links.ts`: the PayPal button (`hosted_button_id=9NL4XNBLDBLLY`), without
  the timestamp the copied link carried.
- `src/components/give-back.tsx` draws the line and opens the page. If it can't be opened,
  nothing is said.
- Opening a web page sends nothing from the app and keeps nothing: no change to the privacy
  policy.
- JavaScript only: reaches phones over the air.
