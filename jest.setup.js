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

// Tests have no GPU. Skia's own mock needs CanvasKit loaded into the test environment, so
// its drawing pieces stand in as plain views: a test can count what would be drawn.
jest.mock('@shopify/react-native-skia', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  const part = (testID) =>
    function SkiaPart(props) {
      return createElement(View, { testID, ...props }, props.children);
    };
  return { Canvas: part('skia-canvas'), Group: part('skia-group'), Rect: part('confetti-piece') };
});

// Reanimated (which moves Skia's drawing) needs a phone's UI thread, and its own stand-in
// does not load under jest-expo. The few parts the app uses stand in here: a value is set at
// once, and a derived value is worked out once, from where things are now.
jest.mock('react-native-reanimated', () => {
  const sharedValue = (start) => {
    let value = start;
    return { get: () => value, set: (next) => (value = next), value };
  };
  return {
    Easing: { linear: (t) => t },
    useSharedValue: sharedValue,
    useDerivedValue: (work) => sharedValue(work()),
    withTiming: (to) => to,
  };
});
