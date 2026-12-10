import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { Clipboard } from '@/clipboard/clipboard';

import { COPIED_FOR_MS, COPY_COPY, TapToCopy } from './tap-to-copy';

function show(clipboard: Clipboard) {
  return render(
    <TapToCopy text="AB12CD34EF" accessibilityLabel="Your invite code" clipboard={clipboard}>
      <Text>AB12C D34EF</Text>
    </TapToCopy>,
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('TapToCopy', () => {
  it('says it can be tapped, and copies the text it was given', async () => {
    const copy = jest.fn(async () => true);
    await show({ copy });
    expect(screen.getByText(COPY_COPY.hint)).toBeOnTheScreen();

    await userEvent
      .setup({ advanceTimers: jest.advanceTimersByTime })
      .press(screen.getByRole('button', { name: 'Your invite code' }));
    // The code as the server keeps it, not as it is drawn.
    expect(copy).toHaveBeenCalledWith('AB12CD34EF');
    expect(await screen.findByText(COPY_COPY.copied)).toBeOnTheScreen();
  });

  it('goes back to the hint after a moment', async () => {
    await show({ copy: async () => true });
    await userEvent
      .setup({ advanceTimers: jest.advanceTimersByTime })
      .press(screen.getByRole('button'));
    await screen.findByText(COPY_COPY.copied);
    await act(async () => {
      jest.advanceTimersByTime(COPIED_FOR_MS);
    });
    expect(screen.getByText(COPY_COPY.hint)).toBeOnTheScreen();
  });

  it('says what to do when the copy did not happen', async () => {
    await show({ copy: async () => false });
    await userEvent
      .setup({ advanceTimers: jest.advanceTimersByTime })
      .press(screen.getByRole('button'));
    expect(await screen.findByText(COPY_COPY.failed)).toBeOnTheScreen();
    expect(screen.queryByText(COPY_COPY.copied)).not.toBeOnTheScreen();
  });
});
