import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * The app's sounds. The only file that talks to `expo-audio` and knows where
 * the sound files are; everything else takes a `Sounds`, so tests pass a fake.
 */
export type Sounds = {
  /** The dauber coming down on a square. */
  daub: () => void;
};

/**
 * `assets/sounds/daub.wav`: the second thump of "Thump Sound Effects" by Sound
 * Effects For All, public domain (CC0 1.0), `docs/features/sound.md`.
 */
const DAUB = require('../../assets/sounds/daub.wav');

let daub: AudioPlayer | null = null;

/** Made at the first thump and kept: making one takes longer than a thump should wait. */
function daubPlayer(): AudioPlayer {
  if (daub === null) {
    // A silent phone stays silent, and whatever is playing keeps playing.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
      () => {},
    );
    daub = createAudioPlayer(DAUB);
  }
  return daub;
}

export const deviceSounds: Sounds = {
  daub: () => {
    // A sound is never worth an error: a phone that can't play it stays quiet.
    try {
      const player = daubPlayer();
      player
        .seekTo(0)
        .catch(() => {})
        .then(() => player.play())
        .catch(() => {});
    } catch {}
  },
};

/** Forgets the player, so a test starts from nothing. */
export function forgetSoundsForTest(): void {
  daub = null;
}
