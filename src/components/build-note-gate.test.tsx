import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking, Text } from 'react-native';

import { BUILD_NOTE_COPY, loadKept, type StoreAnswer } from '@/release/build-note';

import { BuildNoteGate } from './build-note-gate';

const URL = 'https://apps.apple.com/us/app/funkfinger-bingo/id6841231389';

async function open(storeVersion: string | null) {
  const answer: StoreAnswer | null =
    storeVersion === null ? null : { version: storeVersion, url: URL };
  await render(
    <BuildNoteGate running="1.0.1" ask={async () => answer} now={() => 1_000_000}>
      <Text>The app</Text>
    </BuildNoteGate>,
  );
  await waitFor(async () => expect((await loadKept()).askedAt).toBe(1_000_000));
  return userEvent.setup();
}

let openURL: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('BuildNoteGate', () => {
  it('shows only the app when there is nothing newer', async () => {
    await open('1.0.2');
    expect(screen.getByText('The app')).toBeOnTheScreen();
    expect(screen.queryByTestId('build-note')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('build-update')).not.toBeOnTheScreen();
    expect(screen.getByTestId('app-under-note')).toHaveProp('pointerEvents', 'auto');
  });

  it('shows only the app when Apple cannot be reached', async () => {
    await open(null);
    expect(screen.queryByTestId('build-note')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('build-update')).not.toBeOnTheScreen();
  });

  describe('one version behind', () => {
    it('shows the gentle note over an app that still works', async () => {
      await open('1.1.0');
      expect(await screen.findByText(BUILD_NOTE_COPY.gentle.body)).toBeOnTheScreen();
      expect(screen.getByTestId('app-under-note')).toHaveProp('pointerEvents', 'auto');
      expect(screen.getByTestId('app-under-note')).toHaveProp('accessibilityElementsHidden', false);
    });

    it('goes to the App Store', async () => {
      const user = await open('1.1.0');
      await user.press(await screen.findByRole('button', { name: BUILD_NOTE_COPY.gentle.go }));
      expect(openURL).toHaveBeenCalledWith(URL);
    });

    it('goes away for good on "Later"', async () => {
      const user = await open('1.1.0');
      await user.press(
        await screen.findByRole('button', {
          name: BUILD_NOTE_COPY.gentle.later,
        }),
      );
      expect(screen.queryByTestId('build-note')).not.toBeOnTheScreen();
      await waitFor(async () => expect((await loadKept()).dismissed).toBe('1.1'));
    });
  });

  describe('two versions behind', () => {
    it('puts the update message over the app, which is out of reach meanwhile', async () => {
      await open('1.2.0');
      expect(
        await screen.findByRole('header', {
          name: BUILD_NOTE_COPY.update.title,
        }),
      ).toBeOnTheScreen();
      expect(screen.getByText(BUILD_NOTE_COPY.update.body)).toBeOnTheScreen();
      const app = screen.getByTestId('app-under-note', {
        includeHiddenElements: true,
      });
      expect(app).toHaveProp('pointerEvents', 'none');
      expect(app).toHaveProp('accessibilityElementsHidden', true);
    });

    it('goes to the App Store', async () => {
      const user = await open('1.2.0');
      await user.press(await screen.findByRole('button', { name: BUILD_NOTE_COPY.update.go }));
      expect(openURL).toHaveBeenCalledWith(URL);
    });

    it('lets the person through to their card', async () => {
      const user = await open('1.2.0');
      await user.press(
        await screen.findByRole('button', {
          name: BUILD_NOTE_COPY.update.past,
        }),
      );
      expect(screen.queryByTestId('build-update')).not.toBeOnTheScreen();
      expect(screen.getByTestId('app-under-note')).toHaveProp('pointerEvents', 'auto');
      // Nothing is remembered: it is back the next time the app opens.
      expect((await loadKept()).dismissed).toBeNull();
    });

    it('does not break when the store will not open', async () => {
      openURL.mockRejectedValue(new Error('no store'));
      const user = await open('1.2.0');
      await user.press(await screen.findByRole('button', { name: BUILD_NOTE_COPY.update.go }));
      expect(screen.getByTestId('build-update')).toBeOnTheScreen();
    });
  });
});
