# Sound

Status: the dauber's thump (merged and published 2026-12-06) and a cheer for a bingo or
blackout (written the same day). Tested against a fake; neither yet heard on a phone.

## For the person

- I mark a goal done and close its details. As the daub lands I hear a soft thump,
  with the tap I already feel.
- If my phone is on silent, I hear nothing. If I'm listening to music or a podcast,
  it keeps playing; the thump plays over it.
- If that daub finished a line, or the card, a cheer plays with the BINGO! or BLACKOUT!
  sign, a moment after the thump: a room of people clapping. The same for both.
- Nothing is heard for looking at a goal, or for taking a daub back.

## How it works

- `src/sound/sounds.ts` is the only file that talks to `expo-audio` and knows where
  the sound files are. Everything else takes a `Sounds` (`daub`, `yay`), so tests pass a
  fake. One player per sound, made the first time it is wanted and kept.
- The audio mode is `playsInSilentMode: false`, `interruptionMode: 'mixWithOthers'`
  (Jay, 2026-12-06: it follows the silent switch).
- `BoardScreen` plays the thump where it gives the daub's haptic, and the cheer where it
  gives the sign's, 300 ms later (`docs/features/haptics.md`).
- A sound file is an asset of the JavaScript bundle: it reaches build 17 over the
  air, and the fingerprint is unchanged (checked with `scripts/native-line.mjs`).

## The sounds and their licences

| File | What | From | Licence |
|---|---|---|---|
| `assets/sounds/daub.wav` | The dauber's thump | The second thump in "Thump Sound Effects" by Sound Effects For All (`https://youtu.be/2wYeNjhfEb0`), chosen by Jay 2026-12-06. Cut out, made mono, 44.1 kHz, short fades at each end | Public domain, CC0 1.0, as its description said on 2026-12-06: free to use, change and pass on, no credit needed |
| `assets/sounds/yay.wav` | The cheer for a bingo or blackout: a room of people clapping | "MORECLAPS.aif" by nickrave on Freesound (`https://freesound.org/people/nickrave/sounds/245639/`), chosen by Jay 2026-12-06. Its first 3 seconds, made mono, 9 dB louder with a limiter to sit with the thump, faded out over the last half second | Public domain, CC0 1.0, as its page said on 2026-12-06 |

A sound from Pixabay was tried first for the cheer and left out (2026-12-06): Pixabay's
licence allows use in an app but not passing the sound on by itself, and this repository
is public under Apache 2.0. Public domain (CC0) sounds have no such question.

A new sound gets a row here before it is committed: the repository is public, so
the file is published as well as shipped.

## Done looks like

- [x] A thump when a goal just done goes back to the card.
- [x] A cheer with the sign for a bingo or a blackout.
- [x] Silent on a silent phone; other audio keeps playing.
- [ ] Heard on a phone (build 17).

## Not in this slice

A different sound for a blackout, a switch in the app to turn sounds off, sounds
for buttons.
