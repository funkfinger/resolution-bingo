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

These addresses sit on the App Store listing. They must keep working for
good; changing one means editing the listing.

Contact address: `info@funkfinger.com`. Mail from outside reaches Jay (checked
2026-12-03 with a message from another provider); a filter in his mail labels
it "Funkfinger Bingo support".

## How it is hosted now

Set up 2026-12-02.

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
  a card update cannot touch `/bingo/`. Old links to `funkfinger.com/...`
  inside the card site now answer 404.
- Both apps share the domain in Amplify, which keeps the Route 53 records for
  the three names itself. Mail is Google's (MX, SPF and a DKIM record).
- The `aws-cli` user on Jay's Mac can manage Route 53 and Amplify, and
  nothing else; Jay granted that the same day. Ask him before widening it.

## The privacy policy lives in the site's repository

`bingo/privacy/index.html` in `funkfinger/funkfinger-site` is the only copy
(decided 2026-12-03, `decisions.md`). This repository no longer keeps one.

What stays here is the duty to keep it true. The policy says what the app and
server keep, who can see it and how to delete it. A change here that alters
any of that (a new table or column holding something about a person, a new
service the app talks to, analytics, a new permission) needs the policy
changed in the same piece of work:

1. Edit `bingo/privacy/index.html` in the site's repository.
2. Add a dated line to its "Changes" list, newest first, and change "Last
   updated".
3. Run `./deploy.sh` there, then commit and push.
4. Update the App Privacy answers in `app-store/README.md` here if they
   changed, and in App Store Connect.

## Rules for the pages

- No analytics, trackers, embedded fonts or third-party scripts, unless the
  privacy policy is changed first to say so.
- Nothing personal beyond the maker's name and the contact address.
- Publishing is public and may be cached or indexed. A new page, or a change
  to what the policy promises, gets Jay's yes first.

## Terms page: to add (drafted 2026-12-03, not published)

The Connect! screen links to `https://www.funkfinger.com/bingo/terms/`
(`src/links.ts`). The page does not exist yet and **must be live before a
build with that link goes to Apple**. It goes in the site's repository as
`bingo/terms/index.html`, in the same plain style as the other pages (no
trackers, outside fonts or scripts). Drafted by Claude; not reviewed by a
lawyer. Suggested words:

> **Funkfinger Bingo: terms**
>
> Funkfinger Bingo is free. You can use it without an account, and then
> nothing you write leaves your phone.
>
> If you sign in, the friends you add can see your name, your card's name,
> your goals and which ones you've done. So:
>
> - **Keep it kind.** Nothing hateful, harassing, threatening, sexually
>   explicit or illegal, in your name, your card's name or your goals.
> - **Your card is yours.** Don't use someone else's name or pretend to be
>   them.
> - **Add only people you know.** Your invite code is how friends find you;
>   share it with care.
>
> If a friend's card or name isn't okay, open their card and tap **Report**.
> We look at every report within a day. **Remove friend** ends it at once:
> they can no longer see your card, and you get a new invite code.
>
> We may remove content or close an account that breaks these terms.
>
> You can delete your account, and everything in it, at any time from the
> Account screen. What we keep and why is in the
> [privacy policy](/bingo/privacy/).
>
> The app is provided as it is, with no guarantee that it will always be
> available or free of mistakes.
>
> Questions: info@funkfinger.com

