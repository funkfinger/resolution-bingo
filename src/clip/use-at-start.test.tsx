import { renderHook } from '@testing-library/react-native';

import { clearInvite, waitingInvite } from '@/friends/invited';

import { type AppGroup } from './app-group';
import { CLIP_INVITE_KEY } from './clip-invite';
import { useClipInviteAtStart } from './use-at-start';

function group(kept: Record<string, string>): AppGroup {
  return {
    get: (key) => kept[key] ?? null,
    remove: (key) => {
      delete kept[key];
    },
  };
}

beforeEach(() => clearInvite());

describe('useClipInviteAtStart', () => {
  it('waits until the app is ready, then offers the invite and opens Friends', async () => {
    const kept = group({ [CLIP_INVITE_KEY]: 'AB12CD34EF' });
    const onGo = jest.fn();
    const hook = await renderHook(
      ({ ready }: { ready: boolean }) => useClipInviteAtStart(ready, onGo, kept),
      {
        initialProps: { ready: false },
      },
    );
    expect(onGo).not.toHaveBeenCalled();
    expect(waitingInvite()).toBeNull();

    await hook.rerender({ ready: true });
    expect(waitingInvite()).toBe('AB12CD34EF');
    expect(onGo).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the clip left nothing', async () => {
    const onGo = jest.fn();
    await renderHook(() => useClipInviteAtStart(true, onGo, group({})));
    expect(onGo).not.toHaveBeenCalled();
    expect(waitingInvite()).toBeNull();
  });

  it('offers a code once, however often the app redraws', async () => {
    const kept = group({ [CLIP_INVITE_KEY]: 'AB12CD34EF' });
    const onGo = jest.fn();
    const hook = await renderHook(() => useClipInviteAtStart(true, onGo, kept));
    await hook.rerender({});
    expect(onGo).toHaveBeenCalledTimes(1);
  });
});
