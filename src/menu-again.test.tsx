import { act, renderHook } from '@testing-library/react-native';

import { tappedAgain, useTappedAgain } from './menu-again';

describe('useTappedAgain', () => {
  it('hears only its own place, and nothing once gone', async () => {
    const then = jest.fn();
    const { unmount } = await renderHook(() => useTappedAgain('friends', then));
    await act(async () => tappedAgain('index'));
    expect(then).not.toHaveBeenCalled();
    await act(async () => tappedAgain('friends'));
    expect(then).toHaveBeenCalledTimes(1);
    await unmount();
    tappedAgain('friends');
    expect(then).toHaveBeenCalledTimes(1);
  });
});
