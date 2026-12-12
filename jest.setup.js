jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Tests never talk to a real backend, whatever a developer's .env holds.
delete process.env.EXPO_PUBLIC_SUPABASE_URL;
delete process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Tests have no phone to ask. By default nobody has been asked about
// notifications; a test that cares sets its own answers or passes a fake `Push`.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  setNotificationHandler: jest.fn(),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Tests have no speaker. By default a sound plays into nothing; a test that
// cares sets its own player or passes a fake `Sounds`.
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(async () => {}), play: jest.fn() })),
  setAudioModeAsync: jest.fn(async () => {}),
}));

// Tests report no crashes to anyone. A test that cares looks at these.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
}));

// Tests have no Home Screen. The widget takes what it is handed and shows it
// nowhere; a test that cares passes a fake `CardWidget`.
jest.mock('expo-widgets', () => ({
  createWidget: jest.fn(() => ({
    updateSnapshot: jest.fn(),
    updateTimeline: jest.fn(),
    reload: jest.fn(),
    getTimeline: jest.fn(async () => []),
  })),
}));
