import * as Sentry from '@sentry/react-native';

import { CRASH_DSN, crashOptions, reportError, scrub, startCrashReporting } from './crash';

const init = jest.mocked(Sentry.init);
const capture = jest.mocked(Sentry.captureException);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('startCrashReporting', () => {
  it('is on in a built copy of the app', () => {
    expect(startCrashReporting(false, 'ios')).toBe(true);
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ dsn: CRASH_DSN, enabled: true }));
  });

  it('is off while developing, and in a browser', () => {
    expect(startCrashReporting(true, 'ios')).toBe(false);
    expect(init).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
    expect(startCrashReporting(false, 'web')).toBe(false);
    expect(init).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('is off in tests when left to work it out', () => {
    expect(startCrashReporting()).toBe(false);
  });

  it('never stops the app from starting', () => {
    init.mockImplementationOnce(() => {
      throw new Error('no');
    });
    expect(startCrashReporting(false, 'ios')).toBe(false);
  });
});

describe('crashOptions', () => {
  // The privacy policy says a report holds none of these. Changing one of
  // these lines means changing the policy first.
  it('sends crashes and errors, and nothing about the person', () => {
    expect(crashOptions(true)).toMatchObject({
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      enableCaptureFailedRequests: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      enableAutoSessionTracking: false,
      enableAutoPerformanceTracing: false,
      enableAppHangTracking: false,
    });
  });

  it('asks for no tracing, replays, profiles or logs', () => {
    const options = crashOptions(true);
    for (const key of [
      'tracesSampleRate',
      'tracesSampler',
      'replaysSessionSampleRate',
      'replaysOnErrorSampleRate',
      'profilesSampleRate',
      'enableLogs',
      'enableAutoConsoleLogs',
    ]) {
      expect(options).not.toHaveProperty(key);
    }
  });

  it('keeps no trail of what was tapped or fetched', () => {
    const { beforeBreadcrumb } = crashOptions(true);
    expect(beforeBreadcrumb?.({ category: 'touch', message: 'Square 1, Fly a kite' })).toBeNull();
  });
});

describe('scrub', () => {
  it('takes the person, the request, the trail and the extras out of a report', () => {
    const report = {
      type: undefined,
      message: 'It broke',
      exception: { values: [{ type: 'Error', value: 'It broke' }] },
      contexts: { device: { model: 'iPhone17,1' } },
      user: { id: 'someone', ip_address: '203.0.113.9' },
      request: { url: 'https://example.supabase.co/rest/v1/boards?owner=eq.someone' },
      breadcrumbs: [{ message: 'Square 1, Fly a kite' }],
      server_name: 'Jay’s iPhone',
      extra: { goal: 'Fly a kite' },
    } as Parameters<typeof scrub>[0];
    expect(scrub(report)).toEqual({
      type: undefined,
      message: 'It broke',
      exception: { values: [{ type: 'Error', value: 'It broke' }] },
      contexts: { device: { model: 'iPhone17,1' } },
    });
  });

  it('is what every report goes through', () => {
    expect(crashOptions(true).beforeSend).toBe(scrub);
  });
});

describe('reportError', () => {
  it('sends the error', () => {
    const error = new Error('It broke');
    reportError(error);
    expect(capture).toHaveBeenCalledWith(error);
  });

  it('is quiet if it cannot', () => {
    capture.mockImplementationOnce(() => {
      throw new Error('no');
    });
    expect(() => reportError(new Error('It broke'))).not.toThrow();
  });
});
