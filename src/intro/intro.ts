import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The introduction shown the first time the app is opened: what each screen
 * says, and whether this device has been through it.
 */
export const INTRO_STORAGE_KEY = 'intro.v1';

export type IntroPicture = 'fill' | 'seal' | 'daub' | 'bingo' | 'friends';

export type IntroPage = {
  picture: IntroPicture;
  headline: string;
  body: string;
};

const FILL: IntroPage = {
  picture: 'fill',
  headline: 'Fill your card',
  body: 'Twenty-five squares for things you’d enjoy this year. Big, small or silly. Stuck on one? Ask for an idea, or make it a free square.',
};
const SEAL: IntroPage = {
  picture: 'seal',
  headline: 'All set? Seal it.',
  body: 'Hold the stamp to seal your card, and the daubing starts. Empty squares become free squares. Want to change something later? Unseal it from the pencil by its name.',
};
const DAUB: IntroPage = {
  picture: 'daub',
  headline: 'Did the thing? Daub it.',
  body: 'Tap a square and mark it done. There are no deadlines and nothing to keep up with. Your card waits for you.',
};
const BINGO: IntroPage = {
  picture: 'bingo',
  headline: 'Five in a row is a bingo',
  body: 'Across, down or corner to corner. Free squares count. Fill the whole card and that’s a blackout.',
};
const FRIENDS: IntroPage = {
  picture: 'friends',
  headline: 'Better with friends',
  body: 'Connect to keep your card safe on all your devices, see friends’ cards and cheer each other on. Or skip it. Your card works fine without.',
};

/**
 * The screens after the splash. The last one offers to connect, so it is left
 * out when there is nothing to connect to, or the person already has.
 */
export function introPages(offerConnect: boolean): IntroPage[] {
  return offerConnect ? [FILL, SEAL, DAUB, BINGO, FRIENDS] : [FILL, SEAL, DAUB, BINGO];
}

/** Whether this device has been through the introduction. */
export async function loadIntroSeen(): Promise<boolean> {
  return (await AsyncStorage.getItem(INTRO_STORAGE_KEY)) === 'seen';
}

export async function saveIntroSeen(): Promise<void> {
  await AsyncStorage.setItem(INTRO_STORAGE_KEY, 'seen');
}
