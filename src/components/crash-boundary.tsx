import { ErrorBoundary as RouterErrorBoundary, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';

import { reportError } from '@/crash/crash';

/**
 * What shows when a screen breaks while drawing. The router catches such an
 * error itself and shows its own screen with a way to try again, so nothing
 * else would hear of it: this reports it first, then shows that screen.
 * `src/app/_layout.tsx` hands it to the router as `ErrorBoundary`.
 */
export function CrashBoundary(props: ErrorBoundaryProps) {
  const { error } = props;
  useEffect(() => {
    reportError(error);
  }, [error]);
  return <RouterErrorBoundary {...props} />;
}
