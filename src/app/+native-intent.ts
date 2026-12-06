import { systemPath } from '@/friends/invite-link';

/** Expo Router asks this where an address the phone handed the app should lead. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return systemPath(path);
}
