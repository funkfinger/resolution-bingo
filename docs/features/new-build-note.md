# A note when there is a newer build in the App Store

Status: built (2026-12-05), tested against a fake App Store and seen in a
browser with made-up store versions. Not seen on a phone, and never for
real: the store has had nothing newer than what phones run. See "As built".

## Who and why

Someone whose phone has an older build than the App Store. Most changes reach
them anyway, over the air. But a change that needs new native code (printing
was one, notifications another) only comes in a new build, and nothing tells
them it exists. Their app quietly stops getting anything new, and two versions
on it stops being looked after at all.

## User stories

- When the App Store has a version one step ahead of mine, the app tells me
  once, and takes me there if I want.
- When the App Store is two steps or more ahead, the app tells me plainly that
  my version is no longer kept up and I need the new one.
- When the App Store's build is only what I already have over the air, the app
  says nothing.

## What done looks like (first slice)

"Steps" are counted on the version's second number (`docs/decisions.md`,
2026-12-05, "Two versions are kept up").

One step behind, the gentle note:

- One line, in the app's voice, with a button to the App Store and a way to
  dismiss it. Words to be agreed; a start: "There's a new Funkfinger Bingo in
  the App Store, with new things in it." / "Take me there" / "Later".
- It shows once per store version. Dismissing it is remembered on the phone.
- It never blocks anything and never comes back for the same version.

Two or more steps behind, the update message:

- A screen when the app opens, every time: this version is no longer kept
  up, saving to your account, friends and cheers may have stopped working, and
  the new one is in the App Store. One button, to the App Store.
- Still kind, and still true to the tone: it says what the new one brings,
  not what the person did wrong.
- Under the button, a quiet "Show my card" leads on to the card (Jay,
  2026-12-05). The card lives on the phone and still works, so nobody loses
  sight of their goals. The screen is back the next time the app opens.

Both:

- No network, a slow answer or an answer the app cannot read: nothing shows,
  and nothing is said about it.
- It asks at most once a day, when the app opens.

## How the app can tell

Two numbers, compared by their first two parts (`docs/decisions.md`,
2026-12-05: the second number goes up only for a build with new native code).

- **What the store has.** Apple's public lookup,
  `https://itunes.apple.com/lookup?bundleId=com.funkfinger.bingo`, answers with
  the store's current version and the app's store address. It is sent the
  bundle id and nothing about the person.
- **What this phone has.** `Constants.expoConfig.version`, the version in the
  code that is running. Read from the installed `expo-constants`
  (2026-12-05): on a launch from the build's own code it is the build's
  version; on a launch from an over-the-air update it is the version in that
  update. An update only reaches builds with the same native side, so an older
  build stops at the last update published before the native change, and that
  update still says "1.0.x".
- **The comparison**, on the second number. Store 1.1.0, running code 1.0.3:
  one step, the gentle note. Store 1.2.0, running code 1.0.3: two steps, the
  update message. Store 1.0.2, running code 1.0.1: nothing, the phone has it
  over the air or will.

A phone needs no last message from us to learn it has been left behind: the
comparison is already in its code from when its version was still kept up.

No native package, so this goes out over the air and reaches builds already
on phones, including 1.0. That matters: the phones that need the note are the
ones a new build cannot reach.

## The rule this depends on

The second number in `expo.version` goes up in the same pull request as a
change that moves the runtime fingerprint, never after it. It also goes up,
with no native change, for a database change older code cannot live with.

- Not raised with a native change: the new build is labelled like the old
  one and no note ever shows for it.
- Raised for a database change only: the build before has the same native
  side, so it gets the new code over the air and reports the new number. No
  note for it, rightly: it has everything.

A check in CI holds the first half, built on 2026-12-05
(`scripts/native-line.mjs`, `docs/release.md`): it fails if the fingerprint
changed and the second number did not.

## Where the code goes

- A pure module (the comparison, and reading Apple's answer) with tests; it
  takes the two versions and what was last dismissed, and says whether to show.
- A small hook that asks Apple and keeps the dismissed version on the device.
  The new storage key goes in `DEVICE_KEYS` (`src/reset.ts`).
- The line itself is a component; where it sits is an open question below.

## Needs

- Nothing native. No server change.
- The privacy policy: nothing about a person is sent or kept, so no change is
  expected. Check the policy's wording on "who else is involved" when building.

## Not in this slice

- Blocking the app one step behind. Only two steps behind is treated as required.
- Saying what is new in the build.
- Android.

## As built (2026-12-05)

- `src/release/build-note.ts`: the rules (steps, reading Apple's answer, what
  to show, the words) and what the phone remembers. `use-build-note.ts` asks
  Apple when the app opens. `src/components/build-note-gate.tsx` draws both
  notes; it wraps the app in `src/app/_layout.tsx`, inside the introduction's
  gate, so a first open is never met with a note.
- **Where the gentle note sits** (Claude's choice, for Jay to look at): a
  small card low on the screen, just above the bottom menu, over whichever
  screen is showing. Nothing in the app's layout moves for it. "Later" puts it
  away for the whole line: dismissed for 1.1.0, it stays away for 1.1.1.
- **The update screen** covers the app each time it opens, with "Get the new
  one" and a quiet "Show my card". Nothing is remembered, so it is back at
  the next open.
- **Asking once a day**: Apple's last readable answer is kept on the phone
  (`build-note.v1`, on the `DEVICE_KEYS` list), so a phone told it is two
  steps behind stays told without a connection.
- A new first number (2.0 while running 1.x) counts as two steps.
- From a browser on 2026-12-05 Apple's lookup answered with version "1.0"
  and the store address, and the app read it and said nothing, as it should.

Not shown: either note on a phone; `expoConfig.version` on a phone running
an update (the version line at the foot of Account shows the same value, so
Jay can read it there).

## Open questions

- Where the gentle note sits: built as a card above the bottom menu; Jay has not seen it.
- The words, for both: a first go is built (`BUILD_NOTE_COPY`).
- The privacy policy lists Apple "for Sign in with Apple". The app now also asks Apple's public lookup what the store has, sending only the app's id. Add that to the policy's list, or leave it?
- Apple's lookup can run some hours behind a release, and answers for the US
  store unless told a country. The app is in every country but China mainland
  with one version everywhere, so the US answer should do; to be confirmed.
- Whether `expoConfig.version` behaves on a phone as the package's code reads.
  To prove on Jay's phone before relying on it: show the value somewhere
  harmless on a build running an update.
