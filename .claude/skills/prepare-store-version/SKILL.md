---
name: prepare-store-version
description: >-
  Get a new version of Funkfinger Bingo ready for App Review in App Store Connect: create the version, choose the build, fill the listing (name, keywords, What's New), rewrite the review notes, replace the screenshots and the header and search results assets, and record what was entered. Use when asked to "prepare the release", "get the version ready for the store", "update the App Store fields" or "update the review notes". It stops before "Add for Review", which is the person's to press.
---

# Prepare a store version

Everything between "the build is in TestFlight" and "press Add for Review". Written after doing
it for 1.0.1 (build 16) on 2026-12-05; where a step was only done once, it says what was seen
then. App Store Connect changes its pages often: look at the page before trusting this file,
and correct this file when it is wrong.

Before this: the build exists and Apple accepted the upload (`local-build` skill). After this:
the person presses "Add for Review", and later releases the version.

## What needs a yes

App Store Connect is the public face of the app. Work in the person's Chrome (the
`mcp__claude-in-chrome__*` tools; they call that browser "Comet"), in a new tab, and close it
when done. Leave their own tabs alone.

- **Ask what to enter before entering it.** The store name, the keywords, the What's New words
  and whether you should create the version are each the person's choice. Show a draft, get a
  yes, then type. Subtitle, description and promotional text stay as they are unless asked.
- **Screenshots are uploaded only after the person has seen them** and said go.
- **Never press "Add for Review"**, answer App Review, or release a version. Those are theirs.
- **Never touch** pricing, availability, agreements, the App Privacy answers or the EU trader
  question without being asked for that thing by name. The trader answer is a legal statement
  about the person and is always theirs.
- **The test friend's invite code** goes in the review notes and nowhere else: not in chat, not
  in the repository (it is public). See "Review notes" for how to carry it without reading it.

## The pages

- The app: `https://appstoreconnect.apple.com/apps/6841231389`
- The version being prepared: `.../apps/6841231389/distribution/ios/version/inflight`
- App Information (the name and subtitle): `.../apps/6841231389/distribution/info`

If a page shows a sign-in, stop and ask the person to sign in. Never type a password or a code.

## Through the API instead (first used for 1.4.0, 2026-12-15)

Most of this can be done without the browser, with the App Store Connect key that
`local-build` uses, through `.claude/skills/app-store-screenshots/store.sh` (fastlane lanes in
that skill's `store/fastlane/Fastfile`). The same yeses are needed.

- `store.sh versions`, `store.sh create_version version:1.4.0`.
- `store.sh listing version:1.4.0` changes nothing: the build, name, subtitle, keywords,
  promotional text, What's New and description, and the review notes by length and a
  fingerprint of the invite code only. Compare that fingerprint with the database's (below).
- `store.sh set_listing version:1.4.0 dir:<folder>` sets whichever of `subtitle.txt`,
  `keywords.txt`, `promo.txt`, `whats_new.txt`, `description.txt` and `notes.txt` the folder
  holds. In `notes.txt`, `<CODE>` is replaced by the code taken from the notes already on the
  version; it stops if it finds none. Keep the folder in the scratchpad, not the repository.
- `store.sh choose_build version:1.4.0 build:23`, once Apple has processed the build.
- Not covered: the name, App Privacy, release options, the attachment. Use the pages for those,
  and to look at the result.

## Steps

### 1. What changed since the last approved version

Everything below is written from this list, so make it first. Read `CHANGELOG.md` from the last
version Apple approved to the build being submitted, and check each line is really in that
build (a line under "Not yet in a build" is not). Note separately:

- whether the native side changed (new packages, permissions, `app.json`);
- anything that changes what is kept about a person, who can see what, how to report or
  delete, or which outside services are used. App Review's earlier answers were about these.

### 2. The version and the build

- If the version does not exist, create it (the "+" beside "iOS App" in the sidebar) with the
  number in `app.json`. Ask first.
- Under "Build", add the build by its number. A build shows in the list a few minutes after
  Apple finishes processing the upload; if it is missing, wait, don't re-upload.
- Read back the build number shown on the version.

### 3. The listing

First read `docs/app-store/product-page.md`: Apple's rules for each field (from Apple's
"Creating Your Product Page"), how this app applies them, and a checklist. Run that checklist on
every draft before showing it to the person, and again on what you read back in step 6. When
App Store Connect shows a limit or rule different from that file, trust the page and correct
the file in the same pull request.

| Field | Where | Limit |
|---|---|---|
| Name | App Information | 30 |
| Subtitle | App Information | 30 |
| Keywords | The version page | 100, comma-separated, no spaces after commas |
| What's New in This Version | The version page | 4,000; keep it to three or four sentences |
| Promotional Text, Description | The version page | 170; 4,000 |

- The name can only be edited while a new version is being prepared, and is reviewed with it.
  The store name is apart from the name built into the app (`app.json`, `src/app-name.ts`).
