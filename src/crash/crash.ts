import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

/**
 * Crash reporting. The only file that talks to `@sentry/react-native`.
 * Crashes and errors only, with nothing that says who the person is or what
 * is on their card: the privacy policy promises exactly this, so a change
 * here that sends more needs the policy changed first
 * (`docs/features/crash-reporting.md`, `docs/website-handoff.md`).
 */

/** Where reports go. Not a secret: it ships inside every copy of the app. */
export const CRASH_DSN =
  'https://bd7f5533dfa1a334f53d4e5ccc6085c0@o4512552300118016.ingest.us.sentry.io/4512552323973120';

type Report = Parameters<NonNullable<Sentry.ReactNativeOptions['beforeSend']>>[0];

/**
 * Takes out of a report anything that could say who sent it or what they
 * were doing. Most of it is never put in (see `crashOptions`); this is the
 * second lock on the same door.
 */
export function scrub(report: Report): Report {
  delete report.user;
  delete report.request;
  delete report.breadcrumbs;
  delete report.server_name;
  delete report.extra;
  return report;
}

/** What the app asks of Sentry. Everything that isn't a crash or an error is off. */
export function crashOptions(enabled: boolean): Sentry.ReactNativeOptions {
  return {
    dsn: CRASH_DSN,
    enabled,
    // No IP address, no name of the phone, no person.
    sendDefaultPii: false,
    // No trail of taps, screens, logs or requests: square labels hold goals,
    // and addresses hold ids.
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    enableCaptureFailedRequests: false,
    // No pictures of the screen, or lists of what was on it.
    attachScreenshot: false,
    attachViewHierarchy: false,
    // Not counting who opens the app, or timing what they do.
    enableAutoSessionTracking: false,
    enableAutoPerformanceTracing: false,
    enableAppHangTracking: false,
    beforeSend: scrub,
  };
}

/**
 * Starts crash reporting, once, as the app starts. Off while developing and
 * in a browser: only a built copy of the app reports. Says whether it is on.
 */
export function startCrashReporting(
  developing: boolean = __DEV__,
  os: string = Platform.OS,
): boolean {
  const enabled = !developing && os !== 'web';
  try {
    Sentry.init(crashOptions(enabled));
    return enabled;
  } catch {
    // Reporting crashes must never be the crash.
    return false;
  }
}

/** Reports an error the app caught itself and showed a screen for. */
export function reportError(error: unknown): void {
  try {
    Sentry.captureException(error);
  } catch {}
}
