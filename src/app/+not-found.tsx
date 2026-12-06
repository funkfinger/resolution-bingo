import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { placeFor } from '@/friends/invite-link';

/** An address with no screen: an invite link goes to Friends, anything else to the board. */
export default function NotFound() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    router.replace(placeFor(path));
  }, [path, router]);
  return null;
}
