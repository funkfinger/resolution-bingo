# Sound

Status: first slice (the dauber's thump) built 2026-12-06, tested against a fake; not yet heard on a phone.

## For the person

- I mark a goal done and close its details. As the daub lands I hear a soft thump,
  with the tap I already feel.
- If my phone is on silent, I hear nothing. If I'm listening to music or a podcast,
  it keeps playing; the thump plays over it.
- Nothing is heard for looking at a goal, or for taking a daub back.

## How it works

- `src/sound/sounds.ts` is the only file that talks to `expo-audio` and knows where
  the sound files are. Everything else takes a `Sounds` (`daub`), so tests pass a fake.
  One player is made at the first thump and kept.
- The audio mode is `playsInSilentMode: false`, `interruptionMode: 'mixWithOthers'`
  (Jay, 2026-12-06: it follows the silent switch).
- `BoardScreen` plays it where it gives the daub's haptic (`docs/features/haptics.md`).
- A sound file is an asset of the JavaScript bundle: it reaches build 17 over the
  air, and the fingerprint is unchanged (checked with `scripts/native-line.mjs`).

## The sounds and their licences

| File | What | From | Licence |
|---|---|---|---|
| `assets/sounds/daub.wav` | The dauber's thump | The second thump in "Thump Sound Effects" by Sound Effects For All (`https://youtu.be/2wYeNjhfEb0`), chosen by Jay 2026-12-06. Cut out, made mono, 44.1 kHz, short fades at each end | Public domain, CC0 1.0, as its description said on 2026-12-06: free to use, change and pass on, no credit needed |

A new sound gets a row here before it is committed: the repository is public, so
the file is published as well as shipped.

## Done looks like

- [x] A thump when a goal just done goes back to the card.
- [x] Silent on a silent phone; other audio keeps playing.
- [ ] Heard on a phone (build 17).

## Not in this slice

A sound for a bingo or a blackout, a switch in the app to turn sounds off, sounds
for buttons.
