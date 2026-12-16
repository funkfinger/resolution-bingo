import { useEffect, useRef } from 'react';

import { offerInvite } from '@/friends/invited';

import { type AppGroup, appGroup } from './app-group';
import { takeClipInvite } from './clip-invite';

/**
 * Once the app is ready to show a screen, takes an invite the App Clip left
 * and opens Friends with it, as if the link had been tapped with the app
 * installed (`src/friends/invited.ts` holds it until the screen shows it).
 */
export function useClipInviteAtStart(
  ready: boolean,
  onGo: () => void,
  group: AppGroup = appGroup,
): void {
  const go = useRef(onGo);
  useEffect(() => {
    go.current = onGo;
  }, [onGo]);

  useEffect(() => {
    if (!ready) return;
    const code = takeClipInvite(group);
    if (code === null) return;
    offerInvite(code);
    go.current();
  }, [ready, group]);
}
