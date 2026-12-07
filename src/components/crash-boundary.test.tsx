import { render, screen } from '@testing-library/react-native';
import * as Sentry from '@sentry/react-native';

import { CrashBoundary } from './crash-boundary';

jest.mock('expo-router', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ErrorBoundary: ({ error }: { error: Error }) =>
      createElement(Text, null, `Something went wrong: ${error.message}`),
  };
});

const capture = jest.mocked(Sentry.captureException);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('CrashBoundary', () => {
  it('reports the error, once, and shows the router’s own screen', async () => {
    const error = new Error('It broke');
    const retry = jest.fn(async () => {});
    const view = await render(<CrashBoundary error={error} retry={retry} />);
    expect(screen.getByText('Something went wrong: It broke')).toBeOnTheScreen();
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith(error);

    await view.rerender(<CrashBoundary error={error} retry={retry} />);
    expect(capture).toHaveBeenCalledTimes(1);
  });
});
