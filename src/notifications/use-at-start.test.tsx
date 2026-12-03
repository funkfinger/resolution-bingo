import { renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { clearDestination, useDestination } from './opened';
import { useNotificationsAtStart } from './use-at-start';

const last = jest.mocked(Notifications.getLastNotificationResponse);
const listen = jest.mocked(Notifications.addNotificationResponseReceivedListener);
type Response = NonNullable<ReturnType<typeof Notifications.getLastNotificationResponse>>;
const tapped = (data: unknown) =>
  ({ notification: { request: { content: { data } } } }) as unknown as Response;

beforeEach(() => {
  jest.clearAllMocks();
  clearDestination();
});

describe('useNotificationsAtStart', () => {
  it('goes to the screen a tapped notification is about, and holds what to open there', async () => {
    last.mockReturnValueOnce(tapped({ kind: 'cheer', position: 4 }));
    const onGo = jest.fn();
    await renderHook(() => useNotificationsAtStart(onGo));
    expect(onGo).toHaveBeenCalledWith('board');

    const held = await renderHook(() => useDestination());
    expect(held.result.current).toEqual({ screen: 'board', square: 4 });
  });

  it('follows a tap while the app is running, and ignores one it cannot read', async () => {
    const onGo = jest.fn();
    await renderHook(() => useNotificationsAtStart(onGo));
    const onTap = listen.mock.calls[0][0];

    onTap(tapped({ kind: 'something else' }));
    expect(onGo).not.toHaveBeenCalled();

    onTap(tapped({ kind: 'bingo', friend: 'pat' }));
    expect(onGo).toHaveBeenCalledWith('friends');
  });

  it('lets a notification show while the app is open', async () => {
    await renderHook(() => useNotificationsAtStart(jest.fn()));
    expect(Notifications.setNotificationHandler).toHaveBeenCalled();
  });
});
