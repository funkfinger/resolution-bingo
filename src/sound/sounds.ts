import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * The app's sounds. The only file that talks to `expo-audio` and knows where
 * the sound files are; everything else takes a `Sounds`, so tests pass a fake.
 */
export type Sounds = {
  /** The dauber coming down on a square. */
  daub: () => void;
  /** A cheer, for a bingo or a blackout. */
  yay: () => void;
};

/** Where each file came from and its licence: `docs/features/sound.md`. */
const FILES = {
  daub: require('../../assets/sounds/daub.wav'),
  yay: require('../../assets/sounds/yay.wav'),
};

type Name = keyof typeof FILES;

const players: Partial<Record<Name, AudioPlayer>> = {};
let modeSet = false;

/** Made the first time its sound is wanted and kept: making one takes longer than a sound should wait. */
function playerFor(name: Name): AudioPlayer {
  if (!modeSet) {
    modeSet = true;
    // A silent phone stays silent, and whatever is playing keeps playing.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
      () => {},
    );
  }
  return (players[name] ??= createAudioPlayer(FILES[name]));
}

function play(name: Name): void {
  // A sound is never worth an error: a phone that can't play it stays quiet.
  try {
    const player = playerFor(name);
    player
      .seekTo(0)
      .catch(() => {})
      .then(() => player.play())
      .catch(() => {});
  } catch {}
}

export const deviceSounds: Sounds = {
  daub: () => play('daub'),
  yay: () => play('yay'),
};

/** Forgets the players, so a test starts from nothing. */
export function forgetSoundsForTest(): void {
  delete players.daub;
  delete players.yay;
  modeSet = false;
}
