import * as Audio from 'expo-audio';

import { deviceSounds, forgetSoundsForTest } from './sounds';

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: jest.fn(),
}));

const create = jest.mocked(Audio.createAudioPlayer);
const setMode = jest.mocked(Audio.setAudioModeAsync);

function player() {
  const made = { seekTo: jest.fn(() => Promise.resolve()), play: jest.fn() };
  create.mockReturnValue(made as unknown as Audio.AudioPlayer);
  return made;
}

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => {
  jest.clearAllMocks();
  forgetSoundsForTest();
  setMode.mockResolvedValue();
});

describe('deviceSounds', () => {
  it('plays the thump from its start', async () => {
    const made = player();
    deviceSounds.daub();
    await settle();
    expect(made.seekTo).toHaveBeenCalledWith(0);
    expect(made.play).toHaveBeenCalledTimes(1);
  });

  it('stays silent on a silent phone and leaves other audio playing', async () => {
    player();
    deviceSounds.daub();
    expect(setMode).toHaveBeenCalledWith({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
  });

  it('plays the cheer from its own file', async () => {
    const made = player();
    deviceSounds.yay();
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
    expect(made.play).toHaveBeenCalledTimes(1);

    deviceSounds.daub();
    await settle();
    // A second player for the second sound; the audio mode is set only once.
    expect(create).toHaveBeenCalledTimes(2);
    expect(setMode).toHaveBeenCalledTimes(1);
  });

  it('keeps one player for every thump', async () => {
    const made = player();
    deviceSounds.daub();
    await settle();
    deviceSounds.daub();
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
    expect(setMode).toHaveBeenCalledTimes(1);
    expect(made.play).toHaveBeenCalledTimes(2);
  });

  it('still plays if it cannot go back to the start', async () => {
    const made = player();
    made.seekTo.mockRejectedValue(new Error('no'));
    deviceSounds.daub();
    await settle();
    expect(made.play).toHaveBeenCalledTimes(1);
  });

  it('is quiet, with no error, where there is no sound to be had', async () => {
    setMode.mockRejectedValue(new Error('no'));
    create.mockImplementation(() => {
      throw new Error('no audio here');
    });
    expect(() => deviceSounds.daub()).not.toThrow();
    const made = player();
    made.play.mockImplementation(() => {
      throw new Error('no');
    });
    expect(() => deviceSounds.daub()).not.toThrow();
    await settle();
  });
});
