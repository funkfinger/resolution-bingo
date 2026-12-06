// Sentry's version of Expo's default settings: it gives each bundle and its
// source map a matching id, so a crash report can be read back to the code
// (docs/features/version-1.1.md). Everything else is Expo's default.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