- A word in the name need not be repeated in the keywords.
- What's New is for the people using the app: what they can now do, in the app's voice (fun,
  never nagging). No build numbers, no "bug fixes and improvements".

### 4. Review notes

"App Review Information", the Notes field, 4,000 characters. Frame them as **what has changed
since the last approved version**, then what has not (the person asked for this on
2026-12-05). The shape used for 1.0.1, about 3,500 characters:

1. One line: the version, the approved version and its date.
2. `NATIVE CODE`: changed or not, and what.
3. `NEW SINCE <version>`: a numbered list from step 1, each with how to see it.
4. `WHAT THAT CHANGES IN OUR EARLIER ANSWERS`: user content, reporting, deletion, outside
   services, the privacy policy.
5. `UNCHANGED FROM <version>`: purpose, how to reach the main features, sign-in, the test
   friend and their invite code, report and remove, account deletion, notifications.
6. `Contact:` the support address.

The text sent is kept in `docs/app-store/review-notes.md` with `<CODE>` where the invite code
goes. Keep the test friend's code out of your own context: the field already holds it from the
last version, so take it from the field inside the page and put it into the new text there.

```js
const n = document.querySelector('[name=notes]');
const m = n.value.match(/open Friends and type (\S+) where it asks/);
if (!m) throw new Error('code not found');
const text = `...new notes... open Friends and type ${m[1]} where it asks ...`;
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(n, text);
n.dispatchEvent(new Event('input', { bubbles: true }));
({ length: text.length, hasCode: n.value.includes(m[1]) });
```

Return only the length and a yes/no, never the value. If the field is empty (a first version,
or Apple cleared it), the code comes from the database, by the person or with their yes
(`docs/app-store/review-notes.md` has the query).

Removing a friend gives a new invite code, so check the code in the field is still the test
friend's, by comparing fingerprints, not codes. In the database (a read-only query):

```bash
supabase db query --remote --read-only "select encode(sha256(convert_to(friend_code,'utf8')),'hex') from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'"
```

and in the page, `crypto.subtle.digest('SHA-256', ...)` of the code found in the field, as hex.
The two must be equal. They were for 1.0.1.

The Attachment under the notes does not carry over: 1.0's screen recording was not on 1.0.1.
Apple asked for it once, for 1.0; a new one is the person's to make and attach if they want it.

### 4a. What should not have moved

Read these, change nothing, and tell the person what they say:

- "App Store Version Release": 1.0 and 1.0.1 were "Manually release this version" (approval
  does not put it on the store; the person releases it).
- "Sign-in required" under App Review Information: off. There is no demo account.
- App Privacy (`.../distribution/privacy`): published, and its data types match
  `docs/app-store/README.md` ("Privacy"). If the build keeps something new about a person,
  the answers and the privacy policy change first; that is its own piece of work.

### 5. Screenshots

Retake them with the `app-store-screenshots` skill whenever the board's look changed since the
last set (it takes about 25 minutes and can run in a subagent while you do steps 2 to 4). Show
them to the person. On their go, upload as that skill's "Uploading" section says.

### 5a. Header and search results (iOS 27 and later)

The "Header and Search Results" tab takes a looping video or a still for the header and for search
results. They are made with the `store-creative-assets` skill. Ask the person whether this version
should have new ones, keep the last ones, or have none. Upload only on their yes.

### 6. Read everything back, then record it

Reload the version page and read each field back from the page (`document.querySelector(
'[name=...]').value` for the text fields, a screenshot for the build and the pictures). Run the
checklist in `docs/app-store/product-page.md` on what you read. Then, in one pull request:

- `docs/app-store/product-page.md`: any rule or limit that turned out different on the page.
- `docs/app-store/README.md`: under "Submission", what was entered and the date; the
  screenshots' date; the store name if it changed.
- `docs/app-store/review-notes.md`: the notes as sent, with `<CODE>`.
- The retaken screenshots.
- `docs/status.md`: the version is prepared, and not submitted.

Say "prepared", not "submitted", until the person has pressed the button, and "submitted", not
"approved", until Apple says so.

## Things that go wrong

- **Save stays grey after you set a field.** The pages are React: a value set from a script is
  not noticed. Either really type (click the field, select all, type), or set it with the
  native setter and an `input` event as above and then make one real keystroke in the field (a
  space, then Backspace). Then press Save and wait for it to go grey again.
- **Too long.** The page counts characters as you would; check the length before setting it. A
  field over its limit keeps Save grey with no other sign.
- **The person has the same page open.** A tab opened before your changes still shows the old
  values, and pressing Save in it writes them back. Tell them to refresh before touching it.
- **A session's question cards may not reach the person** (Remote Control). Ask in plain
  sentences at the end of a message.
- **Don't trigger browser dialogs.** App Store Connect's own confirmations are drawn in the
  page and are fine; a native `confirm` would hang the tools.

## What to report

- Each field: what it now says (or its length, for the notes), read back after a reload.
- The build selected, and how many screenshots are in each slot.
- What you did not touch, and what is left for the person: at least "Add for Review".
- Anything unverified, in plain words.
